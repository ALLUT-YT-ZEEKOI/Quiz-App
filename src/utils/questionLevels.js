// Question levels: the three tiers (easy / medium / hard, shown with the admin's labels such as
// Basic / Medium / Advanced) plus "All": a question marked All belongs to every level, so it
// shows up whichever level a student picks.
//
// The admin can hide a level from students:
//   curriculum: section.hiddenLevels = { "1": { hard: true } }   (per section · day)
//   mock tests: test.hiddenLevels    = { hard: true }
// A question of a hidden level is not shown to students. An "All" question is hidden only when
// every tier is hidden. The backend applies the same rule (backend/src/services/questionLevels.js).

export const ALL_LEVEL_ID = 'all';
export const LEVEL_TIER_IDS = ['easy', 'medium', 'hard'];

const ALIASES = {
  easy: ['easy', 'simple', 'beginner', 'basic', 'level 1', 'level1'],
  medium: ['medium', 'moderate', 'intermediate', 'normal', 'average', 'level 2', 'level2'],
  hard: ['hard', 'tough', 'advanced', 'difficult', 'expert', 'level 3', 'level3'],
  all: ['all', 'all levels', 'any', 'every', 'every level']
};

/** True for the words that mean "every level" (All, All levels, Any …). */
export const isAllLevelWord = (value) => ALIASES.all.includes(String(value ?? '').trim().toLowerCase());

/**
 * A stored question difficulty as easy | medium | hard | all, without the admin's custom labels
 * (questions are saved with these ids). Unknown values count as medium, as elsewhere.
 */
export const levelIdOf = (difficulty) => {
  const v = String(difficulty ?? '').trim().toLowerCase();
  if (!v) return 'medium';
  for (const [id, words] of Object.entries(ALIASES)) if (words.includes(v)) return id;
  return 'medium';
};

/** True when the levels the admin hid (hiddenMap, e.g. { hard: true }) hide this level id. */
export const isLevelIdHidden = (hiddenMap, levelId) => {
  if (!hiddenMap) return false;
  if (levelId === ALL_LEVEL_ID) return LEVEL_TIER_IDS.every((id) => hiddenMap[id]);
  return !!hiddenMap[levelId];
};

/** True when a question's level is hidden by hiddenMap. */
export const isQuestionLevelHidden = (hiddenMap, q) => isLevelIdHidden(hiddenMap, levelIdOf(q?.difficulty));

/** The mock test's questions students may see (its hidden levels left out). */
export const visibleMockQuestions = (test) =>
  (test?.questions || []).filter((q) => !isQuestionLevelHidden(test?.hiddenLevels, q));
