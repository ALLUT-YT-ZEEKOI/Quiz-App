import React, { useState } from 'react';
import { Pin } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function useCardPins(kind) {
  const { currentRole, currentUserId, adminPinOwner, subjectPins, pinnedTests, setCardPinned } = useApp();
  const [pending, setPending] = useState(null);
  const pins = kind === 'subject' ? subjectPins : pinnedTests;
  const ids = new Set();
  for (const pin of pins) {
    const mine = currentRole === 'student' ? pin.studentId === currentUserId : pin.adminId && pin.adminId === adminPinOwner;
    if (mine && (kind === 'subject' || pin.kind === 'mock')) ids.add(kind === 'subject' ? pin.subjectId : pin.testId);
  }
  if (pending) {
    if (pending.pinned) ids.add(pending.id);
    else ids.delete(pending.id);
  }
  const toggle = async (id) => {
    if (pending) return;
    const pinned = !ids.has(id);
    setPending({ id, pinned });
    try {
      await setCardPinned(kind, id, pinned);
    } finally {
      setPending(null);
    }
  };
  return { ids, pending, toggle };
}

export function CardPin({ pins, id, label }) {
  const pinned = pins.ids.has(id);
  return (
    <button type="button" aria-label={`Pin ${label} to the top`} title={pinned ? `Unpin ${label}` : `Pin ${label} to the top`}
      aria-pressed={pinned} aria-busy={pins.pending?.id === id} aria-disabled={!!pins.pending}
      onClick={() => pins.toggle(id)}
      className="inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-teal-600 aria-pressed:border-teal-600 aria-pressed:bg-teal-50 aria-pressed:text-teal-800 dark:border-slate-700 dark:text-slate-300 dark:aria-pressed:bg-teal-950 dark:aria-pressed:text-teal-300">
      <Pin aria-hidden="true" className={`size-4 motion-safe:transition-transform motion-safe:duration-200 ${pinned ? 'fill-current -rotate-12' : ''}`} />
    </button>
  );
}
