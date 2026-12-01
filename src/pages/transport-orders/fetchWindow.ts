import type { DateRangeValue } from '@/types/date-range';

const BOOKED_AHEAD_DAYS = 30;

function daysBefore(day: Date, days: number): Date {
  const d = new Date(day);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - days);
  return d;
}

export function transportOrderFetchWindow(
  entryFrom: Date | null,
  rangeDays: number,
  today: Date = new Date(),
): DateRangeValue {
  const to = daysBefore(today, 0);
  const trailing = daysBefore(today, rangeDays);
  const from =
    entryFrom && !Number.isNaN(entryFrom.getTime())
      ? new Date(Math.min(trailing.getTime(), daysBefore(entryFrom, BOOKED_AHEAD_DAYS).getTime()))
      : trailing;
  return { from, to, preset: 'custom' };
}
