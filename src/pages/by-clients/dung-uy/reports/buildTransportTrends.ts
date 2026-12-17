import { isExternalTruck } from '@/pages/transport-orders/externalTruck';
import { orderTotals } from '@/pages/transport-orders/transportOrderPricing';
import type { TransportOrder } from '@/types';
import {
  buildTransportRevenue,
  EXTERNAL_TRUCK_KEY,
  NO_CUSTOMER_KEY,
  type RevenueRow,
  type TransportRevenue,
} from './buildTransportRevenue';

export const OTHER_TYPE_KEY = 'other';
export const NO_DRIVER_KEY = 'none';
const MONTHS = 3;

export type TrendInput = {
  today: Date;

  selectedStart: Date;

  isInRange: (entryDate: TransportOrder['entryDate'] | undefined, from: Date, to: Date) => boolean;
  customerLabel: (code: string) => string | undefined;
  truckLabel: (id: string) => string | undefined;

  registerTypeOf: (truckId: string | undefined | null) => string | undefined;

  allowedTypes: readonly string[];
};

export type Kpis = {
  total: number;
  orders: number;

  pricedOrders: number;

  average: number | null;

  labor: number;
};

export type TypeSegment = { key: string; amount: number };

export type DriverAcc = { key: string; label: string; pay: number; trips: number; at: number };

export type MonthTrend = {
  value: string;
  start: Date;

  label: string;

  axisLabel: string;
  isCurrent: boolean;
  revenue: TransportRevenue;
  kpis: Kpis;

  types: TypeSegment[];

  cumulative: number[];
  drivers: Map<string, DriverAcc>;
};

export type Change = { base: number | null; pct: number | null };

export type Compare = {
  baseLabel: string;
  total: Change;
  orders: Change;
  average: Change;
};

export type TrendRow = {
  key: string;
  label: string | null;
  values: (number | null)[];

  share: number;

  count: number;
  plates?: number;
};

export type TransportTrends = {
  months: MonthTrend[];
  selected: MonthTrend;
  compare: Compare;
  customers: TrendRow[];
  trucks: TrendRow[];
  drivers: TrendRow[];

  lostCustomers: number;
  hasMultiTrip: boolean;
};

const day = (y: number, m: number, d: number) => new Date(y, m, d);
export const daysInMonth = (start: Date) =>
  new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
const monthValue = (s: Date) => `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}`;

export function changeOf(current: number | null, base: number | null): Change {
  if (current === null || base === null || base <= 0) return { base, pct: null };
  return { base, pct: ((current - base) / base) * 100 };
}

export function orderJobType(
  o: TransportOrder,
  registerTypeOf: TrendInput['registerTypeOf'],
  allowed: readonly string[],
): string {
  const type = o.extra?.truckType?.trim() || (o.truckId ? registerTypeOf(o.truckId) : undefined);
  return type && allowed.includes(type) ? type : OTHER_TYPE_KEY;
}

type Collected = Pick<MonthTrend, 'revenue' | 'kpis' | 'types' | 'drivers'> & { daily: number[] };

function collect(
  orders: readonly TransportOrder[],
  input: TrendInput,
  from: Date,
  to: Date,
): Collected {
  const isInMonth = (d: TransportOrder['entryDate'] | undefined) => input.isInRange(d, from, to);
  const revenue = buildTransportRevenue(orders, {
    isInMonth,
    customerLabel: input.customerLabel,
    truckLabel: input.truckLabel,
  });
  const byType = new Map<string, number>();
  const daily = new Array<number>(daysInMonth(from)).fill(0);
  const drivers = new Map<string, DriverAcc>();
  let labor = 0;

  const addDriver = (
    leg: { truckId: string; truckPlate?: string; driverId?: string; driverName?: string },
    pay: number,
    at: number,
  ) => {
    const id = leg.driverId?.trim();
    const name = leg.driverName?.trim();
    if (pay === 0 && !id && !name) return;
    const hired = isExternalTruck({ truckId: leg.truckId, truckPlate: leg.truckPlate ?? '' });
    const key = hired ? EXTERNAL_TRUCK_KEY : id ? `d:${id}` : name ? `n:${name}` : NO_DRIVER_KEY;
    let acc = drivers.get(key);
    if (!acc) {
      acc = { key, label: '', pay: 0, trips: 0, at: -Infinity };
      drivers.set(key, acc);
    }
    acc.pay += pay;
    acc.trips += 1;
    if (!hired && name && at >= acc.at) {
      acc.label = name;
      acc.at = at;
    }
  };

  for (const o of orders) {
    if (o.extra?.isDeleted || o.extra?.cancellation) continue;
    if (!isInMonth(o.entryDate)) continue;
    const amount = orderTotals(o).serviceSubtotal;
    if (input.allowedTypes.length > 0) {
      const t = orderJobType(o, input.registerTypeOf, input.allowedTypes);
      byType.set(t, (byType.get(t) ?? 0) + amount);
    }
    const entry = new Date(o.entryDate);
    daily[entry.getDate() - 1] += amount;
    const at = entry.getTime();
    if (o.isMultiTrip) {
      for (const leg of o.trips ?? []) {
        labor += leg.laborCost || 0;
        addDriver(leg, leg.laborCost || 0, at);
      }
    } else {
      labor += o.laborCost ?? 0;
      addDriver(o, o.laborCost ?? 0, at);
    }
  }

  const types: TypeSegment[] = input.allowedTypes.map((key) => ({
    key,
    amount: byType.get(key) ?? 0,
  }));
  if (input.allowedTypes.length > 0)
    types.push({ key: OTHER_TYPE_KEY, amount: byType.get(OTHER_TYPE_KEY) ?? 0 });

  const pricedOrders = revenue.orders - revenue.unpricedOrders;
  return {
    revenue,
    kpis: {
      total: revenue.total,
      orders: revenue.orders,
      pricedOrders,
      average: pricedOrders > 0 ? revenue.total / pricedOrders : null,
      labor,
    },
    types,
    drivers,
    daily,
  };
}

