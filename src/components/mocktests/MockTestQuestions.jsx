import React, { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Upload, Pencil, Trash2, ListChecks, Check, Clock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { confirmDialog } from '../common/ConfirmDialog';
import { QuestionSearchBox, Highlight, questionMatches } from '../common/QuestionSearch';
import { BulkQuestionUploadModal } from '../curriculum/BulkQuestionUploadModal';
import { CopyQuestionsButton } from '../common/CopyQuestionsButton';
import { Modal, Toggle, primaryBtn, secondaryBtn, inputCls, labelCls } from './MockTestUi';
import { formatDuration } from '../../utils/mockTests';
import { isQuestionLevelHidden, visibleMockQuestions, ALL_LEVEL_ID } from '../../utils/questionLevels';
import { levelTone, LevelFilterMenu, LevelVisibilityMenu } from '../common/LevelChips';

const LETTERS = ['A', 'B', 'C', 'D'];

const newQuestionId = () => `MQ-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Add or edit one question. */
const QuestionFormModal = ({ open, onClose, onSave, question }) => {
  const { questionLevelOptions, getDifficultyMeta, normalizeDifficulty } = useApp();
  const [level, setLevel] = useState('medium');
  const [text, setText] = useState('');
  const [options, setOptions] = useState(['', '', '', '']);
  const [correct, setCorrect] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setText(question?.questionText || '');
    setOptions(question?.options?.length === 4 ? [...question.options] : ['', '', '', '']);
    setCorrect(Number.isInteger(question?.correctAnswer) ? question.correctAnswer : 0);
    setExplanation(question?.explanation || '');
    setLevel(getDifficultyMeta(question?.difficulty || 'medium').id);
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, question]);

  const save = (addAnother) => {
    if (!text.trim()) return setError('Enter the question.');
    if (options.some((o) => !o.trim())) return setError('Fill in all four options.');
    onSave(
      {
        id: question?.id || newQuestionId(),
        questionText: text.trim(),
        options: options.map((o) => o.trim()),
        correctAnswer: correct,
        explanation: explanation.trim(),
        difficulty: normalizeDifficulty(level)
      },
      addAnother
    );
    if (addAnother) {
      setText('');
      setOptions(['', '', '', '']);
      setCorrect(0);
      setExplanation('');
      setError('');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={ListChecks}
      title={question ? 'Edit Question' : 'Add Question'}
      subtitle="Choose the correct option with the circle next to it"
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryBtn}>Cancel</button>
          {!question && (
            <button type="button" onClick={() => save(true)} className={secondaryBtn}>Save & Add Another</button>
          )}
          <button type="button" onClick={() => save(false)} className={primaryBtn}>
            {question ? 'Save Question' : 'Add Question'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <span className={labelCls}>Level</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="group" aria-label="Question level">
            {questionLevelOptions.map((lvl) => {
              const active = getDifficultyMeta(level).id === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setLevel(lvl.id)}
                  aria-pressed={active}
                  title={lvl.id === ALL_LEVEL_ID ? 'In every level: shows up whichever level a student picks' : undefined}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                    active ? levelTone(lvl.color) + ' ring-2 ring-offset-1 ring-current/20' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lvl.dot} {lvl.label}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <label className={labelCls} htmlFor="mq-text">Question</label>
          <textarea id="mq-text" rows={3} className={inputCls} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
        </div>
        <fieldset className="space-y-2">
          <legend className={labelCls}>Options</legend>
          {options.map((opt, i) => (
            <div key={i} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCorrect(i)}
                aria-label={`Mark option ${LETTERS[i]} as correct`}
                aria-pressed={correct === i}
                className={`w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center text-xs font-extrabold transition-colors ${
                  correct === i
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'border-slate-300 dark:border-slate-600 text-slate-500 hover:border-emerald-400'
                }`}
              >
                {correct === i ? <Check className="w-4 h-4" /> : LETTERS[i]}
              </button>
              <input
                className={inputCls}
                value={opt}
                placeholder={`Option ${LETTERS[i]}`}
                onChange={(e) => setOptions((prev) => prev.map((o, j) => (j === i ? e.target.value : o)))}
              />
            </div>
          ))}
          <p className="text-[11px] text-slate-500">Correct answer: <strong className="text-emerald-600 dark:text-emerald-400">Option {LETTERS[correct]}</strong></p>
        </fieldset>
        <div>
          <label className={labelCls} htmlFor="mq-exp">Explanation (optional, shown to students after they submit)</label>
          <textarea id="mq-exp" rows={2} className={inputCls} value={explanation} onChange={(e) => setExplanation(e.target.value)} />
        </div>
        {error && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
    </Modal>
  );
};

/** Admin page for one mock test's questions. */
export const MockTestQuestions = ({ testId, onBack }) => {
  const {
    mockTests,
    updateMockTest,
    showToast,
    getDifficultyMeta,
    normalizeDifficulty,
    questionLevelOptions
  } = useApp();
  const [levelFilter, setLevelFilter] = useState('All'); // 'All' or a level id
  const test = mockTests.find((t) => t.id === testId);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [search, setSearch] = useState(''); // a word to find in this test's questions

  if (!test) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={onBack} className={secondaryBtn}><ArrowLeft className="w-4 h-4" /> Back to Mock Tests</button>
        <p className="text-sm text-slate-500">This mock test no longer exists.</p>
      </div>
    );
  }

  const questions = test.questions || [];
  const hiddenLevels = test.hiddenLevels || {};
  const shownToStudents = visibleMockQuestions(test).length;
  // Each level's own questions ("All" questions counted once, as All)
  const levelCounts = questionLevelOptions.map((lvl) => ({
    ...lvl,
    count: questions.filter((q) => getDifficultyMeta(q.difficulty).id === lvl.id).length
  }));
  const allCount = levelCounts.find((c) => c.id === ALL_LEVEL_ID)?.count || 0;
  const tierCounts = levelCounts.filter((c) => c.id !== ALL_LEVEL_ID);
  // Admin filter is exact: "Basic" lists the Basic questions; questions marked All have their own entry
  const inFilter = (q) => levelFilter === 'All' || getDifficultyMeta(q.difficulty).id === levelFilter;
  const setLevelVisible = (level, visible) => {
    const next = { ...hiddenLevels };
    if (visible) delete next[level.id];
    else next[level.id] = true;
    updateMockTest(test.id, { hiddenLevels: next });
    showToast(
      visible ? `${level.label} questions of "${test.title}" visible to students` : `${level.label} questions of "${test.title}" hidden from students`,
      visible ? 'success' : 'info'
    );
  };

  const setQuestions = (next) => {
    const fields = { questions: next };
    // A visible test must have questions
    if (!next.length && test.enabled) {
      fields.enabled = false;
      showToast('The last question was removed, so this mock test is now hidden from students.', 'info', 5000);
    }
    updateMockTest(test.id, fields);
  };

  const handleSave = (q, addAnother) => {
    const exists = questions.some((x) => x.id === q.id);
    setQuestions(exists ? questions.map((x) => (x.id === q.id ? q : x)) : [...questions, q]);
    showToast(exists ? 'Question updated' : 'Question added', 'success', 2000);
    if (!addAnother) {
      setFormOpen(false);
      setEditing(null);
    }
  };

  const handleDelete = async (q, idx) => {
    const ok = await confirmDialog({
      title: `Delete question ${idx + 1}?`,
      message: q.questionText,
      confirmLabel: 'Delete',
      tone: 'danger'
    });
    if (!ok) return;
    setQuestions(questions.filter((x) => x.id !== q.id));
  };

  const handleBulkImport = (items) => {
    const added = items.map((it) => ({
      id: newQuestionId(),
      questionText: it.question,
      options: it.options,
      correctAnswer: it.correctAnswer,
      explanation: it.explanation || '',
      difficulty: normalizeDifficulty(it.difficulty)
    }));
    setQuestions([...questions, ...added]);
    showToast(`${added.length} question${added.length === 1 ? '' : 's'} added to "${test.title}"`, 'success');
  };

  return (
    <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-300 pb-24 sm:pb-12">
      <button type="button" onClick={onBack} className={secondaryBtn}>
        <ArrowLeft className="w-4 h-4" /> Back to Mock Tests
      </button>

      <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-[#087F8C]/15 dark:border-slate-800 shadow-premium space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#087F8C] dark:text-teal-300">Day {test.day}</span>
            <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-snug">{test.title}</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-3 flex-wrap">
              <span><strong>{questions.length}</strong> questions</span>
              <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{formatDuration(test.durationMinutes)}</span>
              <span>{test.allowRetest ? 'Retest allowed' : 'One attempt only'}</span>
              {Number(test.negativeMark) > 0 && (
                <span className="px-1.5 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold">−{test.negativeMark} per wrong</span>
              )}
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            {/* All of this test's questions as Bulk Upload text, ready to paste into another test or Word */}
            <CopyQuestionsButton questions={questions} showCount={false} className={secondaryBtn} iconClassName="w-4 h-4" />
            <button type="button" onClick={() => setBulkOpen(true)} className={secondaryBtn}>
              <Upload className="w-4 h-4" /> Bulk Upload
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className={primaryBtn}
            >
              <Plus className="w-4 h-4" /> Add Question
            </button>
          </div>
        </div>
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <Toggle
            checked={!!test.enabled}
            disabled={!questions.length}
            onChange={(v) => updateMockTest(test.id, { enabled: v })}
            label="Visible to students"
            hint={questions.length ? (test.enabled ? 'Students can see and take this test.' : 'Hidden: students cannot see this test.') : 'Add at least one question first.'}
          />
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="p-8 sm:p-12 rounded-2xl sm:rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-700 text-center space-y-3">
          <ListChecks className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No questions yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">Add questions one at a time, or paste many at once with Bulk Upload.</p>
        </div>
      ) : (
        <>
        <QuestionSearchBox
          value={search}
          onChange={setSearch}
          count={search.trim() ? questions.filter((q) => questionMatches(q, search)).length : undefined}
          placeholder="Search this test's questions, e.g. standard"
        />
        {/* Filter by level, and which levels students see */}
        <div className="flex items-center gap-2 flex-wrap">
          <LevelFilterMenu options={levelCounts} total={questions.length} value={levelFilter} onChange={setLevelFilter} />
          <LevelVisibilityMenu
            levels={tierCounts}
            hidden={hiddenLevels}
            allCount={allCount}
            onToggle={(lvl, visible) => setLevelVisible(lvl, visible)}
          />
          {shownToStudents < questions.length && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Students get {shownToStudents} of {questions.length} questions.
            </span>
          )}
        </div>
        {search.trim() && !questions.some((q) => questionMatches(q, search)) && (
          <p className="p-6 text-center text-xs text-slate-400">No question in this test contains &ldquo;{search.trim()}&rdquo;.</p>
        )}
        <ol className="space-y-3">
          {questions.map((q, idx) => !questionMatches(q, search) || !inFilter(q) ? null : (
            <li
              key={q.id}
              title={isQuestionLevelHidden(hiddenLevels, q) ? `${getDifficultyMeta(q.difficulty).label} questions are hidden from students` : undefined}
              className={`${isQuestionLevelHidden(hiddenLevels, q) ? 'opacity-50 ' : ''}p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-subtle`}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-bold text-slate-900 dark:text-white leading-relaxed">
                  <span className="text-[#087F8C] dark:text-teal-300 mr-1.5">Q{idx + 1}.</span>
                  <span className={`mr-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold border uppercase tracking-wider align-middle ${levelTone(getDifficultyMeta(q.difficulty).color)}`}>
                    {getDifficultyMeta(q.difficulty).label}
                  </span>
                  <Highlight text={q.questionText} term={search} />
                </p>
                <div className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(q);
                      setFormOpen(true);
                    }}
                    aria-label={`Edit question ${idx + 1}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-[#087F8C] hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(q, idx)}
                    aria-label={`Delete question ${idx + 1}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                {q.options.map((opt, i) => (
                  <div
                    key={i}
                    className={`px-3 py-2 rounded-xl text-xs sm:text-sm border ${
                      i === q.correctAnswer
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-semibold'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <strong className="mr-1.5">{LETTERS[i]}.</strong>
                    <Highlight text={opt} term={search} />
                    {i === q.correctAnswer && <Check className="inline w-3.5 h-3.5 ml-1.5 -mt-0.5" />}
                  </div>
                ))}
              </div>
              {q.explanation && (
                <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400"><strong>Explanation:</strong> <Highlight text={q.explanation} term={search} /></p>
              )}
            </li>
          ))}
        </ol>
        </>
      )}

      <QuestionFormModal
        open={formOpen}
        question={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSave={handleSave}
      />
      <BulkQuestionUploadModal
        isOpen={bulkOpen}
        onClose={() => setBulkOpen(false)}
        subjectName={test.title}
        moduleName={`${test.title} · Day ${test.day}`}
        existingQuestions={questions}
        onImport={handleBulkImport}
      />
    </div>
  );
};
