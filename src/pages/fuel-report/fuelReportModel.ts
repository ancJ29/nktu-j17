import type { FuelFill, FuelFillExtra, FuelFillSource, FuelStatusMark } from '@/types/fuel-report';

export const FUEL_OK_MAX = 1;
export const FUEL_WARN_MAX = 3;
export const LITRE_PLACES = 3;

export type FuelStatus = 'ok' | 'notYet' | 'warning';

export type FillFigures = {
  kmRun: number;

  consumption?: number;

  delta?: number;

  status?: FuelStatus;

  mark?: FuelStatusMark;
};

const finite = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;
const text = (v: unknown): string => (typeof v === 'string' ? v : '');

export const monthKeyOf = (recordDate: string): string => recordDate.slice(0, 7);

export const isLiveFill = (row: FuelFill): boolean => !row.extra?.isDeleted;

export const fillLitres = (row: FuelFill): number => finite(row.extra?.litres) ?? 0;
export const fillUnitPrice = (row: FuelFill) => finite(row.extra?.unitPrice);

export const fillStoredAmount = (row: FuelFill) => finite(row.extra?.totalAmount);
export const fillOdometerBefore = (row: FuelFill) => finite(row.extra?.odometerBefore);
export const fillOdometer = (row: FuelFill) => finite(row.extra?.odometer);
export const fillTruckId = (row: FuelFill): string => text(row.extra?.truckId);
export const fillPlate = (row: FuelFill): string => text(row.extra?.truckPlate);
export const fillDriver = (row: FuelFill): string => text(row.extra?.driverName);
export const fillNote = (row: FuelFill): string => text(row.extra?.note);
export const fillSource = (row: FuelFill): FuelFillSource =>
  row.extra?.source === 'tank' ? 'tank' : 'outside';
export const fillTankId = (row: FuelFill): string => text(row.extra?.tankId);
export const fillTankName = (row: FuelFill): string => text(row.extra?.tankName);

export const roundAmount = (amount: number): number => Math.round(amount);

export const isDerivedAmount = (
  amount: number,
  litres: number,
  unitPrice: number | undefined,
): boolean => unitPrice !== undefined && Math.abs(amount - litres * unitPrice) < 0.01;

export function fillAmount(row: FuelFill): number | undefined {
  const stored = fillStoredAmount(row);
  if (stored === undefined) return undefined;
  return isDerivedAmount(stored, fillLitres(row), fillUnitPrice(row))
    ? roundAmount(stored)
    : stored;
}

export function statusOf(delta: number): FuelStatus {
  if (delta <= FUEL_OK_MAX) return 'ok';
  if (delta <= FUEL_WARN_MAX) return 'notYet';
  return 'warning';
}

function storedStatusMark(row: FuelFill): FuelStatusMark | undefined {
  const mark = row.extra?.statusMark;
  if (mark?.from !== 'notYet' && mark?.from !== 'warning') return undefined;
  const to = mark.to ?? 'ok';
  if (to !== 'ok' && !(to === 'notYet' && mark.from === 'warning')) return undefined;
  return {
    from: mark.from,
    to,
    note: text(mark.note),
    by: text(mark.by),
    at: finite(mark.at) ?? 0,
  };
}

export function fillFigures(row: FuelFill, norm: number | undefined): FillFigures {
  const before = fillOdometerBefore(row);
  const after = fillOdometer(row);
  if (before === undefined || after === undefined) return { kmRun: 0 };
  const kmRun = after - before;
  if (kmRun <= 0) return { kmRun };
  const consumption = (fillLitres(row) * 100) / kmRun;
  if (norm === undefined) return { kmRun, consumption };
  const delta = consumption - norm;
  const computed = statusOf(delta);
  const mark = storedStatusMark(row);
  if (mark?.from === computed) return { kmRun, consumption, delta, status: mark.to, mark };
  return { kmRun, consumption, delta, status: computed };
}

export function buildStatusMark(
  existing: FuelFill,
  mark: FuelStatusMark | null,
  actor: string,
): { extra: FuelFillExtra } {
  const extra: FuelFillExtra = { ...existing.extra, updatedBy: actor };
  if (mark) extra.statusMark = mark;
  else delete extra.statusMark;
  return { extra };
}

