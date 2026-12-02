import { Router, raw } from 'express';
import { getDb, getNotesBucket, getScreenshotsBucket } from '../db.js';
import { config } from '../config.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { buildStudentContext, isSubjectVisibleToStudents } from '../sync/collections.js';

// Study-note files (PDF, slides, images...) stored in MongoDB GridFS, keyed by note id.
export const filesRouter = Router();
filesRouter.use(requireAuth);

const validNoteId = (id) => /^[\w-]{1,120}$/.test(id);

const deleteExisting = async (noteId) => {
  const bucket = getNotesBucket();
  const files = await bucket.find({ filename: noteId }).toArray();
  await Promise.all(files.map((f) => bucket.delete(f._id)));
};

// ---------------------------------------------------------------------------------------------
// Google Drive notes, read in the app's own PDF reader so students never get Google's viewer
// (its pop-out and Drive links lead to the original file, where it can be shared). Google refuses
// these downloads to browsers on other sites, so the server fetches the pieces the reader asks for.
// Each reply is at most MAX_DRIVE_PIECE, under Vercel's 4.5 MB response limit.
// ---------------------------------------------------------------------------------------------

const MAX_DRIVE_PIECE = 4 * 1024 * 1024;
const driveNoteIds = new Map(); // Drive id -> time it was last found in a study note

/** Only files linked from a study note can be read through the server. */
const isDriveNoteFile = async (driveId) => {
  if (Date.now() - (driveNoteIds.get(driveId) || 0) < 5 * 60 * 1000) return true;
  const found = await getDb()
    .collection('curriculum_subjects')
    .countDocuments({ _deleted: { $ne: true }, 'modules.notes.url': { $regex: `[/=]${driveId}(?![\\w-])` } }, { limit: 1 });
  if (found) driveNoteIds.set(driveId, Date.now());
  return found > 0;
};

/** Checks the request; returns Google's download URL, or null after answering with an error. */
const driveDownloadUrl = async (req, res) => {
  const { driveId } = req.params;
  const resourceKey = typeof req.query.resourcekey === 'string' ? req.query.resourcekey : '';
  if (!/^[\w-]{10,200}$/.test(driveId) || (resourceKey && !/^[\w-]{1,200}$/.test(resourceKey))) {
    res.status(400).json({ error: 'Invalid id' });
    return null;
  }
  if (!(await isDriveNoteFile(driveId))) {
    res.status(404).json({ error: 'File not found' });
    return null;
  }
  const url = new URL('https://drive.usercontent.google.com/download');
  url.search = new URLSearchParams({ id: driveId, export: 'download', confirm: 't', ...(resourceKey ? { resourcekey: resourceKey } : {}) });
  return url;
};

const NOT_SHARED = 'Google Drive would not send this file. Share it as "Anyone with the link".';

/** Size in bytes of a Drive note file (the reader needs it to load the file in pieces). */
filesRouter.get('/drive-size/:driveId', async (req, res, next) => {
  try {
    const url = await driveDownloadUrl(req, res);
    if (!url) return;
    const google = await fetch(url, { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(8000) });
    await google.body?.cancel();
    const size = Number(/\/(\d+)$/.exec(google.headers.get('content-range') || '')?.[1]);
    if (google.status !== 206 || !size) return res.status(502).json({ error: NOT_SHARED });
    res.setHeader('Cache-Control', 'private, max-age=600');
    res.json({ size });
  } catch (err) {
    if (err?.name === 'TimeoutError') return res.status(504).json({ error: 'Google Drive did not answer in time.' });
    next(err);
  }
});

/** One piece of a Drive note file: "Range: bytes=start-end" is required. */
filesRouter.get('/drive/:driveId', async (req, res, next) => {
  try {
    const range = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || '');
    if (!range || Number(range[2]) < Number(range[1]) || Number(range[2]) - Number(range[1]) + 1 > MAX_DRIVE_PIECE) {
      return res.status(416).json({ error: `Ask for a byte range of at most ${MAX_DRIVE_PIECE} bytes.` });
    }
    const url = await driveDownloadUrl(req, res);
    if (!url) return;
    const google = await fetch(url, { headers: { Range: req.headers.range }, signal: AbortSignal.timeout(25000) });
    if (google.status !== 206) {
      await google.body?.cancel();
      return res.status(502).json({ error: NOT_SHARED });
    }
    const piece = Buffer.from(await google.arrayBuffer());
    res.status(206);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Range', google.headers.get('content-range') || '');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.end(piece);
  } catch (err) {
    if (err?.name === 'TimeoutError') return res.status(504).json({ error: 'Google Drive did not answer in time.' });
    next(err);
  }
});

