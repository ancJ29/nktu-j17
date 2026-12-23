import * as XLSX from 'xlsx';
import type { FuelFill } from '@/types/fuel-report';
import {
  LITRE_PLACES,
  OUTSIDE_PLACE,
  fillLitres,
  fillOdometer,
  fillTruckId,
  isLiveFill,
  num,
  validateFillDraft,
  type FillDraft,
  type ValidFill,
} from './fuelReportModel';

export const fold = (s: unknown): string =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
const squash = (s: unknown) => fold(s).replace(/ /g, '');
export const plateKey = (s: unknown) => fold(s).replace(/[\s.-]/g, '');

export type ImportColumn =
  | 'date'
  | 'driver'
  | 'plate'
  | 'litres'
  | 'unitPrice'
  | 'amount'
  | 'kmBefore'
  | 'km'
  | 'place'
  | 'note';

const OFFICE_LABELS: Record<ImportColumn, string> = {
  date: 'Ngày',
  driver: 'Tài xế',
  plate: 'Số xe',
  litres: 'Số lít',
  unitPrice: 'Đơn giá',
  amount: 'Thành tiền',
  kmBefore: 'Số km cũ',
  km: 'Số km mới',
  place: 'Nơi đổ',
  note: 'Ghi chú',
};
const COLUMNS = Object.keys(OFFICE_LABELS) as ImportColumn[];

export function opensWith(cell: unknown, label: string): boolean {
  const c = fold(cell);
  const l = fold(label);
  if (!l || !c.startsWith(l)) return false;
  const next = c.charAt(l.length);
  return next === '' || !/[a-z0-9]/.test(next);
}

