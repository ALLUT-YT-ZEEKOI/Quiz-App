import React from 'react';
import { CalendarDays, Pin, Plus } from 'lucide-react';
import { ReorderGrid } from '../common/ReorderGrid';

export function MockTestCardGrid({ days, pinnedIds, className, onAdd, children: renderTest }) {
  const pinned = days.flatMap(({ tests }) => tests.filter((test) => pinnedIds.has(test.id)));
  const groups = days.map(({ day, tests }) => ({ day, tests: tests.filter((test) => !pinnedIds.has(test.id)) }));
  if (pinned.length) groups.unshift({ day: null, tests: pinned });
  return (
    <ReorderGrid className={className}>
      {groups.filter(({ tests }) => tests.length).flatMap(({ day, tests }) => {
        const Icon = day === null ? Pin : CalendarDays;
        return [
          <div key={`heading:${day}`} className="col-span-full flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Icon className="size-4 text-[#087F8C] dark:text-teal-300" />
              {day === null ? 'Pinned' : `Day ${day}`}
              {onAdd && <span className="text-[10px] rounded-full bg-[#E8F3F4] dark:bg-slate-800 px-2 py-0.5">{tests.length} {tests.length === 1 ? 'test' : 'tests'}</span>}
            </h2>
            {onAdd && day !== null && <button type="button" onClick={() => onAdd(day)} className="text-xs font-bold text-[#087F8C] dark:text-teal-300 hover:underline flex items-center gap-1"><Plus className="size-3.5" /> Add to Day {day}</button>}
          </div>,
          ...tests.map((test) => renderTest(test, day === null))
        ];
      })}
    </ReorderGrid>
  );
}
