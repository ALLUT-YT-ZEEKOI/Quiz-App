import { isQuestionLevelHidden } from './questionLevels';

// Module sections: Subject -> Module -> Sections -> Videos
//
// Data shape:
//   module.sections = [{ id, title, description }]   (ordered)
//   module.videos   = [{ id, sectionId, title, ... }] (flat list, tagged by section)
//
// Videos stay in a flat list so existing counts (module.videos.length) keep working;
// grouping is derived from each video's sectionId.

export const createSectionId = () =>
  `sec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

// ---------------------------------------------------------------------------
// Each tab of a module (Lesson Videos, Study Notes, Questions & Answers) has its own sections:
//   section.tabs = ['videos']           -> the section only appears in that tab
//   section.tabs missing                -> an older section, shared by all three tabs
// A section made in one tab never appears in the others, and deleting it from a tab only
// removes it there (a shared section stays in the tabs it is still used by).
// ---------------------------------------------------------------------------
export const SECTION_TABS = ['videos', 'notes', 'questions'];

/** True when the section appears in this tab ('videos', 'notes' or 'questions'). */
export const sectionInTab = (section, tab) => !Array.isArray(section?.tabs) || section.tabs.includes(tab);

/** The module's sections shown in one tab, in order. */
export const sectionsForTab = (module, tab) => (module?.sections || []).filter((s) => sectionInTab(s, tab));

/**
 * Ensures a module has at least one section and that every video points to an
 * existing Lesson Videos section. Legacy modules (no sections) get a "Section 1" that
 * holds all of their existing videos, so nothing is lost on upgrade.
 */
export const normalizeModuleSections = (module) => {
  if (!module) return module;
  const videos = module.videos || [];
  let sections = Array.isArray(module.sections) ? module.sections : [];

  if (sections.length === 0) {
    sections = [{ id: `sec-${module.id}-1`, title: 'Section 1', description: '' }];
  }

  let videoSections = sections.filter((s) => sectionInTab(s, 'videos'));
  const validIds = new Set(videoSections.map((s) => s.id));
  if (videoSections.length === 0 && videos.length > 0) {
    // Videos with no Lesson Videos section left: give them one so they stay visible
    videoSections = [{ id: `sec-${module.id}-videos`, title: 'Section 1', description: '', tabs: ['videos'] }];
    sections = [...sections, ...videoSections];
  }
  const fallbackId = videoSections[0]?.id;
  const needsVideoFix = videos.some((v) => !validIds.has(v.sectionId));

  if (sections === module.sections && !needsVideoFix) return module;

  return {
    ...module,
    sections,
    videos: needsVideoFix
      ? videos.map((v) => (validIds.has(v.sectionId) ? v : { ...v, sectionId: fallbackId }))
      : videos
  };
};

export const normalizeCurriculumSections = (subjects) =>
  (subjects || []).map((s) => ({
    ...s,
    modules: (s.modules || []).map(normalizeModuleSections)
  }));

/**
 * Returns the module's sections in order, each with its videos, plus a flat
 * playback-ordered list where every entry knows its section position.
 */
export const groupVideosBySection = (module) => {
  const normalized = normalizeModuleSections(module) || { sections: [], videos: [] };
  const videos = normalized.videos || [];

  const groups = sectionsForTab(normalized, 'videos').map((section, sectionIndex) => ({
    section,
    sectionIndex,
    videos: videos.filter((v) => v.sectionId === section.id)
  }));

  const ordered = groups.flatMap((g) =>
    g.videos.map((video, lessonIndex) => ({
      video,
      section: g.section,
      sectionIndex: g.sectionIndex,
      lessonIndex,
      sectionVideoCount: g.videos.length
    }))
  );

  return { groups, ordered };
};

// ---------------------------------------------------------------------------
// Study notes and questions use the sections of their own tab (see sectionsForTab).
//   note.sectionId                 -> which section a note belongs to
//   question.sectionId + .day      -> which section and day (1, 2, 3 ...) a question belongs to
//   section.days                   -> how many days the admin created in that section (at least 1)
// Notes / questions without a valid section are "unsorted" (older content), shown separately.
// ---------------------------------------------------------------------------

const sectionIdsOf = (module, tab) => new Set(sectionsForTab(module, tab).map((s) => s.id));

/** Day numbers of a section: 1..N, N = the section's day count or the highest day used. */
export const sectionDays = (module, sectionId) => {
  const section = (module?.sections || []).find((s) => s.id === sectionId);
  const used = (module?.questions || [])
    .filter((q) => q.sectionId === sectionId)
    .map((q) => Number(q.day) || 1);
  const n = Math.max(1, Number(section?.days) || 1, ...used);
  return Array.from({ length: n }, (_, i) => i + 1);
};

/** True when a question sits in an existing section (so it belongs to a section / day). */
export const isSortedQuestion = (module, q) => sectionIdsOf(module, 'questions').has(q?.sectionId);

/** Notes grouped by section, plus the unsorted ones. */
export const groupNotesBySection = (module) => {
  const ids = sectionIdsOf(module, 'notes');
  const notes = module?.notes || [];
  return {
    groups: sectionsForTab(module, 'notes').map((section, sectionIndex) => ({
      section,
      sectionIndex,
      notes: notes.filter((n) => n.sectionId === section.id)
    })),
    unsorted: notes.filter((n) => !ids.has(n.sectionId))
  };
};

/** Questions grouped by section and day, plus the unsorted ones. */
export const groupQuestionsBySection = (module) => {
  const ids = sectionIdsOf(module, 'questions');
  const questions = module?.questions || [];
  return {
    groups: sectionsForTab(module, 'questions').map((section, sectionIndex) => ({
      section,
      sectionIndex,
      days: sectionDays(module, section.id).map((day) => ({
        day,
        questions: questions.filter((q) => q.sectionId === section.id && (Number(q.day) || 1) === day)
      }))
    })),
    unsorted: questions.filter((q) => !ids.has(q.sectionId))
  };
};

/** Defaults for a section · day's quiz behaviour (and for general practice). */
export const DEFAULT_DAY_QUIZ_SETTINGS = {
  allowRetest: true,
  shuffleQuestions: false,
  shuffleOptions: false
};

/**
 * Quiz settings for one practice test: a section's day, or general (unsorted) practice.
 * Per-day values live on section.daySettings["1"], …; missing days fall back to the
 * module-level allowRetest / shuffleQuestions / shuffleOptions (older modules).
 */
export const dayQuizSettings = (module, sectionId, day) => {
  const fromModule = {
    allowRetest: module?.allowRetest !== false,
    shuffleQuestions: !!module?.shuffleQuestions,
    shuffleOptions: !!module?.shuffleOptions,
    timeLimitMinutes: Math.max(0, Number(module?.timeLimitMinutes) || 0),
    negativeMark: Math.max(0, Number(module?.negativeMark) || 0)
  };
  if (!sectionId) return fromModule;

  const section = (module?.sections || []).find((s) => s.id === sectionId);
  const stored = section?.daySettings?.[String(Number(day) || 1)];
  if (!stored) return fromModule;

  return {
    allowRetest: stored.allowRetest !== false,
    shuffleQuestions: !!stored.shuffleQuestions,
    shuffleOptions: !!stored.shuffleOptions,
    // Minutes allowed for this day's test (0 = no timer)
    timeLimitMinutes: Math.max(0, Number(stored.timeLimitMinutes) || 0),
    // Marks taken off for each wrong answer (0 = no negative marking). Same rule on the server.
    negativeMark: Math.max(0, Number(stored.negativeMark) || 0)
  };
};

/** A practice test inside a module: one section's day, or the unsorted ("general") questions. */
export const testKeyOf = (sectionId, day) => (sectionId ? `${sectionId}:${Number(day) || 1}` : 'general');

/**
 * A day's name: the admin's own name for it (section.dayLabels["2"], e.g. "Revision") or "Day 2".
 */
export const dayLabelOf = (module, sectionId, day) => {
  const n = Number(day) || 1;
  const section = (module?.sections || []).find((s) => s.id === sectionId);
  const custom = String(section?.dayLabels?.[String(n)] || '').trim();
  return custom || `Day ${n}`;
};

/** "Section 1 · Day 2" (or "General practice") for a section / day of a module, using the admin's names. */
export const testLabelOf = (module, sectionId, day) => {
  if (!sectionId) return 'General practice';
  const section = (module?.sections || []).find((s) => s.id === sectionId);
  return `${section?.title || 'Section'} · ${dayLabelOf(module, sectionId, day)}`;
};

/** The questions of one practice test (target = { sectionId, day } or { general: true }). */
export const questionsForTest = (module, target) => {
  if (!target) return [];
  const questions = module?.questions || [];
  if (target.general) return questions.filter((q) => !isSortedQuestion(module, q));
  return questions.filter((q) => q.sectionId === target.sectionId && (Number(q.day) || 1) === Number(target.day));
};

/**
 * Marks for a practice test: +1 per correct answer, minus `negativeMark` per wrong one (skipped = 0).
 * Same calculation as the server (backend/src/services/scoring.js).
 */
export const quizMarks = (correct, wrong, total, negativeMark = 0) => {
  const neg = Math.max(0, Number(negativeMark) || 0);
  const minus = Math.round(wrong * neg * 100) / 100;
  const marks = Math.round((correct - minus) * 100) / 100;
  return {
    marks,
    maxMarks: total,
    negativeMark: neg,
    negativeTotal: minus,
    scorePct: total ? Math.round((Math.max(0, marks) / total) * 100) : 0
  };
};

// ---------------------------------------------------------------------------
// Visibility of practice questions (admin's eye toggle in Questions & Answers):
//   section.qaHidden = true          -> the whole section's questions are hidden from students
//   section.hiddenDays = { "2": true } -> only that day's questions are hidden
//   section.hiddenLevels = { "2": { hard: true } } -> only that level of that day is hidden
// The backend applies the same rule (backend/src/services/contentAccess.js).
// ---------------------------------------------------------------------------

/** True when the admin hid this section's questions from students. */
export const isSectionQaHidden = (module, sectionId) =>
  !!(module?.sections || []).find((s) => s.id === sectionId)?.qaHidden;

/** True when the admin hid this one day (the day's own switch, not its section's). */
export const isDayHidden = (module, sectionId, day) =>
  !!(module?.sections || []).find((s) => s.id === sectionId)?.hiddenDays?.[String(Number(day) || 1)];

/**
 * Levels the admin hid in one day, e.g. { hard: true } (section.hiddenLevels["2"]).
 * See src/utils/questionLevels.js for how "All" questions follow them.
 */
export const dayHiddenLevels = (module, sectionId, day) =>
  (module?.sections || []).find((s) => s.id === sectionId)?.hiddenLevels?.[String(Number(day) || 1)] || {};

/** True when students may not see this question (its section, its day or its level in that day is hidden). */
export const isQuestionHiddenFromStudents = (module, q) => {
  const section = (module?.sections || []).find((s) => s.id === q?.sectionId);
  if (!section) return false; // unsorted questions follow the module's own Q&A access
  const dayKey = String(Number(q.day) || 1);
  return !!section.qaHidden || !!section.hiddenDays?.[dayKey] || isQuestionLevelHidden(section.hiddenLevels?.[dayKey], q);
};

/**
 * Subject status set by the admin:
 * - 'active': students see it
 * - 'draft': still being prepared, hidden from students
 * - 'archived': retired, hidden from students (can be made active again)
 * Subjects saved before statuses existed have none and count as active.
 * Same rule as isSubjectVisibleToStudents in the backend's src/sync/collections.js.
 */
export const SUBJECT_STATUSES = ['active', 'draft', 'archived'];

export const subjectStatus = (subject) =>
  subject?.status === 'draft' || subject?.status === 'archived' ? subject.status : 'active';

export const isSubjectVisibleToStudents = (subject) => !!subject && subjectStatus(subject) === 'active';

/**
 * Subjects the admin pinned for students come first (newest pin first); the rest keep their order.
 */
export const byStudentPin = (a, b) => {
  const pa = a?.pinnedForStudents ? 1 : 0;
  const pb = b?.pinnedForStudents ? 1 : 0;
  if (pa !== pb) return pb - pa;
  if (pa) return String(b.pinnedForStudentsAt || '').localeCompare(String(a.pinnedForStudentsAt || ''));
  return 0;
};