function mergeRows(perMonth: readonly RevenueRow[][]): TrendRow[] {
  const keys = new Map<string, TrendRow>();
  const last = perMonth.length - 1;
  perMonth.forEach((rows, i) => {
    for (const r of rows) {
      let row = keys.get(r.key);
      if (!row) {
        row = { key: r.key, label: r.label, values: perMonth.map(() => null), share: 0, count: 0 };
        keys.set(r.key, row);
      }
      row.values[i] = r.revenue;

      if (r.label !== null) row.label = r.label;
      if (r.plates !== undefined && i === last) row.plates = r.plates;
      if (i === last) {
        row.share = r.share;
        row.count = r.orders;
      }
    }
  });
  return sortRows([...keys.values()]);
}

function sortRows(rows: TrendRow[]): TrendRow[] {
  const collator = new Intl.Collator('vi');
  const v = (r: TrendRow, i: number) => r.values[i] ?? 0;
  const last = (r: TrendRow) => r.values.length - 1;
  return rows.sort(
    (a, b) =>
      v(b, last(b)) - v(a, last(a)) ||
      v(b, last(b) - 1) - v(a, last(a) - 1) ||
      collator.compare(a.label ?? '', b.label ?? '') ||
      collator.compare(a.key, b.key),
  );
}

function driverRows(months: readonly Collected[]): TrendRow[] {
  const keys = new Map<string, TrendRow>();
  const last = months.length - 1;
  months.forEach((m, i) => {
    for (const d of m.drivers.values()) {
      let row = keys.get(d.key);
      if (!row) {
        row = { key: d.key, label: null, values: months.map(() => null), share: 0, count: 0 };
        keys.set(d.key, row);
      }
      row.values[i] = d.pay;
      if (d.label) row.label = d.label;
      if (i === last) row.count = d.trips;
    }
  });
  const labor = months[last].kpis.labor;
  for (const row of keys.values()) row.share = labor > 0 ? (row.values[last] ?? 0) / labor : 0;
  return sortRows([...keys.values()]);
}

export function buildTransportTrends(
  orders: readonly TransportOrder[],
  input: TrendInput,
): TransportTrends {
  const sel = input.selectedStart;
  const starts = Array.from({ length: MONTHS }, (_, i) =>
    day(sel.getFullYear(), sel.getMonth() - (MONTHS - 1 - i), 1),
  );
  const t = input.today;
  const isCurrentMonth = (s: Date) =>
    s.getFullYear() === t.getFullYear() && s.getMonth() === t.getMonth();

  const collected = starts.map((s) =>
    collect(orders, input, s, day(s.getFullYear(), s.getMonth(), daysInMonth(s))),
  );
  const months: MonthTrend[] = starts.map((s, i) => {
    const c = collected[i];
    const current = isCurrentMonth(s);
    const through = current ? t.getDate() : daysInMonth(s);
    let run = 0;
    const cumulative = c.daily.slice(0, through).map((v) => (run += v));
    const label = `T${s.getMonth() + 1}`;
    return {
      value: monthValue(s),
      start: s,
      label,
      axisLabel: current ? `${label} · đến ${t.getDate()}/${t.getMonth() + 1}` : label,
      isCurrent: current,
      revenue: c.revenue,
      kpis: c.kpis,
      types: c.types,
      cumulative,
      drivers: c.drivers,
    };
  });

  const selected = months[MONTHS - 1];
  const prevStart = starts[MONTHS - 2];
  const prevLen = daysInMonth(prevStart);
  let base = months[MONTHS - 2].kpis;
  let baseLabel = `so với ${months[MONTHS - 2].label}`;
  if (selected.isCurrent) {
    const n = Math.min(t.getDate(), prevLen);
    base = collect(
      orders,
      input,
      prevStart,
      day(prevStart.getFullYear(), prevStart.getMonth(), n),
    ).kpis;
    baseLabel = `so với 1–${n}/${prevStart.getMonth() + 1}`;
  }
  const k = selected.kpis;

  const rowsOf = (pick: (r: TransportRevenue) => RevenueRow[]) =>
    mergeRows(months.map((m) => pick(m.revenue)));
  const customers = rowsOf((r) => r.byCustomer);
  const prevKeys = new Set(months[MONTHS - 2].revenue.byCustomer.map((r) => r.key));
  const nowKeys = new Set(selected.revenue.byCustomer.map((r) => r.key));
  let lostCustomers = 0;
  for (const key of prevKeys) if (key !== NO_CUSTOMER_KEY && !nowKeys.has(key)) lostCustomers += 1;

  return {
    months,
    selected,
    compare: {
      baseLabel,
      total: changeOf(k.total, base.total),
      orders: changeOf(k.orders, base.orders),
      average: changeOf(k.average, base.average),
    },
    customers,
    trucks: rowsOf((r) => r.byTruck),
    drivers: driverRows(collected),
    lostCustomers,
    hasMultiTrip: months.some((m) => m.revenue.hasMultiTrip),
  };
}
