import * as XLSX from 'xlsx';
import type { TruckAssetExtra, TruckAssetRow } from '@/types';
import { cellNumber, cellText, fold, opensWith, plateKey } from './fuelReportImport';

export type NormColumn = 'plate' | 'norm';
const OFFICE_LABELS: Record<NormColumn, string> = { plate: 'Số xe', norm: 'Định mức' };

export function normSheetName(wb: XLSX.WorkBook): string | undefined {
  return wb.SheetNames.find((name, i) => {
    if (wb.Workbook?.Sheets?.[i]?.Hidden) return false;
    return /^dm\b.*\bth\b/.test(fold(name));
  });
}

export type NormRow = {
  sheetRow: number;
  plate: string;

  norm?: number;
};

export type NormReadResult = { ok: true; rows: NormRow[] } | { ok: false; reason: 'noHeader' };

export function readNormSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  extraLabels: Partial<Record<NormColumn, string>> = {},
): NormReadResult {
  const ws = wb.Sheets[sheetName];
  if (!ws?.['!ref']) return { ok: false, reason: 'noHeader' };
  const first = XLSX.utils.decode_range(ws['!ref']).s.r;
  const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
  const labelsOf = (c: NormColumn) =>
    [OFFICE_LABELS[c], extraLabels[c]].filter(Boolean) as string[];
  let at = -1;
  const cols: Partial<Record<NormColumn, number>> = {};
  for (let r = 0; r < Math.min(grid.length, 30) && at < 0; r++) {
    const found: Partial<Record<NormColumn, number>> = {};
    for (const c of ['plate', 'norm'] as const) {
      const idx = (grid[r] ?? []).findIndex((cell) => labelsOf(c).some((l) => opensWith(cell, l)));
      if (idx >= 0) found[c] = idx;
    }
    if (found.plate !== undefined && found.norm !== undefined) {
      at = r;
      Object.assign(cols, found);
    }
  }
  if (at < 0) return { ok: false, reason: 'noHeader' };
  const rows: NormRow[] = [];
  for (let r = at + 1; r < grid.length; r++) {
    const line = grid[r] ?? [];

    const plate = cellText(line[cols.plate!]);
    if (!plate) continue;
    const norm = cellNumber(line[cols.norm!]);
    rows.push({
      sheetRow: first + r + 1,
      plate,
      ...(norm !== undefined && norm > 0 && { norm: Number(norm.toFixed(3)) }),
    });
  }
  return { ok: true, rows };
}

export type NormTruck = {
  id: string;
  plate: string;

  current: number | undefined;
};

export type NormRefusedWhy = 'noTruck' | 'manyTrucks' | 'noNorm' | 'twice';
export type NormVerdict =
  | { kind: 'change'; from: number | undefined; to: number }
  | { kind: 'same' }
  | { kind: 'refused'; why: NormRefusedWhy };

export type NormLine = { row: NormRow; verdict: NormVerdict; truckId?: string };
export type NormPlan = {
  lines: NormLine[];
  counts: { change: number; same: number; refused: number };
};

export function classifyNorms(rows: readonly NormRow[], trucks: readonly NormTruck[]): NormPlan {
  const seen = new Set<string>();
  const lines: NormLine[] = rows.map((row) => {
    const refused = (why: NormRefusedWhy): NormLine => ({ row, verdict: { kind: 'refused', why } });
    const key = plateKey(row.plate);
    const hits = trucks.filter((t) => plateKey(t.plate) === key);
    if (hits.length === 0) return refused('noTruck');
    if (hits.length > 1) return refused('manyTrucks');
    if (row.norm === undefined) return refused('noNorm');
    if (seen.has(key)) return refused('twice');
    seen.add(key);
    const truck = hits[0]!;
    if (truck.current !== undefined && Math.abs(truck.current - row.norm) < 1e-9) {
      return { row, truckId: truck.id, verdict: { kind: 'same' } };
    }
    return {
      row,
      truckId: truck.id,
      verdict: { kind: 'change', from: truck.current, to: row.norm },
    };
  });
  const counts = { change: 0, same: 0, refused: 0 };
  for (const l of lines) counts[l.verdict.kind] += 1;
  return { lines, counts };
}

export function buildNormWrite(
  truck: Pick<TruckAssetRow, 'extra'>,
  norm: number,
): { extra: TruckAssetExtra } {
  return { extra: { ...truck.extra, litersPer100km: norm } };
}
