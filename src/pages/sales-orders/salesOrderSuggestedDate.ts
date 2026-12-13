import type { SalesOrder, SalesOrderExtra } from '@/types';
import { formatDate } from '@/utils/dateFormat';

export function readSuggestedDeliveryDate(
  extra: Pick<SalesOrderExtra, 'suggestedDeliveryDate'> | undefined,
): number | undefined {
  const value: unknown = extra?.suggestedDeliveryDate;
  return typeof value === 'number' ? value : undefined;
}

export function canSetSuggestedDeliveryDate({
  allowed,
  canEdit,
  isClosed,
  isCancelled,
  statusReleasesDR,
  operator,
  assignedStaff,
  picDepartments,
}: {
  readonly allowed: boolean;
  readonly canEdit: boolean;
  readonly isClosed: boolean;
  readonly isCancelled: boolean;

  readonly statusReleasesDR: boolean;
  readonly operator: {
    readonly id: string | undefined;
    readonly department: string | undefined;
    readonly isRoot: boolean;
  };
  readonly assignedStaff: string | undefined;
  readonly picDepartments: readonly string[];
}): boolean {
  if (!allowed || !canEdit || isClosed || isCancelled || !statusReleasesDR) return false;
  if (operator.isRoot || picDepartments.length === 0) return true;
  if (operator.id !== undefined && operator.id === assignedStaff) return true;
  return operator.department !== undefined && picDepartments.includes(operator.department);
}

export function formatSuggestedDeliveryDates(
  orders: readonly Pick<SalesOrder, 'extra'>[],
): string | undefined {
  const days = orders
    .map((o) => readSuggestedDeliveryDate(o.extra))
    .filter((ms): ms is number => ms !== undefined)
    .sort((a, b) => a - b)
    .map((ms) => formatDate(ms));
  if (days.length === 0) return undefined;
  if (orders.length === 1) return days[0];
  const counts = new Map<string, number>();
  for (const day of days) counts.set(day, (counts.get(day) ?? 0) + 1);
  return [...counts].map(([day, n]) => `${day} (${n})`).join(', ');
}
