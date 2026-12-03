// Question levels: easy / medium / hard, plus "all" (the question belongs to every level).
// The admin can hide levels from students:
//   curriculum: section.hiddenLevels = { "1": { hard: true } }   (per section · day)
//   mock tests: test.hiddenLevels    = { hard: true }
// An "all" question is hidden only when every level is hidden.
// Same rules as the frontend's src/utils/questionLevels.js.

const LEVEL_TIER_IDS = ['easy', 'medium', 'hard'];

const ALIASES = {
  easy: ['easy', 'simple', 'beginner', 'basic', 'level 1', 'level1'],
  medium: ['medium', 'moderate', 'intermediate', 'normal', 'average', 'level 2', 'level2'],
  hard: ['hard', 'tough', 'advanced', 'difficult', 'expert', 'level 3', 'level3'],
  all: ['all', 'all levels', 'any', 'every', 'every level']
};

export const levelIdOf = (difficulty) => {
  const v = String(difficulty ?? '').trim().toLowerCase();
  if (!v) return 'medium';
  for (const [id, words] of Object.entries(ALIASES)) if (words.includes(v)) return id;
  return 'medium';
};

export const isLevelIdHidden = (hiddenMap, levelId) => {
  if (!hiddenMap || typeof hiddenMap !== 'object') return false;
  if (levelId === 'all') return LEVEL_TIER_IDS.every((id) => hiddenMap[id]);
  return !!hiddenMap[levelId];
};

export const isQuestionLevelHidden = (hiddenMap, q) => isLevelIdHidden(hiddenMap, levelIdOf(q?.difficulty));

/** The mock test's questions students may see and are scored on (hidden levels left out). */
export const visibleMockQuestions = (test) =>
  (test?.questions || []).filter((q) => !isQuestionLevelHidden(test?.hiddenLevels, q));