/** Payment screenshot of a subscription request: the admin, or the student who sent it. */
filesRouter.get('/screenshots/:subscriptionId', async (req, res, next) => {
  try {
    const { subscriptionId } = req.params;
    if (!validNoteId(subscriptionId)) return res.status(400).json({ error: 'Invalid id' });
    if (req.user.role !== 'admin') {
      const sub = await getDb().collection('subscriptions').findOne({ _id: subscriptionId, studentId: req.user.studentId });
      if (!sub) return res.status(404).json({ error: 'File not found' });
    }
    const [file] = await getScreenshotsBucket().find({ filename: subscriptionId }).sort({ uploadDate: -1 }).limit(1).toArray();
    if (!file) return res.status(404).json({ error: 'File not found' });
    res.setHeader('Content-Type', file.metadata?.contentType || 'image/jpeg');
    res.setHeader('Content-Length', file.length);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    getScreenshotsBucket().openDownloadStream(file._id).on('error', next).pipe(res);
  } catch (err) {
    next(err);
  }
});

/** Upload (admin). Raw file body; original file name in ?name= */
filesRouter.put('/:noteId', requireAdmin, raw({ type: () => true, limit: config.maxNoteFileBytes }), async (req, res, next) => {
  try {
    const { noteId } = req.params;
    if (!validNoteId(noteId)) return res.status(400).json({ error: 'Invalid note id' });
    if (!req.body?.length) return res.status(400).json({ error: 'Empty file' });
    await deleteExisting(noteId);
    const contentType = String(req.headers['content-type'] || 'application/octet-stream').slice(0, 120);
    await new Promise((resolve, reject) => {
      const upload = getNotesBucket().openUploadStream(noteId, {
        metadata: { contentType, originalName: String(req.query.name || '').slice(0, 200) }
      });
      upload.once('finish', resolve).once('error', reject);
      upload.end(req.body);
    });
    res.status(201).json({ ok: true, size: req.body.length });
  } catch (err) {
    next(err);
  }
});

/** Download. Students only get files from subjects they can access. */
filesRouter.get('/:noteId', async (req, res, next) => {
  try {
    const { noteId } = req.params;
    if (!validNoteId(noteId)) return res.status(400).json({ error: 'Invalid note id' });

    if (req.user.role !== 'admin') {
      const subject = await getDb().collection('curriculum_subjects').findOne({ 'modules.notes.id': noteId, _deleted: { $ne: true } });
      // Notes of draft / archived subjects are hidden from students
      if (!subject || !isSubjectVisibleToStudents(subject)) return res.status(404).json({ error: 'File not found' });
      const isFree = !subject.price || Number(subject.price) === 0;
      if (!isFree) {
        const ctx = await buildStudentContext(req.user.studentId);
        if (!ctx.activeSubjectIds.has(subject.id)) return res.status(403).json({ error: 'Subscribe to this subject to open its notes.' });
      }
    }

    const [file] = await getNotesBucket().find({ filename: noteId }).sort({ uploadDate: -1 }).limit(1).toArray();
    if (!file) return res.status(404).json({ error: 'File not found' });
    res.setHeader('Content-Type', file.metadata?.contentType || 'application/octet-stream');
    res.setHeader('Content-Length', file.length);
    res.setHeader('Cache-Control', 'private, max-age=300');
    getNotesBucket().openDownloadStream(file._id).on('error', next).pipe(res);
  } catch (err) {
    next(err);
  }
});

filesRouter.delete('/:noteId', requireAdmin, async (req, res, next) => {
  try {
    if (!validNoteId(req.params.noteId)) return res.status(400).json({ error: 'Invalid note id' });
    await deleteExisting(req.params.noteId);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
