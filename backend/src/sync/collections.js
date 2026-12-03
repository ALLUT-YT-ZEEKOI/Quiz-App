// Synced collections: names used by the frontend -> MongoDB collections + access rules.
//
// Each frontend item is stored as one MongoDB document: { _id: <item key>, ...item, _updatedAt }.
// Deleted items are kept as tombstones ({ _deleted: true }) so other devices learn about deletions.

import { getDb } from '../db.js';
import { scoreModuleQuiz } from '../services/scoring.js';
import { testPinId } from '../services/testPins.js';
import { applyContentAccess, CONTENT_ACCESS_SETTING_ID } from '../services/contentAccess.js';
import { visibleMockQuestions } from '../services/questionLevels.js';

const byId = (item) => item?.id;

/**
 * Subject status set by the admin: 'active' (students see it), 'draft' or 'archived' (hidden from students).
 * Subjects saved before statuses existed have none and count as active.
 * Same rule as isSubjectVisibleToStudents in the frontend's src/utils/curriculumSections.js.
 */
export const isSubjectVisibleToStudents = (subject) =>
  !!subject && subject.status !== 'draft' && subject.status !== 'archived';

/** MongoDB filter matching only subjects students may see. */
const STUDENT_VISIBLE_SUBJECT = { status: { $nin: ['draft', 'archived'] } };

/** A subject a student may use (pin, subscribe, take its quizzes), or null. */
const findStudentSubject = (subjectId, projection) =>
  getDb()
    .collection('curriculum_subjects')
    .findOne({ _id: subjectId, _deleted: { $ne: true }, ...STUDENT_VISIBLE_SUBJECT }, projection ? { projection } : undefined);

export const COLLECTIONS = {
  // Draft and archived subjects are hidden from students (they arrive as deletions when the admin hides one)
  curriculum: { mongo: 'curriculum_subjects', key: byId, hiddenFromStudent: (doc) => !isSubjectVisibleToStudents(doc) },
  curriculumAttempts: { mongo: 'curriculum_attempts', key: byId, own: true },
  subscriptions: { mongo: 'subscriptions', key: byId, own: true },
  examinations: { mongo: 'examinations', key: byId },
  examAttempts: { mongo: 'exam_attempts', key: byId, own: true },
  // Live monitoring sessions have no id: one per exam + student
  examMonitoring: { mongo: 'exam_monitoring', key: (i) => (i?.examId && i?.studentId ? `${i.examId}:${i.studentId}` : undefined), own: true },
  retests: { mongo: 'retests', key: byId, own: true },
  doubts: { mongo: 'doubts', key: byId, own: true },
  notifications: { mongo: 'notifications', key: byId },
  students: { mongo: 'students', key: byId },
  questions: { mongo: 'questions', key: byId, adminOnly: true },
  quizzes: { mongo: 'quizzes', key: byId },
  attempts: { mongo: 'quiz_attempts', key: byId, own: true },
  difficultyLevels: { mongo: 'difficulty_levels', key: byId },
  // Mock tests: students only see enabled ones they may take (public, or private to a batch they're in),
  // and never the answers before submitting
  mockTests: { mongo: 'mock_tests', key: byId, hiddenFromStudent: (doc, ctx) => !canStudentSeeMockTest(doc, ctx) },
  // Mock test attempts go through POST /api/mock-tests/:id/submit (server-scored)
  mockAttempts: { mongo: 'mock_attempts', key: byId, own: true },
  // App-wide settings set by the admin (e.g. which modules students can use). Students read only.
  settings: { mongo: 'app_settings', key: byId },
  pinnedTests: { mongo: 'pinned_tests', key: byId, own: true, studentDeletable: true },
  subjectPins: { mongo: 'subject_pins', key: byId, own: true, studentDeletable: true },
  // Questions a student saved to revise later (the admin sees everyone's). Students may un-save their own.
  savedQuestions: { mongo: 'saved_questions', key: byId, own: true, studentDeletable: true }
};

/**
 * Whether a student may see / take a mock test. Public tests: everyone. Private tests: only
 * students with access to one of the test's batches (courses): an active subscription, or a free
 * course. Same rule as canStudentSeeMockTest in the frontend's src/utils/mockTests.js.
 */
export const canStudentSeeMockTest = (test, ctx) => {
  if (test?.enabled !== true) return false;
  if (test.access !== 'private') return true;
  return (test.batchSubjectIds || []).some((id) => ctx?.openSubjectIds?.has(id));
};

