import { isExternalTruck } from '@/pages/transport-orders/externalTruck';
import { orderTotals } from '@/pages/transport-orders/transportOrderPricing';
import type { TransportOrder } from '@/types';

export const DONE_STATUSES: readonly string[] = ['completed', 'entered_manifest'];

export const EXTERNAL_TRUCK_KEY = 'external';
export const NO_CUSTOMER_KEY = 'none';

export type RevenueRow = {
  key: string;

  label: string | null;
  revenue: number;

  share: number;
  orders: number;

  plates?: number;
};

export type TransportRevenue = {
  total: number;
  orders: number;
  doneRevenue: number;
  doneOrders: number;

  unpricedOrders: number;
  hasMultiTrip: boolean;
  byCustomer: RevenueRow[];
  byTruck: RevenueRow[];
};

export type RevenueInput = {
  isInMonth: (entryDate: TransportOrder['entryDate'] | undefined) => boolean;

  customerLabel: (code: string) => string | undefined;

  truckLabel: (id: string) => string | undefined;
};

type Acc = {
  key: string;
  label: string | null;
  revenue: number;
  orders: number;
  plates: Set<string>;
};

const normPlate = (plate: string | undefined | null) =>
  (plate ?? '').replace(/\s+/g, '').toLowerCase();

export function splitEvenly(amount: number, parts: number): number[] {
  const base = Math.floor(amount / parts);
  const rest = amount - base * parts;
  return Array.from({ length: parts }, (_, i) => base + (i < rest ? 1 : 0));
}

function bump(map: Map<string, Acc>, key: string, label: string | null): Acc {
  let acc = map.get(key);
  if (!acc) {
    acc = { key, label, revenue: 0, orders: 0, plates: new Set() };
    map.set(key, acc);
  }
  return acc;
}

function toRows(map: Map<string, Acc>, total: number, collator: Intl.Collator): RevenueRow[] {
  return [...map.values()]
    .sort(
      (a, b) =>
        b.revenue - a.revenue ||
        collator.compare(a.label ?? '', b.label ?? '') ||
        collator.compare(a.key, b.key),
    )
    .map((a) => ({
      key: a.key,
      label: a.label,
      revenue: a.revenue,
      share: total > 0 ? a.revenue / total : 0,
      orders: a.orders,
      ...(a.key === EXTERNAL_TRUCK_KEY ? { plates: a.plates.size } : {}),
    }));
}

export function buildTransportRevenue(
  orders: readonly TransportOrder[],
  input: RevenueInput,
): TransportRevenue {
  const collator = new Intl.Collator('vi');
  const customers = new Map<string, Acc>();
  const trucks = new Map<string, Acc>();
  let total = 0;
  let count = 0;
  let doneRevenue = 0;
  let doneOrders = 0;
  let unpricedOrders = 0;
  let hasMultiTrip = false;

  for (const o of orders) {
    if (o.extra?.isDeleted || o.extra?.cancellation) continue;
    if (!input.isInMonth(o.entryDate)) continue;

    const revenue = orderTotals(o).serviceSubtotal;
    total += revenue;
    count += 1;
    if (revenue <= 0) unpricedOrders += 1;
    if (DONE_STATUSES.includes(o.status)) {
      doneRevenue += revenue;
      doneOrders += 1;
    }

    const code = o.customerCode?.trim();
    const snapshot = o.customerName?.trim();
    const customer = code
      ? bump(customers, `c:${code}`, input.customerLabel(code) || snapshot || code)
      : snapshot
        ? bump(customers, `n:${snapshot}`, snapshot)
        : bump(customers, NO_CUSTOMER_KEY, null);
    customer.revenue += revenue;
    customer.orders += 1;

    const legs =
      o.isMultiTrip && o.trips && o.trips.length > 0
        ? o.trips
        : [{ truckId: o.truckId, truckPlate: o.truckPlate }];
    if (legs.length > 1) hasMultiTrip = true;
    const parts = splitEvenly(revenue, legs.length);
    const used = new Set<Acc>();
    legs.forEach((leg, i) => {
      const hired = isExternalTruck(leg);
      const acc = hired
        ? bump(trucks, EXTERNAL_TRUCK_KEY, null)
        : bump(
            trucks,
            `t:${leg.truckId}`,
            input.truckLabel(leg.truckId) || leg.truckPlate?.trim() || leg.truckId,
          );
      acc.revenue += parts[i];
      if (hired) {
        const plate = normPlate(leg.truckPlate);
        if (plate) acc.plates.add(plate);
      }
      used.add(acc);
    });
    for (const acc of used) acc.orders += 1;
  }

  return {
    total,
    orders: count,
    doneRevenue,
    doneOrders,
    unpricedOrders,
    hasMultiTrip,
    byCustomer: toRows(customers, total, collator),
    byTruck: toRows(trucks, total, collator),
  };
}

export function lastMonths(now: Date, count: number): { value: string; start: Date }[] {
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
    return { value, start };
  });
}

export function monthRange(start: Date): { from: Date; to: Date } {
  return {
    from: new Date(start.getFullYear(), start.getMonth(), 1),
    to: new Date(start.getFullYear(), start.getMonth() + 1, 0),
  };
}
