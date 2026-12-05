'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { WheelPicker } from '@/components/motion/WheelPicker';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const YEARS = Array.from({ length: 7 }, (_, i) => String(2023 + i));

const TIME_SLOTS: string[] = [];
for (let h = 0; h < 24; h++) {
  for (let m = 0; m < 60; m += 15) {
    TIME_SLOTS.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  }
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function nearestTimeSlot(hour: number, minute: number): string {
  const totalMins = hour * 60 + minute;
  const snapped = Math.round(totalMins / 15) * 15;
  const clamped = Math.min(23 * 60 + 45, Math.max(0, snapped));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface DateTimeWheelPickerProps {
  /** ISO-8601 timestamp (when includeTime=true) or YYYY-MM-DD date string (when includeTime=false) */
  value: string;
  onChange: (nextValue: string) => void;
  includeTime?: boolean;
  label?: string;
  className?: string;
}

/**
 * Interactive 3D WheelPicker popover for selecting UTC dates (Month / Day / Year)
 * and, when includeTime is enabled, a 4th Time-of-Day (HH:MM UTC) wheel column.
 */
export function DateTimeWheelPicker({
  value,
  onChange,
  includeTime = false,
  label,
  className = '',
}: DateTimeWheelPickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => {
    const raw = includeTime ? value : `${value}T00:00:00Z`;
    const d = new Date(raw);
    const valid = Number.isNaN(d.getTime()) ? new Date('2026-06-10T15:00:00.000Z') : d;
    const year = Math.min(2029, Math.max(2023, valid.getUTCFullYear()));
    const monthIdx = valid.getUTCMonth();
    const day = valid.getUTCDate();
    const time = nearestTimeSlot(valid.getUTCHours(), valid.getUTCMinutes());
    return {
      month: MONTHS[monthIdx] ?? 'Jun',
      monthIdx,
      day: String(day).padStart(2, '0'),
      year: String(year),
      time,
      exactTime: `${String(valid.getUTCHours()).padStart(2, '0')}:${String(valid.getUTCMinutes()).padStart(2, '0')}`,
    };
  }, [value, includeTime]);

  const maxDays = useMemo(
    () => daysInMonth(Number(parsed.year), parsed.monthIdx),
    [parsed.year, parsed.monthIdx],
  );

  const dayOptions = useMemo(
    () => Array.from({ length: maxDays }, (_, i) => String(i + 1).padStart(2, '0')),
    [maxDays],
  );

  const clampedDayStr = String(Math.min(Number(parsed.day), maxDays)).padStart(2, '0');

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function emitChange(nextMonth: string, nextDay: string, nextYear: string, nextTime: string) {
    const monthIdx = Math.max(0, MONTHS.indexOf(nextMonth));
    const yearNum = Number(nextYear) || 2026;
    const clampedDay = Math.min(Number(nextDay) || 1, daysInMonth(yearNum, monthIdx));
    const mm = String(monthIdx + 1).padStart(2, '0');
    const dd = String(clampedDay).padStart(2, '0');

    if (includeTime) {
      const [hh, min] = (nextTime || '15:00').split(':');
      const iso = new Date(
        Date.UTC(yearNum, monthIdx, clampedDay, Number(hh) || 0, Number(min) || 0, 0),
      ).toISOString();
      onChange(iso);
    } else {
      onChange(`${yearNum}-${mm}-${dd}`);
    }
  }

  const displayText = includeTime
    ? `${parsed.month} ${parsed.day}, ${parsed.year} · ${parsed.exactTime} UTC`
    : `${parsed.month} ${parsed.day}, ${parsed.year}`;

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={label ?? (includeTime ? 'Select valuation date and time' : 'Select date')}
        className="inline-flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-[#f5f8ff] px-3 py-1.5 text-xs font-medium text-slate-900 transition-colors hover:border-[#146fd6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a8ffa] dark:border-[#383838] dark:bg-[#141419] dark:text-white dark:hover:border-[#2a8ffa]"
      >
        <span className="inline-flex items-center gap-2 tabular-nums">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0 text-[#0f68cc] dark:text-[#2a8ffa]"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          <span>{displayText}</span>
        </span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 text-slate-600 transition-transform duration-200 dark:text-neutral-300 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 rounded-2xl border border-slate-300 bg-white p-3.5 shadow-xl dark:border-[#383838] dark:bg-[#0d0d11]">
          <div className="mb-2.5 flex items-center justify-between gap-4 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
              {includeTime ? 'Date & Time (UTC)' : 'Date (UTC)'}
            </span>
            <GlassButton
              type="button"
              material="tinted"
              size="sm"
              tempo="quick"
              onClick={() => setOpen(false)}
              className="bg-[#146fd6] text-white"
            >
              Done
            </GlassButton>
          </div>

          <div className="flex items-start gap-2">
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                Month
              </span>
              <WheelPicker
                options={MONTHS}
                value={parsed.month}
                onValueChange={(m) => emitChange(m, clampedDayStr, parsed.year, parsed.time)}
                visibleCount={5}
                itemHeight={32}
                sound
                aria-label="Month"
                className="w-[74px]"
              />
            </div>

            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                Day
              </span>
              <WheelPicker
                options={dayOptions}
                value={clampedDayStr}
                onValueChange={(d) => emitChange(parsed.month, d, parsed.year, parsed.time)}
                visibleCount={5}
                itemHeight={32}
                sound
                aria-label="Day"
                className="w-[58px]"
              />
            </div>

            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                Year
              </span>
              <WheelPicker
                options={YEARS}
                value={parsed.year}
                onValueChange={(y) => emitChange(parsed.month, clampedDayStr, y, parsed.time)}
                visibleCount={5}
                itemHeight={32}
                sound
                aria-label="Year"
                className="w-[72px]"
              />
            </div>

            {includeTime && (
              <div className="flex flex-col items-center gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                  Time
                </span>
                <WheelPicker
                  options={TIME_SLOTS}
                  value={parsed.time}
                  onValueChange={(t) => emitChange(parsed.month, clampedDayStr, parsed.year, t)}
                  visibleCount={5}
                  itemHeight={32}
                  sound
                  aria-label="Time (UTC)"
                  className="w-[78px]"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
