import React, { useEffect, useRef, useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { copyText } from '../../utils/clipboard';
import { formatA4Questions } from '../curriculum/BulkQuestionUploadModal';

/**
 * Copies questions to the clipboard in the Bulk Upload (A4) format, ready to paste back into Bulk Upload.
 * questions: curriculum questions ({ question }) or mock test questions ({ questionText }).
 * label: button text (the count is added unless showCount is false).
 * className: the button's look, so it matches the buttons next to it.
 */
export const CopyQuestionsButton = ({
  questions = [],
  label = 'Copy',
  showCount = true,
  className = '',
  iconClassName = 'w-3.5 h-3.5',
  title
}) => {
  const { getDifficultyLabel, showToast } = useApp();
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const count = questions.length;
  const handleCopy = async (e) => {
    e.stopPropagation(); // don't open / close a row the button sits in
    if (!count) return;
    const text = formatA4Questions(
      questions.map((q) => ({ ...q, question: q.question ?? q.questionText })),
      (q) => getDifficultyLabel(q.difficulty)
    );
    if (!(await copyText(text))) {
      showToast('Could not copy. Your browser blocked the clipboard.', 'warning');
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
    showToast(`Copied ${count} ${count === 1 ? 'question' : 'questions'} in bulk upload format`, 'success', 3000);
  };

  const what = `${count} ${count === 1 ? 'question' : 'questions'}`;
  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!count}
      title={title || (count ? `Copy all ${what} in bulk upload format` : 'No questions to copy yet')}
      aria-label={`Copy all ${what} in bulk upload format`}
      className={`${className} disabled:opacity-40 disabled:cursor-not-allowed`}
    >
      {copied ? (
        <Check className={`${iconClassName} text-emerald-600 dark:text-emerald-400`} aria-hidden="true" />
      ) : (
        <Copy className={`${iconClassName} text-[#087F8C] dark:text-cyan-300`} aria-hidden="true" />
      )}
      <span aria-live="polite">
        {copied ? 'Copied' : label}
        {!copied && showCount && count > 0 && <span className="opacity-60"> ({count})</span>}
      </span>
    </button>
  );
};
