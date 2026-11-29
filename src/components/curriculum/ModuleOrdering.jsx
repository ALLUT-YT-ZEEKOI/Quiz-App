import React, { useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, GripVertical, ChevronsUp, ChevronsDown, Check, X, Video, NotebookText, HelpCircle } from 'lucide-react';

/**
 * "Move" button on a module card: opens a small panel with numbered positions
 * (current one highlighted) plus First / Last. The other modules shift by one.
 */
export const ModuleMoveButton = ({ title, position, total, onMove }) => {
  const [open, setOpen] = useState(false);
  const pick = (p) => {
    setOpen(false);
    if (p !== position) onMove(p);
  };
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Move ${title} (now position ${position})`}
        title="Move this module to another position"
        className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
          open
            ? 'bg-[#087F8C] border-[#087F8C] text-white'
            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#087F8C]/50 hover:text-[#087F8C]'
        }`}
      >
        <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
        <span>Move</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-label={`Move ${title}`}
            onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
            className="absolute left-0 bottom-full mb-2 z-40 w-64 p-3 rounded-2xl bg-white dark:bg-surface-darkCard border border-slate-200 dark:border-slate-700 shadow-xl space-y-2.5 animate-in fade-in zoom-in-95 duration-100"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 leading-snug min-w-0">
                Move <span className="text-[#087F8C] dark:text-teal-300 break-words">{title}</span> to
              </p>
              <button type="button" onClick={() => setOpen(false)} className="p-0.5 rounded text-slate-400 hover:text-slate-700" aria-label="Close">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={position === 1}
                onClick={() => pick(1)}
                className="py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 hover:border-[#087F8C] hover:text-[#087F8C] disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronsUp className="w-3.5 h-3.5" /> First
              </button>
              <button
                type="button"
                disabled={position === total}
                onClick={() => pick(total)}
                className="py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 hover:border-[#087F8C] hover:text-[#087F8C] disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronsDown className="w-3.5 h-3.5" /> Last
              </button>
            </div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Or pick a position</p>
            <div className="grid grid-cols-5 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
              {Array.from({ length: total }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => pick(p)}
                  aria-current={p === position ? 'true' : undefined}
                  aria-label={p === position ? `Position ${p} (current)` : `Position ${p}`}
                  className={`h-8 rounded-lg text-xs font-extrabold border transition-colors ${
                    p === position
                      ? 'bg-[#087F8C] border-[#087F8C] text-white'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#087F8C] hover:text-[#087F8C]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

/**
 * Reorder mode: all modules as a compact list. Drag a row by its handle (computer) or use the
 * arrows (phone), then Save. Nothing changes for students until Save.
 */
export const ModuleReorderList = ({ modules, onSave, onCancel }) => {
  const [order, setOrder] = useState(() => modules.map((m) => m.id));
  const [dragId, setDragId] = useState(null);
  const byId = new Map(modules.map((m) => [m.id, m]));
  const changed = order.some((id, i) => id !== modules[i]?.id);

  const move = (id, to) =>
    setOrder((prev) => {
      const from = prev.indexOf(id);
      const target = Math.max(0, Math.min(prev.length - 1, to));
      if (from < 0 || from === target) return prev;
      const next = [...prev];
      next.splice(from, 1);
      next.splice(target, 0, id);
      return next;
    });

  return (
    <div className="rounded-2xl border-2 border-[#087F8C]/40 bg-white dark:bg-surface-darkCard shadow-subtle">
      {/* Stays at the top while scrolling a long list, so Save is always in reach */}
      <div className="sticky top-0 z-10 rounded-t-[14px] px-3 sm:px-4 py-2.5 bg-[#E6F4F6] dark:bg-[#0E353E] border-b border-[#087F8C]/20 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#0C4E5B] dark:text-cyan-200">
          <span className="hidden sm:inline">Drag a module by its handle, or use the arrows.</span>
          <span className="sm:hidden">Use the arrows to move modules.</span>
          <span className="font-semibold opacity-80"> Students see this order after you save.</span>
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" /> Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(order)}
            disabled={!changed}
            className="h-8 px-3 rounded-lg bg-[#087F8C] hover:bg-[#0C4E5B] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" /> Save order
          </button>
        </div>
      </div>

      <ol className="divide-y divide-slate-100 dark:divide-slate-800">
        {order.map((id, i) => {
          const m = byId.get(id);
          if (!m) return null;
          const original = modules.findIndex((x) => x.id === id);
          return (
            <li
              key={id}
              draggable
              onDragStart={(e) => {
                setDragId(id);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragId && dragId !== id) move(dragId, i);
              }}
              onDrop={(e) => e.preventDefault()}
              onDragEnd={() => setDragId(null)}
              className={`px-2 sm:px-3 py-2 flex items-center gap-2 sm:gap-3 transition-colors ${
                dragId === id ? 'bg-teal-50 dark:bg-teal-950/40 opacity-70' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <span className="hidden sm:flex cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-500 shrink-0" aria-hidden="true">
                <GripVertical className="w-4 h-4" />
              </span>
              <span className="w-7 h-7 rounded-lg bg-[#087F8C] text-white text-xs font-black flex items-center justify-center shrink-0">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{m.title}</p>
                <p className="text-[10px] text-slate-400 flex items-center gap-2">
                  <span className="inline-flex items-center gap-0.5"><Video className="w-3 h-3" /> {m.videos?.length || 0}</span>
                  <span className="inline-flex items-center gap-0.5"><NotebookText className="w-3 h-3" /> {m.notes?.length || 0}</span>
                  <span className="inline-flex items-center gap-0.5"><HelpCircle className="w-3 h-3" /> {m.questions?.length || 0}</span>
                  {original !== i && <span className="font-bold text-amber-600 dark:text-amber-400">was {original + 1}</span>}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => move(id, i - 1)}
                  disabled={i === 0}
                  aria-label={`Move ${m.title} up`}
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#087F8C] hover:border-[#087F8C] flex items-center justify-center disabled:opacity-30 disabled:pointer-events-none"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(id, i + 1)}
                  disabled={i === order.length - 1}
                  aria-label={`Move ${m.title} down`}
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#087F8C] hover:border-[#087F8C] flex items-center justify-center disabled:opacity-30 disabled:pointer-events-none"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