export function sortFills(rows: readonly FuelFill[]): FuelFill[] {
  return [...rows].sort(
    (a, b) =>
      text(a.recordDate).localeCompare(text(b.recordDate)) ||
      (finite(a.createdAt) ?? 0) - (finite(b.createdAt) ?? 0) ||
      String(a.id).localeCompare(String(b.id)),
  );
}

export type FillTotals = { litres: number; amount: number; km: number; count: number };

export function fillTotals(rows: readonly FuelFill[]): FillTotals {
  let litres = 0;
  let amount = 0;
  let km = 0;
  let count = 0;
  for (const row of rows) {
    if (!isLiveFill(row)) continue;
    count += 1;
    litres += fillLitres(row);
    amount += fillAmount(row) ?? 0;
    const before = fillOdometerBefore(row);
    const after = fillOdometer(row);
    if (before !== undefined && after !== undefined) km += after - before;
  }
  return {
    litres: Number(litres.toFixed(LITRE_PLACES)),
    amount: Math.round(amount),
    km,
    count,
  };
}

export type FillDraft = {
  recordDate: string;
  truckId: string;
  truckPlate: string;
  driverName: string;
  litres: number | string | undefined;
  unitPrice: number | string | undefined;
  totalAmount: number | string | undefined;

  place: string;
  tankName: string;
  odometerBefore: number | string | undefined;
  odometer: number | string | undefined;
  note: string;
};

export const OUTSIDE_PLACE = 'outside';