/** True when a stored document must not be shown to this user (treated as deleted for them). */
export const isHiddenFor = (name, user, doc, ctx) =>
  user.role !== 'admin' && !!COLLECTIONS[name]?.hiddenFromStudent?.(doc, ctx);

export const COLLECTION_NAMES = Object.keys(COLLECTIONS);

export const collectionOf = (name) => getDb().collection(COLLECTIONS[name].mongo);

/** Strips storage fields and returns the plain frontend item. */
export const toItem = (doc) => {
  if (!doc) return doc;
  const { _id, _updatedAt, _deleted, ...item } = doc;
  return item;
};

/** Removes any client-supplied storage/operator fields before saving. */
export const cleanIncoming = (item) => {
  const out = {};
  for (const [k, v] of Object.entries(item || {})) {
    if (k.startsWith('_') || k.startsWith('$')) continue;
    out[k] = v;
  }
  return out;
};

// ---------------------------------------------------------------------------
// Per-student read context (what a student is allowed to see)
// ---------------------------------------------------------------------------
export const buildStudentContext = async (studentId) => {
  const db = getDb();
  const now = new Date();
  const [subs, attempts, contentSetting, freeSubjects] = await Promise.all([
    db.collection('subscriptions').find({ studentId, status: 'approved', _deleted: { $ne: true } }).toArray(),
    db.collection('exam_attempts').find({ studentId, _deleted: { $ne: true } }, { projection: { examId: 1 } }).toArray(),
    db.collection('app_settings').findOne({ _id: CONTENT_ACCESS_SETTING_ID, _deleted: { $ne: true } }),
    db
      .collection('curriculum_subjects')
      .find(
        { _deleted: { $ne: true }, ...STUDENT_VISIBLE_SUBJECT, $or: [{ price: { $in: [0, '0', null, ''] } }, { price: { $exists: false } }] },
        { projection: { _id: 1 } }
      )
      .toArray()
  ]);
  const activeSubjectIds = new Set(
    subs.filter((s) => !s.expiresAt || new Date(s.expiresAt) > now).map((s) => s.subjectId)
  );
  return {
    studentId,
    activeSubjectIds,
    // Courses (batches) this student is in: active subscriptions plus free courses
    openSubjectIds: new Set([...activeSubjectIds, ...freeSubjects.map((s) => s._id)]),
    attemptedExamIds: new Set(attempts.map((a) => a.examId)),
    // Lesson videos / study notes / Q&A the admin has hidden, per subject and course
    contentAccess: contentSetting?.subjects || null
  };
};

const PUBLIC_STUDENT_FIELDS = ['id', 'studentId', 'name', 'avatar', 'department', 'semester', 'batch', 'performanceStatus'];

/** Shapes an item for a student: hides answers, locked content and other students' details. */
export const sanitizeForStudent = (name, item, ctx) => {
  if (name === 'examinations') {
    if (ctx.attemptedExamIds.has(item.id)) return item;
    // Before attempting: no correct answers / explanations
    return {
      ...item,
      questions: (item.questions || []).map(({ correctAnswer, explanation, ...q }) => q)
    };
  }

  if (name === 'mockTests') {
    // Answers are only revealed in the student's own scored attempt; levels the admin hid are left out
    return {
      ...item,
      questions: visibleMockQuestions(item).map(({ correctAnswer, explanation, ...q }) => q)
    };
  }

  if (name === 'curriculum') {
    item = applyContentAccess(item, ctx.contentAccess);
    const isFree = !item.price || Number(item.price) === 0;
    if (isFree || ctx.activeSubjectIds.has(item.id)) return item;
    // Not subscribed: keep titles/counts for the course page, hide videos, notes and questions
    return {
      ...item,
      locked: true,
      modules: (item.modules || []).map((m) => ({
        ...m,
        videos: (m.videos || []).map((v) => ({ id: v.id, sectionId: v.sectionId, title: v.title, duration: v.duration, videoUrl: '' })),
        notes: (m.notes || []).map((n) => ({ id: n.id, type: n.type, title: n.title, createdAt: n.createdAt })),
        questions: (m.questions || []).map((q) => ({ id: q.id, difficulty: q.difficulty }))
      }))
    };
  }

  if (name === 'students' && item.id !== ctx.studentId) {
    return Object.fromEntries(PUBLIC_STUDENT_FIELDS.filter((k) => k in item).map((k) => [k, item[k]]));
  }

  return item;
};

