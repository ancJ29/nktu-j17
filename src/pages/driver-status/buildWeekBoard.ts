/**
 * The drivers' week, read from the typed lines: one row per distinct Số xe + Tên tài xế pair of the
 * week, in the order the pair first appears, by the seven days. Pure and wordless, like the day.
 */
import type { DriverSheetRow } from '@/types';
import { buildDaySheet, shiftDay, type SheetLine } from './buildDaySheet';

export type WeekCell = {
  day: string;
  /** `job`: at least one job line; `leave`: a Nghỉ phép line and no job; else `free` (blank). */
  state: 'job' | 'leave' | 'free';
  /** Job lines that day. */
  jobs: number;
};

export type WeekRow = {
  /** The pair, joined: unique in a week. */
  key: string;
  truck: string;
  driver: string;
  /** Seven cells, Monday first. */
  cells: WeekCell[];
  totals: {
    /** Days with at least one job. */
    jobDays: number;
    /** Days with a Nghỉ phép line. */
    leaveDays: number;
    jobs: number;
  };
};

export type WeekBoard = {
  /** The seven days, Monday first. */
  days: string[];
  rows: WeekRow[];
  /** The days' lines, one list per day: the export prints these. */
  sheets: SheetLine[][];
};

/** The Monday of the week that holds `day`. */
export function weekStart(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
  return shiftDay(day, -((dow + 6) % 7));
}

export function weekDays(day: string): string[] {
  const first = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => shiftDay(first, i));
}

/** A line is a job when any of its job cells holds something; a copied truck and driver alone is not. */
const isJob = (l: SheetLine) =>
  !l.leave &&
  !!(l.customer.trim() || l.shipmentType || l.pickup.trim() || l.delivery.trim() || l.note.trim());

const pairKey = (l: SheetLine) => `${l.truck.trim()}\u0000${l.driver.trim()}`;

export function buildWeekBoard(rows: readonly DriverSheetRow[], day: string): WeekBoard {
  const days = weekDays(day);
  const sheets = days.map((d) => buildDaySheet(rows, d));

  const pairs = new Map<string, { truck: string; driver: string }>();
  for (const lines of sheets) {
    for (const l of lines) {
      if (!l.truck.trim() && !l.driver.trim()) continue;
      const key = pairKey(l);
      if (!pairs.has(key)) pairs.set(key, { truck: l.truck.trim(), driver: l.driver.trim() });
    }
  }

  const out: WeekRow[] = [...pairs.entries()].map(([key, who]) => {
    const cells = sheets.map((lines, d): WeekCell => {
      const own = lines.filter((l) => pairKey(l) === key);
      const jobs = own.filter(isJob).length;
      const leave = own.some((l) => l.leave);
      return { day: days[d], state: jobs > 0 ? 'job' : leave ? 'leave' : 'free', jobs };
    });
    return {
      key,
      ...who,
      cells,
      totals: {
        jobDays: cells.filter((c) => c.jobs > 0).length,
        leaveDays: sheets.filter((lines) => lines.some((l) => pairKey(l) === key && l.leave))
          .length,
        jobs: cells.reduce((sum, c) => sum + c.jobs, 0),
      },
    };
  });
  return { days, rows: out, sheets };
}
