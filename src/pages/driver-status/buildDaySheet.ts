import type { DriverSheetExtra, DriverSheetRow } from '@/types';

export type SheetLine = {
  id: string;
  stt: number;
  order: number;
  truck: string;
  driver: string;
  customer: string;
  shipmentType: DriverSheetExtra['shipmentType'];
  pickup: string;
  delivery: string;
  note: string;
  leave: boolean;
};

export type SuggestField = 'truck' | 'driver' | 'customer' | 'pickup' | 'delivery' | 'note';

const isLive = (r: DriverSheetRow) => !r.extra?.isDeleted;

const byPlace = (a: DriverSheetRow, b: DriverSheetRow) =>
  a.extra.order - b.extra.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function buildDaySheet(rows: readonly DriverSheetRow[], day: string): SheetLine[] {
  return rows
    .filter((r) => r.recordDate === day && isLive(r))
    .sort(byPlace)
    .map((r, i) => ({
      id: r.id,
      stt: i + 1,
      order: r.extra.order,
      truck: r.extra.truck ?? '',
      driver: r.extra.driver ?? '',
      customer: r.extra.customer ?? '',
      shipmentType: r.extra.shipmentType ?? '',
      pickup: r.extra.pickup ?? '',
      delivery: r.extra.delivery ?? '',
      note: r.extra.note ?? '',
      leave: !!r.extra.leave,
    }));
}

export type TruckDriver = { truck: string; driver: string };

export type TruckLike = {
  extra?: { plateNumber?: string; driverName?: string; isDeleted?: boolean };
};

const plateOf = (t: TruckLike) => (t.extra?.plateNumber ?? '').trim();

const registerPlates = (trucks: readonly TruckLike[]): string[] =>
  [
    ...new Set(
      trucks
        .filter((t) => !t.extra?.isDeleted)
        .map(plateOf)
        .filter(Boolean),
    ),
  ].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

export function fillFromTrucks(trucks: readonly TruckLike[]): TruckDriver[] {
  const driverOf = new Map<string, string>();
  for (const t of trucks) {
    const plate = plateOf(t);
    const driver = (t.extra?.driverName ?? '').trim();
    if (!t.extra?.isDeleted && plate && driver && !driverOf.has(plate)) driverOf.set(plate, driver);
  }
  return [...driverOf.keys()]
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .map((truck) => ({ truck, driver: driverOf.get(truck) ?? '' }));
}

export const isUntouched = (l: SheetLine): boolean =>
  !l.leave &&
  !l.shipmentType &&
  !l.customer.trim() &&
  !l.pickup.trim() &&
  !l.delivery.trim() &&
  !l.note.trim();

export const canCopyOnto = (lines: readonly SheetLine[]): boolean => lines.every(isUntouched);

export function copyFromDay(rows: readonly DriverSheetRow[], day: string): TruckDriver[] {
  return buildDaySheet(rows, day)
    .filter((l) => l.truck.trim() || l.driver.trim())
    .map((l) => ({ truck: l.truck, driver: l.driver }));
}

export function lastDayWithLines(rows: readonly DriverSheetRow[], day: string): string | null {
  let from = '';
  for (const r of rows) {
    if (
      isLive(r) &&
      r.recordDate < day &&
      r.recordDate > from &&
      ((r.extra.truck ?? '').trim() || (r.extra.driver ?? '').trim())
    ) {
      from = r.recordDate;
    }
  }
  return from || null;
}

export function truckOptions(
  trucks: readonly TruckLike[],
  rows: readonly DriverSheetRow[],
): string[] {
  const register = registerPlates(trucks);
  const held = new Set(register);
  return [...register, ...suggestionsFor(rows, 'truck').filter((v) => !held.has(v))];
}

export function driverOptions(
  driverNames: readonly string[],
  rows: readonly DriverSheetRow[],
): string[] {
  const register = [...new Set(driverNames.map((n) => n.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'vi'),
  );
  const held = new Set(register);
  return [...register, ...suggestionsFor(rows, 'driver').filter((v) => !held.has(v))];
}

export function orderAfter(lines: readonly SheetLine[], index: number | null): number {
  const last = lines.length > 0 ? lines[lines.length - 1].order : 0;
  if (index === null || index >= lines.length - 1) return last + 1;
  return (lines[index].order + lines[index + 1].order) / 2;
}

export function moveOrders(
  lines: readonly SheetLine[],
  index: number,
  dir: -1 | 1,
): Array<{ id: string; order: number }> {
  const other = index + dir;
  if (index < 0 || index >= lines.length || other < 0 || other >= lines.length) return [];
  const a = lines[index];
  const b = lines[other];
  if (a.order !== b.order) {
    return [
      { id: a.id, order: b.order },
      { id: b.id, order: a.order },
    ];
  }

  const beyond = lines[other + dir];
  const edge = beyond ? beyond.order : b.order + dir;
  return [{ id: a.id, order: (edge + b.order) / 2 }];
}

export function suggestionsFor(rows: readonly DriverSheetRow[], field: SuggestField): string[] {
  const count = new Map<string, number>();
  for (const r of rows) {
    if (!isLive(r)) continue;
    const v = (r.extra?.[field] ?? '').trim();
    if (v) count.set(v, (count.get(v) ?? 0) + 1);
  }
  return [...count.entries()]
    .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'vi'))
    .map(([v]) => v);
}

export function recentValues(rows: readonly DriverSheetRow[], field: SuggestField): string[] {
  const seen = new Set<string>();
  const live = rows
    .filter(isLive)
    .sort((a, b) =>
      a.recordDate === b.recordDate ? byPlace(a, b) : a.recordDate < b.recordDate ? 1 : -1,
    );
  for (const r of live) {
    const v = (r.extra?.[field] ?? '').trim();
    if (v) seen.add(v);
  }
  return [...seen];
}

export const monthKeyOf = (day: string): string => day.slice(0, 7);

export function monthsToRead(from: string, to: string): string[] {
  const keys: string[] = [];
  const before = monthKeyOf(shiftDay(`${monthKeyOf(from)}-01`, -1));
  let [y, m] = before.split('-').map(Number) as [number, number];
  for (let key = before; key <= monthKeyOf(to);) {
    keys.push(key);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    key = `${y}-${String(m).padStart(2, '0')}`;
  }
  return keys;
}

const WORKING_DAY_END_HOUR = 17;

export function defaultBoardDay(now: Date = new Date()): string {
  const vnNow = new Date(now.getTime() + 7 * 3600 * 1000);
  const hour = vnNow.getUTCHours();
  const base = hour >= WORKING_DAY_END_HOUR ? new Date(vnNow.getTime() + 24 * 3600 * 1000) : vnNow;
  return base.toISOString().slice(0, 10);
}

export function shiftDay(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
