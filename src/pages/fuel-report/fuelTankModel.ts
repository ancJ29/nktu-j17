import { inRange, type CashBookRange } from '@/pages/cash-book/cashBookRange';
import type { FuelFill, FuelTankMove, FuelTankMoveKind } from '@/types/fuel-report';
import {
  fillLitres,
  fillSource,
  fillTankId,
  isLiveFill,
  LITRE_PLACES,
  num,
} from './fuelReportModel';

export type TankInfo = {
  id: string;
  name: string;
  openingLevel?: number;
  openingDate?: string;
};

const finite = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;
const text = (v: unknown): string => (typeof v === 'string' ? v : '');

export const isLiveMove = (m: FuelTankMove): boolean => !m.extra?.isDeleted;
export const moveTankId = (m: FuelTankMove): string => text(m.extra?.tankId);
export const moveLitres = (m: FuelTankMove): number => finite(m.extra?.litres) ?? 0;
export const moveKind = (m: FuelTankMove): FuelTankMoveKind =>
  m.extra?.kind === 'adjustment' ? 'adjustment' : 'delivery';
export const moveNote = (m: FuelTankMove): string => text(m.extra?.note);

export type TankPeriod =
  | { state: 'noOpening' | 'notOpen' }
  | {
      state: 'open';
      carriedIn: number;
      deliveries: number;
      out: number;
      adjustments: number;
      closing: number;
    };

const r3 = (n: number) => Number(n.toFixed(LITRE_PLACES));

export const tankSpan = ({ from, to }: CashBookRange): CashBookRange => ({
  from: `${from.slice(0, 7)}-01`,
  to,
});

export function tankPeriod(
  tank: TankInfo,
  { from, to }: CashBookRange,
  fills: readonly FuelFill[],
  moves: readonly FuelTankMove[],
): TankPeriod {
  const opening = finite(tank.openingLevel);
  const openedOn = tank.openingDate;
  if (opening === undefined || !openedOn) return { state: 'noOpening' };
  if (openedOn > to) return { state: 'notOpen' };
  let carriedIn = opening;
  let deliveries = 0;
  let out = 0;
  let adjustments = 0;
  for (const f of fills) {
    if (!isLiveFill(f) || fillSource(f) !== 'tank' || fillTankId(f) !== tank.id) continue;
    const day = text(f.recordDate);
    if (day < openedOn || day > to) continue;
    if (day < from) carriedIn -= fillLitres(f);
    else out += fillLitres(f);
  }
  for (const m of moves) {
    if (!isLiveMove(m) || moveTankId(m) !== tank.id) continue;
    const day = text(m.recordDate);
    if (day < openedOn || day > to) continue;
    const litres = moveLitres(m);
    if (day < from) carriedIn += litres;
    else if (moveKind(m) === 'delivery') deliveries += litres;
    else adjustments += litres;
  }
  return {
    state: 'open',
    carriedIn: r3(carriedIn),
    deliveries: r3(deliveries),
    out: r3(out),
    adjustments: r3(adjustments),
    closing: r3(carriedIn + deliveries + adjustments - out),
  };
}

export function outsideLitres(fills: readonly FuelFill[], range: CashBookRange): number {
  let total = 0;
  for (const f of fills) {
    if (!isLiveFill(f) || fillSource(f) !== 'outside') continue;
    if (inRange(text(f.recordDate), range)) total += fillLitres(f);
  }
  return r3(total);
}

export type MoveDraft = {
  tankId: string;
  recordDate: string;
  litres: number | string | undefined;
  note: string;
};
export type MoveIssue = 'tankMissing' | 'dateMissing' | 'litresNeeded' | 'noteNeeded';

export function validateMove(
  kind: FuelTankMoveKind,
  d: MoveDraft,
):
  | { ok: true; value: { recordDate: string; extra: FuelTankMove['extra'] } }
  | { ok: false; issue: MoveIssue } {
  if (!d.tankId) return { ok: false, issue: 'tankMissing' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.recordDate)) return { ok: false, issue: 'dateMissing' };
  const litres = num(d.litres);
  if (litres === undefined || litres === 0 || (kind === 'delivery' && litres < 0)) {
    return { ok: false, issue: 'litresNeeded' };
  }
  const note = d.note.trim();
  if (kind === 'adjustment' && !note) return { ok: false, issue: 'noteNeeded' };
  return {
    ok: true,
    value: {
      recordDate: d.recordDate,
      extra: { tankId: d.tankId, kind, litres, ...(note && { note }), createdBy: '' },
    },
  };
}

export const draftOfMove = (m: FuelTankMove): MoveDraft => ({
  tankId: moveTankId(m),
  recordDate: text(m.recordDate),
  litres: moveLitres(m),
  note: moveNote(m),
});

export function buildMoveEdit(
  existing: FuelTankMove,
  value: { recordDate: string; extra: FuelTankMove['extra'] },
  actor: string,
): { recordDate: string; extra: FuelTankMove['extra'] } {
  const kept: Partial<FuelTankMove['extra']> = { ...existing.extra };
  delete kept.note;
  return {
    recordDate: value.recordDate,
    extra: {
      ...kept,
      ...value.extra,
      kind: moveKind(existing),
      createdBy: existing.extra?.createdBy ?? actor,
      updatedBy: actor,
    },
  };
}

export type TankDraft = {
  name: string;
  openingLevel: number | string | undefined;
  openingDate: string;
};
export type TankIssue = 'nameMissing' | 'nameTaken' | 'openingNeeded' | 'dateMissing';

export function validateTank(
  d: TankDraft,
  existingNames: readonly string[],
):
  | { ok: true; value: { name: string; openingLevel: number; openingDate: string } }
  | { ok: false; issue: TankIssue } {
  const name = d.name.trim();
  if (!name) return { ok: false, issue: 'nameMissing' };
  if (existingNames.some((n) => n.toLowerCase() === name.toLowerCase())) {
    return { ok: false, issue: 'nameTaken' };
  }
  const openingLevel = num(d.openingLevel);
  if (openingLevel === undefined) return { ok: false, issue: 'openingNeeded' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.openingDate)) return { ok: false, issue: 'dateMissing' };
  return { ok: true, value: { name, openingLevel, openingDate: d.openingDate } };
}

export const wholeLitres = (value: number): number => Math.round(value) || 0;
