// Subject content access (Lesson Videos / Study Notes / Questions & Answers) set by the admin.
// Same rules as the frontend's src/utils/studentModules.js: a course setting wins over its
// subject's setting, and anything never set counts as visible.

import { isQuestionLevelHidden } from './questionLevels.js';

// 'results' only hides the students' My Results tab (no course content to remove)
const CONTENT_TYPES = ['videos', 'notes', 'questions', 'results'];

export const CONTENT_ACCESS_SETTING_ID = 'contentAccess';

export const getContentAccess = (config, subjectId, moduleId) => {
  const subject = config?.[subjectId] || {};
  const course = (moduleId && subject.modules?.[moduleId]) || {};
  return Object.fromEntries(CONTENT_TYPES.map((t) => [t, (course[t] ?? subject[t]) !== false]));
};

/**
 * True when the admin hid this question's section (section.qaHidden), its day
 * (section.hiddenDays["2"]) or its level in that day (section.hiddenLevels["2"].hard) in
 * Questions & Answers. Same rule as src/utils/curriculumSections.js.
 */
const isQuestionHidden = (module, q) => {
  const section = (module?.sections || []).find((s) => s.id === q?.sectionId);
  if (!section) return false;
  const dayKey = String(Number(q.day) || 1);
  return !!section.qaHidden || !!section.hiddenDays?.[dayKey] || isQuestionLevelHidden(section.hiddenLevels?.[dayKey], q);
};

/** Removes the content a student may not see from a subject. */
export const applyContentAccess = (subject, config) => {
  if (!subject) return subject;
  return {
    ...subject,
    modules: (subject.modules || []).map((m) => {
      const access = getContentAccess(config, subject.id, m.id);
      return {
        ...m,
        videos: access.videos ? (m.videos || []).map((v) => (access.notes ? v : { ...v, notes: '' })) : [],
        notes: access.notes ? m.notes || [] : [],
        questions: access.questions ? (m.questions || []).filter((q) => !isQuestionHidden(m, q)) : []
      };
    })
  };
};
