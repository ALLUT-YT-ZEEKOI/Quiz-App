import React, { useState } from 'react';
import { IndianRupee, CalendarRange, Hourglass, Users, ChevronDown, BookOpen } from 'lucide-react';
import { parseDate } from '../../utils/subscriptionUtils';

const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

/** Money from one subscription: what the student paid (access given free by the admin counts as ₹0). */
const paidAmount = (s) => (s.grantedByAdmin ? 0 : Math.max(0, Number(s.amount) || 0));

/** When the payment counts as received: the approval date (older records: the request date). */
const paidOn = (s) => parseDate(s.reviewedAt) || parseDate(s.requestedAt);

/**
 * Admin: revenue from subscriptions. Approved payments count as revenue (also after the access
 * has ended); pending requests are shown separately; rejected ones never count.
 * subscriptions: the list in view (already narrowed to one subject when a subject is chosen).
 */
export const RevenueSummary = ({ subscriptions = [], subjects = [], subjectName = '' }) => {
  const [showBySubject, setShowBySubject] = useState(false);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const approved = subscriptions.filter((s) => s.status === 'approved');
  const paid = approved.filter((s) => paidAmount(s) > 0);
  const total = paid.reduce((n, s) => n + paidAmount(s), 0);
  const thisMonth = paid.filter((s) => (paidOn(s) || 0) >= monthStart).reduce((n, s) => n + paidAmount(s), 0);
  const lastMonth = paid
    .filter((s) => {
      const d = paidOn(s);
      return d && d >= lastMonthStart && d < monthStart;
    })
    .reduce((n, s) => n + paidAmount(s), 0);
  const pending = subscriptions.filter((s) => s.status === 'pending');
  const pendingTotal = pending.reduce((n, s) => n + paidAmount(s), 0);
  const payingStudents = new Set(paid.map((s) => s.studentId)).size;

  // Revenue per subject (batch), highest first
  const bySubject = Object.values(
    paid.reduce((acc, s) => {
      const key = s.subjectId || s.subjectName || '?';
      const name = subjects.find((c) => c.id === s.subjectId)?.name || s.subjectName || 'Subject';
      acc[key] = acc[key] || { key, name, amount: 0, count: 0 };
      acc[key].amount += paidAmount(s);
      acc[key].count += 1;
      return acc;
    }, {})
  ).sort((a, b) => b.amount - a.amount);
  const top = bySubject[0]?.amount || 1;

  const tiles = [
    {
      label: subjectName ? `Revenue · ${subjectName}` : 'Total revenue',
      value: inr(total),
      note: `${paid.length} paid ${paid.length === 1 ? 'subscription' : 'subscriptions'}`,
      Icon: IndianRupee,
      tone: 'from-[#0C4E5B] to-[#14B8A6] text-white',
      main: true
    },
    {
      label: 'This month',
      value: inr(thisMonth),
      note: `Last month ${inr(lastMonth)}`,
      Icon: CalendarRange,
      tone: 'bg-white dark:bg-surface-darkCard'
    },
    {
      label: 'Waiting for approval',
      value: inr(pendingTotal),
      note: `${pending.length} pending ${pending.length === 1 ? 'request' : 'requests'}`,
      Icon: Hourglass,
      tone: 'bg-white dark:bg-surface-darkCard'
    },
    {
      label: 'Paying students',
      value: payingStudents.toLocaleString('en-IN'),
      note: payingStudents ? `Avg ${inr(total / payingStudents)} each` : 'No payments yet',
      Icon: Users,
      tone: 'bg-white dark:bg-surface-darkCard'
    }
  ];

  return (
    <section aria-label="Revenue" className="space-y-2.5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {tiles.map(({ label, value, note, Icon, tone, main }) => (
          <div
            key={label}
            className={`p-3 sm:p-4 rounded-2xl border shadow-subtle min-w-0 ${
              main ? `bg-gradient-to-br border-transparent ${tone}` : `${tone} border-slate-200/80 dark:border-slate-800`
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider truncate ${main ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                {label}
              </p>
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  main ? 'bg-white/15 text-white' : 'bg-[#E6F4F6] dark:bg-[#0E353E] text-[#087F8C] dark:text-teal-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className={`mt-1 text-xl sm:text-2xl font-black tracking-tight truncate ${main ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
              {value}
            </p>
            <p className={`text-[10px] sm:text-[11px] font-semibold truncate ${main ? 'text-teal-100/90' : 'text-slate-400'}`}>{note}</p>
          </div>
        ))}
      </div>

      {!subjectName && bySubject.length > 1 && (
        <div className="rounded-2xl bg-white dark:bg-surface-darkCard border border-slate-200/80 dark:border-slate-800 shadow-subtle overflow-hidden">
          <button
            type="button"
            onClick={() => setShowBySubject((v) => !v)}
            aria-expanded={showBySubject}
            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#087F8C]" /> Revenue by subject
            </span>
            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${showBySubject ? 'rotate-180' : ''}`} />
          </button>
          {showBySubject && (
            <ul className="px-3.5 pb-3 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-2.5">
              {bySubject.map((row) => (
                <li key={row.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">{row.name}</span>
                    <span className="shrink-0 text-slate-500">
                      <strong className="text-slate-900 dark:text-white">{inr(row.amount)}</strong> · {row.count}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-[#14B8A6]" style={{ width: `${Math.max(3, (row.amount / top) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};

export default RevenueSummary;
