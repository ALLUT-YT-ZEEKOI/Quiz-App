import React, { useId } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Megaphone, Radio } from 'lucide-react';

const types = new Map([
  ['announcement', { label: 'Announcement', icon: Megaphone, badgeBg: 'bg-teal-50 text-teal-800 border-teal-300 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800', accent: 'border-l-4 border-l-[#087F8C]' }],
  ['exam_alert', { label: 'Exam Alert', icon: Radio, badgeBg: 'bg-cyan-50 text-cyan-800 border-cyan-300 dark:bg-cyan-950/60 dark:text-cyan-200 dark:border-cyan-800', accent: 'border-l-4 border-l-cyan-500' }],
  ['important', { label: 'Important Notice', icon: AlertCircle, badgeBg: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800', accent: 'border-l-4 border-l-amber-500' }],
  ['urgent', { label: 'Urgent Alert', icon: AlertTriangle, badgeBg: 'bg-red-50 text-red-800 border-red-300 dark:bg-red-950/60 dark:text-red-200 dark:border-red-800', accent: 'border-l-4 border-l-red-500' }],
  ['system', { label: 'System Notification', icon: CheckCircle2, badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800', accent: 'border-l-4 border-l-emerald-500' }]
]);

const prefix = 'custom:';
export const isCustomCategory = (type) => typeof type === 'string' && type.startsWith(prefix);
export const categoryLabel = (type) => isCustomCategory(type) ? type.slice(prefix.length) : types.get(type)?.label;
export const getTypeMeta = (type) => {
  const base = types.get(type) || types.get('announcement');
  return isCustomCategory(type) ? { ...base, label: type.slice(prefix.length) } : base;
};

export function categoryOptions(notices) {
  const ids = new Map();
  for (const { type } of notices) {
    const label = categoryLabel(type)?.toLowerCase();
    if (label && !ids.has(label)) ids.set(label, type);
  }
  return [...ids.values()];
}

export function resolveCategory(input, options) {
  const label = input.trim().replace(/\s+/g, ' ');
  if (!label) return null;
  const matches = (id) => categoryLabel(id)?.toLowerCase() === label.toLowerCase();
  return options.find(matches) || [...types.keys()].find(matches) || prefix + label;
}

export function matchesCategory(type, filter) {
  return filter === 'All' || categoryLabel(type)?.toLowerCase() === categoryLabel(filter)?.toLowerCase();
}

const fieldStyle = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

export function CategoryField({ value, onChange, options }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-bold text-slate-700 dark:text-slate-200">Category / Notification Type</label>
      <input id={id} list={id + '-choices'} value={value} onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.currentTarget.select()} placeholder="e.g. Warning" maxLength={60} required autoComplete="off"
        aria-describedby={id + '-hint'} className={fieldStyle} />
      <datalist id={id + '-choices'}>
        {options.map((type) => <option key={type} value={getTypeMeta(type).label} />)}
      </datalist>
      <p id={id + '-hint'} className="text-xs text-slate-600 dark:text-slate-400">{options.length ? 'Choose a category or type a new one.' : 'Type a category for this notice.'}</p>
    </div>
  );
}

export function CategoryFilter({ options, value, onChange }) {
  if (!options.length) return null;
  return (
    <select aria-label="Filter notices by category" className={fieldStyle} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="All">All categories</option>
      {options.map((type) => <option key={type} value={type}>{getTypeMeta(type).label}</option>)}
    </select>
  );
}
