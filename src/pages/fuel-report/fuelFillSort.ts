import type { FuelFill } from '@/types/fuel-report';
import { fillDriver, type FuelStatus } from './fuelReportModel';

export const SORTABLE_COLUMNS = ['date', 'driver', 'status'] as const;

const STATUS_RANK: Record<FuelStatus, number> = { ok: 1, notYet: 2, warning: 3 };

export function sortShownFills(
  rows: readonly FuelFill[],
  sort: string | undefined,
  statusOfFill: (row: FuelFill) => FuelStatus | undefined,
): readonly FuelFill[] {
  if (!sort) return rows;
  const [column, dir] = sort.split('_');
  const sign = dir === 'asc' ? 1 : -1;
  const rank = (row: FuelFill) => {
    const status = statusOfFill(row);
    return status ? STATUS_RANK[status] : 0;
  };
  const compare: Record<string, (a: FuelFill, b: FuelFill) => number> = {
    date: (a, b) => sign * String(a.recordDate).localeCompare(String(b.recordDate)),
    driver: (a, b) => {
      const [x, y] = [fillDriver(a).trim(), fillDriver(b).trim()];
      if (!x || !y) return Number(!x) - Number(!y);
      return sign * x.localeCompare(y, 'vi');
    },
    status: (a, b) => sign * (rank(a) - rank(b)),
  };
  const by = compare[column!];
  return by ? [...rows].sort(by) : rows;
}