/** MongoDB filter for what a user can read in a collection (null = nothing). */
export const readFilter = (name, user) => {
  const base = { _deleted: { $ne: true } };
  if (user.role === 'admin') return base;
  const def = COLLECTIONS[name];
  if (def.adminOnly) return null;
  if (def.own) return { ...base, studentId: user.studentId };
  return base;
};

// ---------------------------------------------------------------------------
// Student write rules. Admins may write anything (except read-only views).
// Returns { action: 'accept', item } | { action: 'ignore' } | { action: 'reject', reason }
// ---------------------------------------------------------------------------
const STUDENT_EDITABLE_PROFILE = ['name', 'email', 'phone', 'bio'];

export const checkStudentWrite = async (name, user, existing, incoming) => {
  const me = user.studentId;
  const own = (item) => item?.studentId === me;

  switch (name) {
    case 'subjectPins': {
      const { id, subjectId } = incoming;
      if (!own(incoming) || (existing && !own(existing)) || typeof subjectId !== 'string' ||
          !subjectId || id !== JSON.stringify([me, subjectId])) {
        return { action: 'reject', reason: 'Invalid subject pin' };
      }
      const subject = await findStudentSubject(subjectId, { _id: 1 });
      if (!subject) return { action: 'reject', reason: 'Subject is no longer available' };
      return { action: 'accept', item: { id, studentId: me, subjectId } };
    }
    case 'pinnedTests': {
      const { id, kind, testId, subjectId, moduleId, sectionId } = incoming;
      const validId = (v) => typeof v === 'string' && v.length > 0;
      const validTarget = kind === 'mock' ? validId(testId)
        : kind === 'practice' && validId(subjectId) && validId(moduleId) && typeof sectionId === 'string';
      if (!validTarget || !own(incoming) || (existing && !own(existing)) || id !== testPinId(me, incoming)) {
        return { action: 'reject', reason: 'Invalid test pin' };
      }
      const target = kind === 'mock' ? { testId } : { subjectId, moduleId, sectionId };
      return { action: 'accept', item: { id, studentId: me, kind, ...target } };
    }
    case 'examMonitoring':
      return own(incoming) ? { action: 'accept', item: incoming } : { action: 'reject', reason: 'Not your session' };

    case 'curriculumAttempts': {
      if (existing) return { action: 'ignore' };
      if (!own(incoming)) return { action: 'reject', reason: 'Not your attempt' };
      const subject = await findStudentSubject(incoming.subjectId);
      if (!subject) return { action: 'reject', reason: 'This subject is no longer available' };
      // Retest can be off per Section · Day (section.daySettings), else fall back to module.allowRetest
      const module = (subject?.modules || []).find((m) => m.id === incoming.moduleId);
      const dayNum = incoming.sectionId ? Number(incoming.day) || 1 : null;
      const section = incoming.sectionId
        ? (module?.sections || []).find((s) => s.id === incoming.sectionId)
        : null;
      const dayStored = section?.daySettings?.[String(dayNum)];
      const retestAllowed = dayStored
        ? dayStored.allowRetest !== false
        : module?.allowRetest !== false;
      if (!retestAllowed) {
        // One attempt per practice test: a section's day (null matches older attempts without one)
        const taken = await getDb()
          .collection('curriculum_attempts')
          .findOne({
            studentId: me,
            moduleId: incoming.moduleId,
            sectionId: incoming.sectionId || null,
            day: dayNum,
            _deleted: { $ne: true }
          });
        if (taken) return { action: 'reject', reason: 'Retest is turned off for this quiz' };
      }
      const scored = scoreModuleQuiz(subject, incoming);
      if (!scored) return { action: 'reject', reason: 'Quiz answers could not be verified' };
      return { action: 'accept', item: { ...incoming, ...scored } };
    }

    case 'attempts':
      if (existing) return { action: 'ignore' };
      return own(incoming) ? { action: 'accept', item: incoming } : { action: 'reject', reason: 'Not your attempt' };

    case 'subscriptions': {
      if (existing) return { action: 'ignore' };
      if (!own(incoming)) return { action: 'reject', reason: 'Not your request' };
      const subject = await findStudentSubject(incoming.subjectId);
      if (!subject) return { action: 'reject', reason: 'Subject not found' };
      const { startsAt, expiresAt, reviewedAt, answers: sentAnswers, ...rest } = incoming;
      // Answers to the admin's questions for this subject (only those questions, text kept short)
      const given = new Map(
        (Array.isArray(sentAnswers) ? sentAnswers : []).map((a) => [String(a?.questionId || ''), String(a?.answer ?? '').trim().slice(0, 1000)])
      );
      const questions = (Array.isArray(subject.enrollQuestions) ? subject.enrollQuestions : []).filter((q) => q?.id && q?.question);
      const unanswered = questions.find((q) => q.required !== false && !given.get(String(q.id)));
      if (unanswered) return { action: 'reject', reason: `Please answer: ${String(unanswered.question).slice(0, 120)}` };
      const answers = questions.map((q) => ({
        questionId: String(q.id),
        question: String(q.question).slice(0, 300),
        answer: given.get(String(q.id)) || ''
      }));
      return {
        action: 'accept',
        item: {
          ...rest,
          ...(answers.length ? { answers } : {}),
          subjectName: subject.name,
          amount: Number(subject.price) || 0,
          validityDays: Number(subject.validityDays) || 0,
          accessUntil: subject.accessUntil || null,
          status: 'pending',
          reviewedAt: null
        }
      };
    }

    case 'retests': {
      if (existing) return { action: 'ignore' }; // status changes are made by the admin / exam submission
      if (!own(incoming) || incoming.status !== 'requested') return { action: 'reject', reason: 'Invalid retest request' };
      const open = await getDb().collection('retests').findOne({
        studentId: me,
        examId: incoming.examId,
        status: { $in: ['requested', 'granted'] },
        _deleted: { $ne: true }
      });
      if (open) return { action: 'ignore' };
      return { action: 'accept', item: incoming };
    }

    case 'doubts': {
      const msgs = incoming.messages || [];
      if (!existing) {
        if (!own(incoming) || !msgs.length || msgs.some((m) => m.from !== 'student')) {
          return { action: 'reject', reason: 'Invalid doubt' };
        }
        return { action: 'accept', item: { ...incoming, status: 'open' } };
      }
      if (!own(existing)) return { action: 'reject', reason: 'Not your doubt' };
      const old = existing.messages || [];
      const keepsHistory = old.every((m, i) => msgs[i]?.id === m.id && msgs[i]?.text === m.text && msgs[i]?.from === m.from);
      const added = msgs.slice(old.length);
      if (!keepsHistory || added.some((m) => m.from !== 'student')) return { action: 'reject', reason: 'Messages can only be added' };
      const status = ['open', 'resolved', 'answered'].includes(incoming.status) ? incoming.status : existing.status;
      // A student reply re-opens the doubt for the admin
      return {
        action: 'accept',
        item: {
          ...toItem(existing),
          messages: msgs,
          status: added.length ? 'open' : status,
          seenByStudent: incoming.seenByStudent ?? existing.seenByStudent,
          updatedAt: incoming.updatedAt || existing.updatedAt
        }
      };
    }

    case 'students': {
      if (!existing || existing.id !== me) return { action: 'ignore' };
      const merged = { ...toItem(existing) };
      STUDENT_EDITABLE_PROFILE.forEach((k) => {
        if (k in incoming) merged[k] = incoming[k];
      });
      return { action: 'accept', item: merged };
    }

    case 'savedQuestions': {
      if (existing) return { action: 'ignore' }; // saved once; un-saving is a delete
      if (!own(incoming)) return { action: 'reject', reason: 'Not your saved question' };
      if (!['quiz', 'mock', 'exam'].includes(incoming.source) || !incoming.sourceId) {
        return { action: 'reject', reason: 'Invalid saved question' };
      }
      // Only the question as shown to the student: never answers, and nothing oversized
      const clip = (v, n) => String(v ?? '').slice(0, n);
      return {
        action: 'accept',
        item: {
          id: incoming.id,
          studentId: me,
          studentName: clip(incoming.studentName, 120),
          rollNo: clip(incoming.rollNo, 40),
          source: incoming.source,
          sourceId: clip(incoming.sourceId, 120),
          sourceTitle: clip(incoming.sourceTitle, 200),
          subjectId: clip(incoming.subjectId, 120),
          subjectName: clip(incoming.subjectName, 200),
          questionId: clip(incoming.questionId, 120),
          questionText: clip(incoming.questionText, 4000),
          options: (Array.isArray(incoming.options) ? incoming.options : []).slice(0, 10).map((o) => clip(o, 1000)),
          questionIndex: Number.isInteger(incoming.questionIndex) ? incoming.questionIndex : null,
          savedAt: clip(incoming.savedAt, 40) || new Date().toISOString()
        }
      };
    }

    // Exam attempts go through POST /api/exams/:id/submit (server-scored)
    case 'examAttempts':
    default:
      return { action: 'ignore' };
  }
};
