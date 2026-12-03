import React from 'react';
import { Eye, EyeOff, Check, ChevronDown, ListFilter } from 'lucide-react';

// Colours of question levels (by the level's colour, so renamed levels keep theirs).
// Violet is the "All" level (a question in every level).

/** Light badge: "Basic", "8 Advanced" … */
export const levelTone = (color) =>
  color === 'emerald'
    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
    : color === 'red'
    ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300 border-red-200 dark:border-red-800/60'
    : color === 'violet'
    ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300 border-violet-200 dark:border-violet-800/60'
    : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border-amber-200 dark:border-amber-800/60';

/** Solid fill of a selected level button. */
export const levelSolid = (color) =>
  color === 'emerald'
    ? 'bg-emerald-600 text-white border-emerald-600'
    : color === 'red'
    ? 'bg-red-600 text-white border-red-600'
    : color === 'violet'
    ? 'bg-violet-600 text-white border-violet-600'
    : 'bg-amber-500 text-white border-amber-500';

/** Small round dot in the level's colour. */
const levelDot = (color) =>
  color === 'emerald' ? 'bg-emerald-500' : color === 'red' ? 'bg-rose-500' : color === 'violet' ? 'bg-violet-500' : 'bg-amber-500';

const menuBtn =
  'h-8 px-2.5 rounded-lg text-[11px] font-extrabold border inline-flex items-center gap-1.5 transition-all active:scale-[0.97] whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60';

/** A button with a small pop-up panel under it (a tap outside or Esc closes it). */
const Popover = ({ button, children, width = 'w-64', align = 'left' }) => {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <div className="relative">
      {button({ open, toggle: () => setOpen((v) => !v) })}
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-1.5 z-40 ${width} max-w-[calc(100vw-2rem)] p-2 rounded-2xl bg-white dark:bg-surface-darkCard border border-slate-200 dark:border-slate-700 shadow-xl`}
          >
            {children({ close: () => setOpen(false) })}
          </div>
        </>
      )}
    </div>
  );
};

/**
 * "Filter" menu: which questions the admin sees in the list.
 * options: [{ id, label, color, count }] (the levels, "All" last); value: 'All' (every question) or a level id.
 */
export const LevelFilterMenu = ({ options, total, value = 'All', onChange }) => {
  const active = value !== 'All' ? options.find((o) => o.id === value) : null;
  return (
    <Popover
      width="w-60"
      button={({ open, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-haspopup="menu"
          title="Show the questions of one level"
          className={`${menuBtn} ${
            active
              ? 'bg-[#E6F4F6] dark:bg-[#0E353E] border-[#087F8C]/50 text-[#0C4E5B] dark:text-cyan-300'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300'
          }`}
        >
          <ListFilter className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {active ? (
            <>
              <span className={`w-1.5 h-1.5 rounded-full ${levelDot(active.color)}`} aria-hidden="true" />
              {active.label} · {active.count}
            </>
          ) : (
            'Filter'
          )}
          <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      )}
    >
      {({ close }) => {
        const Item = ({ id, label, color, count }) => {
          const selected = value === id;
          return (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={selected}
              disabled={!count && !selected}
              onClick={() => {
                onChange(id);
                close();
              }}
              className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                selected ? 'bg-[#E6F4F6] dark:bg-[#0E353E] text-[#0C4E5B] dark:text-cyan-300' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {color ? (
                <span className={`w-2 h-2 rounded-full shrink-0 ${levelDot(color)}`} aria-hidden="true" />
              ) : (
                <span className="w-2 shrink-0" aria-hidden="true" />
              )}
              <span className="flex-1 truncate">{label}</span>
              <span className="text-[10px] font-extrabold text-slate-400 tabular-nums">{count}</span>
              <Check className={`w-3.5 h-3.5 shrink-0 ${selected ? '' : 'invisible'}`} aria-hidden="true" />
            </button>
          );
        };
        return (
          <div role="menu" aria-label="Filter questions by level" className="space-y-0.5">
            <Item id="All" label="All questions" count={total} />
            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
            {options.map((o) => (
              <Item key={o.id} id={o.id} label={o.id === 'all' ? 'Marked “All”' : o.label} color={o.color} count={o.count} />
            ))}
          </div>
        );
      }}
    </Popover>
  );
};

/**
 * "Levels" menu: which levels students see. levels: [{ id, label, color, count }] (the three tiers);
 * hidden: { hard: true }; onToggle(level, visible). allCount: questions marked All (shown in every
 * visible level). locked: a reason the whole thing is hidden anyway (e.g. the day is hidden).
 */
export const LevelVisibilityMenu = ({ levels, hidden = {}, onToggle, allCount = 0, locked = null }) => {
  const hiddenCount = levels.filter((l) => hidden[l.id]).length;
  return (
    <Popover
      width="w-64"
      button={({ open, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          disabled={!!locked}
          aria-expanded={open}
          aria-haspopup="dialog"
          title={locked || 'Choose which levels students can see'}
          className={`${menuBtn} ${
            hiddenCount
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300'
          }`}
        >
          {hiddenCount ? <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
          {hiddenCount ? `Levels · ${hiddenCount} hidden` : 'Levels'}
          <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      )}
    >
      {() => (
        <div role="group" aria-label="Levels students see">
          <p className="px-2 pt-1 pb-2 text-[11px] font-extrabold text-slate-700 dark:text-slate-200">Levels students see</p>
          <div className="space-y-0.5">
            {levels.map((l) => {
              const on = !hidden[l.id];
              return (
                <div key={l.id} className="px-2 py-1.5 rounded-xl flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${levelDot(l.color)}`} aria-hidden="true" />
                  <span className={`flex-1 truncate text-xs font-bold ${on ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400 line-through'}`}>{l.label}</span>
                  <span className="text-[10px] font-extrabold text-slate-400 tabular-nums">{l.count}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`${l.label}: ${on ? 'visible to students' : 'hidden from students'}`}
                    onClick={() => onToggle(l, !on)}
                    className={`w-[4.5rem] h-7 rounded-lg text-[10px] font-extrabold border inline-flex items-center justify-center gap-1 transition-colors ${
                      on
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                        : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300/70'
                    }`}
                  >
                    {on ? <Eye className="w-3 h-3" aria-hidden="true" /> : <EyeOff className="w-3 h-3" aria-hidden="true" />}
                    {on ? 'Visible' : 'Hidden'}
                  </button>
                </div>
              );
            })}
          </div>
          {allCount > 0 && (
            <p className="px-2 pt-2 mt-1 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
              {allCount} {allCount === 1 ? 'question is' : 'questions are'} marked <strong className="text-violet-600 dark:text-violet-300">All</strong>: shown in every visible level.
            </p>
          )}
        </div>
      )}
    </Popover>
  );
};