export function excelDayToIso(v: unknown): string | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) {
    const d = new Date(Math.round((Math.floor(v) - 25569) * 86_400_000));
    if (Number.isNaN(d.getTime())) return undefined;
    return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  if (typeof v !== 'string') return undefined;
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v.trim());
  if (!m) return undefined;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) {
    return undefined;
  }
  return iso(y, mo, d);
}
const iso = (y: number, m: number, d: number) =>
  `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export function fuelSheetNames(wb: XLSX.WorkBook): string[] {
  return wb.SheetNames.filter((name, i) => {
    const hidden = wb.Workbook?.Sheets?.[i]?.Hidden;
    return !hidden && fold(name).startsWith('do dau');
  }).reverse();
}

export type ImportRow = {
  sheetRow: number;
  recordDate?: string;
  driver: string;
  plate: string;
  litres?: number;
  unitPrice?: number;
  amount?: number;
  kmBefore?: number;
  km?: number;
  place: string;
  note: string;
};

export type ReadResult = { ok: true; rows: ImportRow[] } | { ok: false; reason: 'noHeader' };

export const cellNumber = (v: unknown): number | undefined => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  return typeof v === 'string' ? num(v.trim()) : undefined;
};
export const cellText = (v: unknown): string =>
  (typeof v === 'number' ? String(v) : String(v ?? '')).trim();

export function readFuelSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  extraLabels: Partial<Record<ImportColumn, string>> = {},
): ReadResult {
  const ws = wb.Sheets[sheetName];
  if (!ws?.['!ref']) return { ok: false, reason: 'noHeader' };
  const first = XLSX.utils.decode_range(ws['!ref']).s.r;
  const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
  const labelsOf = (c: ImportColumn) =>
    [OFFICE_LABELS[c], extraLabels[c]].filter(Boolean) as string[];
  let at = -1;
  let cols: Partial<Record<ImportColumn, number>> = {};
  for (let r = 0; r < Math.min(grid.length, 60) && at < 0; r++) {
    const found: Partial<Record<ImportColumn, number>> = {};
    for (const c of COLUMNS) {
      const idx = (grid[r] ?? []).findIndex((cell) => labelsOf(c).some((l) => opensWith(cell, l)));
      if (idx >= 0) found[c] = idx;
    }
    if (found.date !== undefined && found.plate !== undefined && found.litres !== undefined) {
      at = r;
      cols = found;
    }
  }
  if (at < 0) return { ok: false, reason: 'noHeader' };
  const rows: ImportRow[] = [];
  for (let r = at + 1; r < grid.length; r++) {
    const line = grid[r] ?? [];
    const at_ = (c: ImportColumn) => (cols[c] === undefined ? '' : line[cols[c]!]);
    const dateCell = at_('date');
    const plate = cellText(at_('plate'));
    const hasDate = !(dateCell === '' || dateCell === undefined);
    if (!hasDate && !plate) continue;
    const litres = cellNumber(at_('litres'));
    rows.push({
      sheetRow: first + r + 1,
      ...(excelDayToIso(dateCell) && { recordDate: excelDayToIso(dateCell)! }),
      driver: cellText(at_('driver')),
      plate,
      ...(litres !== undefined && { litres: Number(litres.toFixed(LITRE_PLACES)) }),
      ...(cellNumber(at_('unitPrice')) !== undefined && {
        unitPrice: cellNumber(at_('unitPrice'))!,
      }),
      ...(cellNumber(at_('amount')) !== undefined && { amount: cellNumber(at_('amount'))! }),
      ...(cellNumber(at_('kmBefore')) !== undefined && { kmBefore: cellNumber(at_('kmBefore'))! }),
      ...(cellNumber(at_('km')) !== undefined && { km: cellNumber(at_('km'))! }),
      place: cellText(at_('place')),
      note: cellText(at_('note')),
    });
  }
  return { ok: true, rows };
}

export type ImportTruck = { id: string; plate: string };
export type ImportTank = { id: string; name: string };

export type RefusedWhy = 'noDate' | 'noLitres' | 'noTruck' | 'manyTrucks' | 'noPlace' | 'noTank';
export type Verdict = { kind: 'new' } | { kind: 'have' } | { kind: 'refused'; why: RefusedWhy };

export type PreviewLine = {
  row: ImportRow;
  verdict: Verdict;

  draft?: FillDraft;
  valid?: ValidFill;
};

export type ImportPlan = {
  lines: PreviewLine[];
  counts: { new: number; have: number; refused: number };

  months: string[];
};

const storedKey = (date: string, truckId: string, litres: number, km: number | undefined) =>
  `${date}|${truckId}|${litres.toFixed(LITRE_PLACES)}|${km ?? ''}`;

export function classifyImport(
  rows: readonly ImportRow[],
  ctx: {
    trucks: readonly ImportTruck[];
    tanks: readonly ImportTank[];
    existing: readonly FuelFill[];

    outsideLabel: string;
  },
): ImportPlan {
  const held = new Map<string, number>();
  for (const f of ctx.existing) {
    if (!isLiveFill(f)) continue;
    const k = storedKey(String(f.recordDate), fillTruckId(f), fillLitres(f), fillOdometer(f));
    held.set(k, (held.get(k) ?? 0) + 1);
  }
  const outsideKeys = new Set([squash('cây ngoài'), squash(ctx.outsideLabel)]);
  const lines: PreviewLine[] = rows.map((row) => {
    const refused = (why: RefusedWhy): PreviewLine => ({ row, verdict: { kind: 'refused', why } });
    if (!row.recordDate) return refused('noDate');
    if (row.litres === undefined || row.litres <= 0) return refused('noLitres');
    const truckHits = row.plate
      ? ctx.trucks.filter((t) => plateKey(t.plate) === plateKey(row.plate))
      : [];
    if (truckHits.length === 0) return refused('noTruck');
    if (truckHits.length > 1) return refused('manyTrucks');
    if (!row.place) return refused('noPlace');
    const outside = outsideKeys.has(squash(row.place));
    const tankHits = outside ? [] : ctx.tanks.filter((t) => squash(t.name) === squash(row.place));
    if (!outside && tankHits.length !== 1) return refused('noTank');
    const truck = truckHits[0]!;
    const draft: FillDraft = {
      recordDate: row.recordDate,
      truckId: truck.id,
      truckPlate: truck.plate,
      driverName: row.driver,
      litres: row.litres,
      unitPrice: row.unitPrice,
      totalAmount: row.amount,
      place: outside ? OUTSIDE_PLACE : tankHits[0]!.id,
      tankName: outside ? '' : tankHits[0]!.name,
      odometerBefore: row.kmBefore,
      odometer: row.km,
      note: row.note,
    };
    const checked = validateFillDraft(draft);
    if (!checked.ok) return refused('noLitres');
    const key = storedKey(row.recordDate, truck.id, row.litres, row.km);
    const left = held.get(key) ?? 0;
    if (left > 0) {
      held.set(key, left - 1);
      return { row, verdict: { kind: 'have' }, draft, valid: checked.value };
    }
    return { row, verdict: { kind: 'new' }, draft, valid: checked.value };
  });
  const counts = { new: 0, have: 0, refused: 0 };
  for (const l of lines) counts[l.verdict.kind === 'refused' ? 'refused' : l.verdict.kind] += 1;
  const months = [
    ...new Set(
      lines.filter((l) => l.verdict.kind === 'new').map((l) => l.row.recordDate!.slice(0, 7)),
    ),
  ].sort();
  return { lines, counts, months };
}
