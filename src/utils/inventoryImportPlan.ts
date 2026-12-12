import { isDefaultLocation } from '@/types/location';
import type { ProductInventoryExtra, ProductInventoryRow } from '@/types/product-inventory';
import { accrueInventoryDrift, markInventoryVerified, markStockEdited } from './inventoryDrift';
import { computeBeginOfPeriodChange } from './inventoryBeginOfPeriod';
import {
  reconcileInventoryRows,
  type InventoryReconcileItem,
  type ParsedInventoryFile,
  type SkippedRow,
  type SkipReason,
  type UnmatchedRow,
} from './inventoryExcel';
import {
  applyDelta,
  applySnapshot,
  readRowBreakdown,
  type PackagingAwareItem,
} from './inventoryMath';
import { getItemBaseUnit } from './unitConversion';

export type PlanItem = InventoryReconcileItem &
  PackagingAwareItem & {
    readonly id: string;
    readonly extra?: PackagingAwareItem['extra'] & InventoryReconcileItem['extra'];
  };

export type PlanRow = {
  readonly id: string;
  readonly version?: string;
  readonly itemCode: string;
  readonly locationCode: string;
  readonly onHand: number;
  readonly extra?: ProductInventoryExtra;
};

export type PlannedLog = {
  readonly action: 'productInventory.import' | 'productInventory.beginOfPeriod';
  readonly targetId: string;
  readonly memo: Record<string, unknown>;
};

export type PlannedWrite = {
  readonly kind: 'confirm' | 'write' | 'opening';
  readonly payload: {
    itemCode: string;
    locationCode: string;
    onHand: number;
    extra: ProductInventoryExtra;
  };

  readonly rowNumber: number;
  readonly logs: PlannedLog[];
};

export type PlanNoticeKind = 'skipped' | 'leftAlone' | 'replaces' | 'movedOpening';
export type PlanNotice = {
  readonly kind: PlanNoticeKind;
  readonly rowNumber: number;
  readonly label: string;

  readonly reason: SkipReason | 'moved' | 'replaces' | 'movedOpening';
  readonly today?: number;
  readonly exported?: number;
};

export type InventoryImportPlan = {
  readonly writes: PlannedWrite[];
  readonly counts: {
    readonly written: number;
    readonly confirmed: number;
    readonly leftAlone: number;
    readonly skipped: number;
    readonly unmatched: number;
  };
  readonly notices: PlanNotice[];
  readonly unmatched: UnmatchedRow[];

  readonly beginMonthIgnored?: string;

  readonly untouchedRows: number;

  readonly signature: string;
};

const EPS = 1e-9;
const same = (a: number, b: number) => Math.abs(a - b) < EPS;
const sameBucket = (a: string, b: string) =>
  isDefaultLocation(a) ? isDefaultLocation(b) : a === b;