export type FillIssue = 'dateMissing' | 'truckMissing' | 'litresNeeded' | 'placeMissing';
export type FillField = 'recordDate' | 'truckId' | 'litres' | 'place';
export const FILL_ISSUE_FIELD: Record<FillIssue, FillField> = {
  dateMissing: 'recordDate',
  truckMissing: 'truckId',
  litresNeeded: 'litres',
  placeMissing: 'place',
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const blank = (v: unknown) => v === undefined || v === null || v === '';
export const num = (v: number | string | undefined): number | undefined => {
  if (blank(v)) return undefined;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};

export type ValidFill = { recordDate: string; extra: Omit<FuelFillExtra, 'createdBy'> };

export function validateFillDraft(
  d: FillDraft,
): { ok: true; value: ValidFill } | { ok: false; issue: FillIssue; field: FillField } {
  const fail = (issue: FillIssue) => ({
    ok: false as const,
    issue,
    field: FILL_ISSUE_FIELD[issue],
  });
  if (!DATE_RE.test(d.recordDate)) return fail('dateMissing');
  if (!d.truckId) return fail('truckMissing');
  if (!d.place) return fail('placeMissing');
  const litres = num(d.litres);
  if (litres === undefined || litres <= 0) return fail('litresNeeded');
  const unitPrice = num(d.unitPrice);
  const typedAmount = num(d.totalAmount);

  const totalAmount = typedAmount ?? (unitPrice !== undefined ? litres * unitPrice : undefined);
  const before = num(d.odometerBefore);
  const after = num(d.odometer);
  const outside = d.place === OUTSIDE_PLACE;
  const driver = d.driverName.trim();
  const note = d.note.trim();
  return {
    ok: true,
    value: {
      recordDate: d.recordDate,
      extra: {
        truckId: d.truckId,
        ...(d.truckPlate && { truckPlate: d.truckPlate }),
        ...(driver && { driverName: driver }),
        litres,
        ...(unitPrice !== undefined && { unitPrice }),
        ...(totalAmount !== undefined && { totalAmount }),
        source: outside ? 'outside' : 'tank',
        ...(!outside && { tankId: d.place, tankName: d.tankName }),
        ...(before !== undefined && { odometerBefore: before }),
        ...(after !== undefined && { odometer: after }),
        ...(note && { note }),
      },
    },
  };
}

export function draftOfFill(row: FuelFill): FillDraft {
  const outside = fillSource(row) === 'outside';
  return {
    recordDate: text(row.recordDate),
    truckId: fillTruckId(row),
    truckPlate: fillPlate(row),
    driverName: fillDriver(row),
    litres: fillLitres(row) || undefined,
    unitPrice: fillUnitPrice(row),
    totalAmount: fillStoredAmount(row),
    place: outside ? OUTSIDE_PLACE : fillTankId(row),
    tankName: fillTankName(row),
    odometerBefore: fillOdometerBefore(row),
    odometer: fillOdometer(row),
    note: fillNote(row),
  };
}

export function buildFillWrite(
  valid: ValidFill,
  actor: string,
  existing?: FuelFill,
): { recordDate: string; extra: FuelFillExtra } {
  const base: Partial<FuelFillExtra> = existing ? { ...existing.extra } : {};
  for (const k of [
    'driverName',
    'unitPrice',
    'totalAmount',
    'tankId',
    'tankName',
    'odometerBefore',
    'odometer',
    'note',
    'truckPlate',
  ] as const) {
    delete base[k];
  }
  return {
    recordDate: valid.recordDate,
    extra: {
      ...base,
      ...valid.extra,
      createdBy: existing?.extra?.createdBy ?? actor,
      ...(existing && { updatedBy: actor }),
    },
  };
}

export function buildFillDelete(
  existing: FuelFill,
  actor: string,
  now: number,
): { extra: FuelFillExtra } {
  return { extra: { ...existing.extra, isDeleted: true, deletedBy: actor, deletedAt: now } };
}

export function normForType(
  norms: readonly {
    truckType?: unknown;
    litersPer100km?: unknown;
    extra?: { isDeleted?: unknown };
  }[],
  truckType: string | undefined,
): number | undefined {
  if (!truckType) return undefined;
  const row = norms.find((n) => n.truckType === truckType && !n.extra?.isDeleted);
  return finite(row?.litersPer100km);
}

export function resolveNorm(truckNorm: unknown, typeNorm: number | undefined): number | undefined {
  const own = finite(truckNorm);
  return own !== undefined && own > 0 ? own : typeNorm;
}

export function monthKeysBetween(from: string, to: string): string[] {
  const keys: string[] = [];
  const last = monthKeyOf(to);
  let [y, m] = monthKeyOf(from).split('-').map(Number) as [number, number];
  for (let key = monthKeyOf(from); key <= last;) {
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

export function historyRange(
  month: string,
  openingDates: readonly string[],
): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const prev = new Date(Date.UTC(y, m - 2, 1));
  const prevKey = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}`;
  const last = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
  const earliest = openingDates
    .map(monthKeyOf)
    .filter((k) => /^\d{4}-\d{2}$/.test(k))
    .sort()[0];
  const fromKey = earliest && earliest < prevKey ? earliest : prevKey;
  return { from: `${fromKey}-01`, to: `${prevKey}-${String(last).padStart(2, '0')}` };
}

export type EntryPosition = { recordDate: string; createdAt?: number; id?: string };

const positionOf = (row: FuelFill): EntryPosition => ({
  recordDate: text(row.recordDate),
  createdAt: finite(row.createdAt),
  id: String(row.id),
});

function comparePosition(a: EntryPosition, b: EntryPosition): number {
  if (a.recordDate !== b.recordDate) return a.recordDate < b.recordDate ? -1 : 1;
  const ca = a.createdAt ?? Number.POSITIVE_INFINITY;
  const cb = b.createdAt ?? Number.POSITIVE_INFINITY;
  if (ca !== cb) return ca < cb ? -1 : 1;
  return String(a.id ?? '').localeCompare(String(b.id ?? ''));
}

export function previousFill(
  rows: readonly FuelFill[],
  truckId: string,
  at: EntryPosition,
  exceptId?: string,
): FuelFill | undefined {
  let best: FuelFill | undefined;
  for (const row of rows) {
    if (!isLiveFill(row) || fillTruckId(row) !== truckId || row.id === exceptId) continue;
    if (comparePosition(positionOf(row), at) >= 0) continue;
    if (!best || comparePosition(positionOf(best), positionOf(row)) < 0) best = row;
  }
  return best;
}

export function prefillOdometerBefore(
  rows: readonly FuelFill[],
  truckId: string,
  recordDate: string,
  exceptId?: string,
): number | undefined {
  if (!truckId || !recordDate) return undefined;
  const prev = previousFill(rows, truckId, { recordDate }, exceptId);
  return prev ? fillOdometer(prev) : undefined;
}

const filledAt = (row: FuelFill, place: string): boolean =>
  place === OUTSIDE_PLACE
    ? fillSource(row) === 'outside'
    : fillSource(row) === 'tank' && fillTankId(row) === place;

export function startUnitPrice(
  rows: readonly FuelFill[],
  place: string,
  recordDate: string,
  logged: (recordDate: string) => { price: number; effectiveDate: string } | undefined,
  exceptId?: string,
): number | undefined {
  if (!place) return undefined;
  let best: FuelFill | undefined;
  for (const row of rows) {
    if (!isLiveFill(row) || row.id === exceptId || !filledAt(row, place)) continue;
    if (fillUnitPrice(row) === undefined) continue;
    if (comparePosition(positionOf(row), { recordDate }) >= 0) continue;
    if (!best || comparePosition(positionOf(best), positionOf(row)) < 0) best = row;
  }
  const entry = place === OUTSIDE_PLACE ? undefined : logged(recordDate);
  if (best && !(entry && entry.effectiveDate >= text(best.recordDate))) return fillUnitPrice(best);
  return entry?.price;
}

export type FillMark = 'kmBefore' | 'kmNotAbove' | 'amountOff' | 'priceOffLog';

export const AMOUNT_TOLERANCE = 0.01;

export function fillMarks(
  row: FuelFill,
  rows: readonly FuelFill[],
  priceOn?: (recordDate: string) => number | undefined,
): FillMark[] {
  const marks: FillMark[] = [];
  const before = fillOdometerBefore(row);
  const after = fillOdometer(row);
  if (before !== undefined) {
    const prev = previousFill(rows, fillTruckId(row), positionOf(row), row.id);
    const prevKm = prev ? fillOdometer(prev) : undefined;
    if (prevKm !== undefined && prevKm !== before) marks.push('kmBefore');
    if (after !== undefined && after <= before) marks.push('kmNotAbove');
  }
  const price = fillUnitPrice(row);
  const amount = fillStoredAmount(row);
  const litres = fillLitres(row);
  if (fillSource(row) === 'outside') {
    if (price !== undefined && amount !== undefined && litres > 0) {
      const expected = litres * price;
      if (Math.abs(amount - expected) > expected * AMOUNT_TOLERANCE) marks.push('amountOff');
    }
  } else if (price !== undefined && priceOn) {
    const logged = priceOn(text(row.recordDate));
    if (logged !== undefined && logged !== price) marks.push('priceOffLog');
  }
  return marks;
}

export function litresFromAmount(amount: number, unitPrice: number): number | undefined {
  if (!(amount > 0) || !(unitPrice > 0)) return undefined;
  return Number((amount / unitPrice).toFixed(LITRE_PLACES));
}

export type SummaryTruck = {
  id: string;
  plate: string;

  driver?: string;
  norm?: number;
};

export type TruckSummary = SummaryTruck & {
  figures: number;

  figure?: number;
  delta?: number;
  status?: FuelStatus;
};

export function truckSummaries(
  fills: readonly FuelFill[],
  trucks: readonly SummaryTruck[],
  normOfTruck: (truckId: string) => number | undefined,
): TruckSummary[] {
  const registered = new Map<string, SummaryTruck>(trucks.map((t) => [t.id, t]));
  const byTruck = new Map<string, SummaryTruck>();
  const sums = new Map<string, { total: number; count: number }>();
  for (const row of fills) {
    if (!isLiveFill(row)) continue;
    const id = fillTruckId(row);
    if (!byTruck.has(id)) {
      byTruck.set(id, registered.get(id) ?? { id, plate: fillPlate(row), norm: normOfTruck(id) });
    }
    const { consumption } = fillFigures(row, undefined);
    if (consumption === undefined) continue;
    const acc = sums.get(id) ?? { total: 0, count: 0 };
    acc.total += consumption;
    acc.count += 1;
    sums.set(id, acc);
  }
  return [...byTruck.values()]
    .map((t): TruckSummary => {
      const acc = sums.get(t.id);
      if (!acc) return { ...t, figures: 0 };
      const figure = acc.total / acc.count;
      if (t.norm === undefined) return { ...t, figures: acc.count, figure };
      const delta = figure - t.norm;
      return { ...t, figures: acc.count, figure, delta, status: statusOf(delta) };
    })
    .sort((a, b) => a.plate.localeCompare(b.plate));
}
