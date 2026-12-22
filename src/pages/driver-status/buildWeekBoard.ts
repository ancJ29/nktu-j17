/**
 * The drivers' week: each listed driver by the seven days of a Monday-to-Sunday week. It is
 * seven calls of `buildDayBoard`, never a second reading of the orders, so a day and its
 * column cannot disagree. Pure, and wordless like the day builder.
 */
import {
  buildDayBoard,
  shiftDay,
  type BoardDriver,
  type BoardRow,
  type DayBoard,
  type DayBoardInput,
} from './buildDayBoard';

export type WeekCell = {
  day: string;
  /** The day board's own state for this driver; hired and unlisted rows are `job` or `free`. */
  state: BoardRow['state'];
  /** Jobs that day (legs). */
  jobs: number;
};

export type WeekRow = {
  /** `fleet`: a listed driver. `unlisted`: fleet legs whose driver is not listed. `hired`: hired legs. */
  kind: 'fleet' | 'unlisted' | 'hired';
  key: string;
  driver?: BoardDriver;
  /** Seven cells, Monday first. */
  cells: WeekCell[];
  totals: {
    /** Days with at least one job. */
    jobDays: number;
    /** Days a leave covers. */
    leaveDays: number;
    jobs: number;
  };
};

export type WeekBoard = {
  /** The seven days, Monday first. */
  days: string[];
  rows: WeekRow[];
  /** The day boards the cells were read from, one per day: the export prints these. */
  boards: DayBoard[];
  /** Order rows that could not be placed on any day (the same on every day). */
  skipped: number;
};

export type WeekBoardInput = Omit<DayBoardInput, 'day'> & {
  /** Any day of the week, `YYYY-MM-DD`. */
  day: string;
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

function totalsOf(cells: WeekCell[]): WeekRow['totals'] {
  return {
    jobDays: cells.filter((c) => c.jobs > 0).length,
    leaveDays: cells.filter((c) => c.state === 'leave' || c.state === 'clash').length,
    jobs: cells.reduce((sum, c) => sum + c.jobs, 0),
  };
}

export function buildWeekBoard(input: WeekBoardInput): WeekBoard {
  const days = weekDays(input.day);
  const boards = days.map((day) => buildDayBoard({ ...input, day }));

  const fleet: WeekRow[] = boards[0].rows
    .filter((r) => r.kind === 'fleet')
    .map((first, i) => {
      const cells = boards.map((b, d): WeekCell => {
        const row = b.rows[i];
        return { day: days[d], state: row.state, jobs: row.jobs.length };
      });
      return {
        kind: 'fleet',
        key: first.key,
        driver: first.driver,
        cells,
        totals: totalsOf(cells),
      };
    });

  const counted = (kind: 'unlisted' | 'hired'): WeekRow | undefined => {
    const cells = boards.map((b, d): WeekCell => {
      const jobs = b.rows.filter((r) => r.kind === kind).length;
      return { day: days[d], state: jobs > 0 ? 'job' : 'free', jobs };
    });
    const totals = totalsOf(cells);
    return totals.jobs > 0 ? { kind, key: kind, cells, totals } : undefined;
  };

  const tail = [counted('unlisted'), counted('hired')].filter((r): r is WeekRow => !!r);
  return { days, rows: [...fleet, ...tail], boards, skipped: boards[0].skipped };
}