export function planInventoryImport(args: {
  file: ParsedInventoryFile;
  items: ReadonlyArray<PlanItem>;
  rows: ReadonlyArray<PlanRow>;
  unitLabels?: ReadonlyMap<string, string>;
  locationsEnabled: boolean;
  periodKey: string;
  now: number;
  actorId: string | null;
}): InventoryImportPlan {
  const { file, items, rows, unitLabels, locationsEnabled, periodKey, now, actorId } = args;
  const rec = reconcileInventoryRows(file.rows, items, unitLabels, locationsEnabled);
  const beginUsable = !file.beginMonth || file.beginMonth === periodKey;

  const writes: PlannedWrite[] = [];
  const notices: PlanNotice[] = [];
  const skipped: SkippedRow[] = [...file.skipped, ...rec.skipped];
  let confirmed = 0;
  let leftAlone = 0;
  const byId = new Map(items.map((i) => [i.code, i]));
  const rowsByCode = new Map<string, PlanRow[]>();
  for (const r of rows) rowsByCode.set(r.itemCode, [...(rowsByCode.get(r.itemCode) ?? []), r]);

  for (const m of rec.matched) {
    const item = byId.get(m.itemCode)!;
    const label = m.row.sku || m.row.itemCode || `#${m.row.rowNumber}`;
    const skip = (reason: SkippedRow['reason']) =>
      skipped.push({ rowNumber: m.row.rowNumber, label, reason });
    const base = getItemBaseUnit(item);
    const own = rowsByCode.get(m.itemCode) ?? [];
    const target = own.find((r) => sameBucket(r.locationCode, m.locationCode));
    const others = own.some((r) => r !== target);
    const pairMode = m.locationFromFile;
    const today = pairMode ? (target?.onHand ?? 0) : own.reduce((n, r) => n + r.onHand, 0);
    const exported = m.row.onHandAtExport;

    if (m.onHand < 0) {
      if (!same(m.onHand, exported)) skip('negative');
      continue;
    }
    const snapshot = applySnapshot(item, { [m.unit]: m.onHand });
    if (!snapshot.ok) {
      skip('unknownUnit');
      continue;
    }
    const figure = snapshot.onHand;
    const stockChanged = !same(figure, exported);
    const moved = !same(today, exported);
    const locationCode = target?.locationCode ?? m.locationCode;
    const prevOnHand = target?.onHand ?? 0;

    const begin = beginUsable ? m.row.beginOfPeriod : undefined;
    const storedBegins = own
      .map((r) => r.extra?.beginOfPeriod?.[periodKey])
      .filter((v): v is number => typeof v === 'number');
    const storedBegin = pairMode
      ? target?.extra?.beginOfPeriod?.[periodKey]
      : storedBegins.length
        ? storedBegins.reduce((a, b) => a + b, 0)
        : undefined;
    const oldBegin = storedBegin ?? today;
    const beginChanged = begin !== undefined && !same(begin, oldBegin);

    if ((stockChanged || beginChanged) && others && !pairMode) {
      skip('severalRows');
      continue;
    }

    const stamped = (extra: ProductInventoryExtra): ProductInventoryExtra =>
      markStockEdited(extra, now);
    const mergedBegin = (extra: ProductInventoryExtra, value: number): ProductInventoryExtra => ({
      ...extra,
      beginOfPeriod: { ...(extra.beginOfPeriod ?? {}), [periodKey]: value },
    });
    const beginLog = (before: number, after: number): PlannedLog => ({
      action: 'productInventory.beginOfPeriod',
      targetId: item.id,
      memo: {
        locationCode,
        periodKey,
        prevBegin: oldBegin,
        nextBegin: begin,
        prevOnHand: before,
        nextOnHand: after,
        delta: after - before,
      },
    });

    if (stockChanged) {
      let extra: ProductInventoryExtra = stamped(
        markInventoryVerified(
          {
            ...target?.extra,
            unit: base,
            onHandByUnit: snapshot.onHandByUnit,
            lastUpdatedBy: actorId ?? undefined,
          },
          now,
        ),
      );
      const logs: PlannedLog[] = [
        {
          action: 'productInventory.import',
          targetId: item.id,
          memo: { locationCode, prevOnHand, nextOnHand: figure, delta: figure - prevOnHand },
        },
      ];
      if (beginChanged) {
        extra = mergedBegin(extra, begin);
        logs.push(beginLog(figure, figure));
      }
      writes.push({
        kind: 'write',
        payload: { itemCode: m.itemCode, locationCode, onHand: figure, extra },
        rowNumber: m.row.rowNumber,
        logs,
      });
      if (moved) {
        notices.push({
          kind: 'replaces',
          rowNumber: m.row.rowNumber,
          label,
          reason: 'replaces',
          today,
          exported,
        });
      }
      continue;
    }

    if (beginChanged) {
      const change = computeBeginOfPeriodChange({ mode: 'snapshot', value: begin, oldBegin });
      const breakdown = readRowBreakdown(target ?? { onHand: 0 }, base);
      let onHandByUnit = breakdown;
      let nextOnHand = prevOnHand;
      if (change.delta !== 0) {
        const applied = applyDelta(item, breakdown, { [base]: change.delta });
        if (!applied.ok) {
          skip('wouldGoNegative');
          continue;
        }
        onHandByUnit = applied.onHandByUnit;
        nextOnHand = applied.onHand;
      }
      let extra = stamped(
        mergedBegin(
          {
            ...target?.extra,
            unit: base,
            onHandByUnit,
            lastUpdatedBy: actorId ?? undefined,
          },
          begin,
        ),
      );
      if (target) {
        extra = accrueInventoryDrift(target as unknown as ProductInventoryRow, {
          onHand: nextOnHand,
          extra,
        }).extra as ProductInventoryExtra;
      }
      writes.push({
        kind: 'opening',
        payload: { itemCode: m.itemCode, locationCode, onHand: nextOnHand, extra },
        rowNumber: m.row.rowNumber,
        logs: [beginLog(prevOnHand, nextOnHand)],
      });
      if (moved) {
        notices.push({
          kind: 'movedOpening',
          rowNumber: m.row.rowNumber,
          label,
          reason: 'movedOpening',
          today,
          exported,
        });
      }
      continue;
    }

    if (moved) {
      leftAlone++;
      notices.push({
        kind: 'leftAlone',
        rowNumber: m.row.rowNumber,
        label,
        reason: 'moved',
        today,
        exported,
      });
      continue;
    }

    confirmed++;
    if (target) {
      writes.push({
        kind: 'confirm',
        payload: {
          itemCode: m.itemCode,
          locationCode,
          onHand: target.onHand,
          extra: stamped(
            markInventoryVerified({ ...target.extra, lastUpdatedBy: actorId ?? undefined }, now),
          ),
        },
        rowNumber: m.row.rowNumber,
        logs: [],
      });
    }
  }

  for (const s of skipped) {
    notices.push({ kind: 'skipped', rowNumber: s.rowNumber, label: s.label, reason: s.reason });
  }
  notices.sort((a, b) => a.rowNumber - b.rowNumber);

  const live = new Set(items.filter((i) => !i.extra?.isDeleted).map((i) => i.code));
  const inFile = new Set(rec.matched.map((m) => m.itemCode));
  const written = writes.filter((w) => w.kind !== 'confirm').length;
  const signature = JSON.stringify([
    writes.map((w) => [
      w.kind,
      w.payload.itemCode,
      w.payload.locationCode,
      w.payload.onHand,
      w.payload.extra.beginOfPeriod?.[periodKey] ?? null,
    ]),
    confirmed,
    leftAlone,
    skipped.length,
  ]);

  return {
    writes,
    counts: {
      written,
      confirmed,
      leftAlone,
      skipped: skipped.length,
      unmatched: rec.unmatched.length,
    },
    notices,
    unmatched: rec.unmatched,
    ...(file.beginMonth && !beginUsable && { beginMonthIgnored: file.beginMonth }),
    untouchedRows: rows.filter(
      (r) => !inFile.has(r.itemCode) && live.has(r.itemCode) && !r.extra?.isDeleted,
    ).length,
    signature,
  };
}
