import {
  ActionIcon,
  Button,
  FileButton,
  Group,
  Radio,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  Textarea,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconCopy,
  IconDownload,
  IconDroplet,
  IconPencil,
  IconPlus,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmModal } from '@/components/ConfirmModal';
import { DatePickerField } from '@/components/DatePickerField';
import { DesktopOnlyGuard } from '@/components/DesktopOnlyGuard';
import { SortHeader } from '@/components/SortHeader';
import { EntityConflictError } from '@/stores/createEntityStore';
import { useEmployeeStore } from '@/stores/useEmployeeStore';
import { useFuelPriceStore } from '@/stores/useFuelPriceStore';
import { resolveCurrentFuelPrice } from '@/pages/cost-norms/fuelPrice';
import {
  cashBookPresetRange,
  inRange,
  monthKeysOfRange,
  type CashBookRange,
} from '@/pages/cash-book/cashBookRange';
import { useFuelNormStore } from '@/stores/useFuelNormStore';
import {
  fuelFillsBundle,
  fuelTankMovesBundle,
  useFuelTankStore,
} from '@/stores/useFuelReportStores';
import { useTruckAssetStore } from '@/stores/useTruckAssetStore';
import type {
  FuelFill,
  FuelStatusMark,
  FuelTank,
  FuelTankMove,
  FuelTankMoveKind,
} from '@/types/fuel-report';
import { logActivity, resolveActorId } from '@/utils/activityLogger';
import { deepDiff } from '@/utils/deepDiff';
import type { TruckAssetRow } from '@/types';
import { todayInVnDateString } from '@/utils/dateTimeField';
import { formatLitres, formatNumber } from '@/utils/number';
import { perms } from '@/utils/permission';
import * as XLSX from 'xlsx';
import { exportFuelReportToExcel, monthOfRange } from './fuelReportExcel';
import { FuelImportModal, type ImportProgress } from './FuelImportModal';
import { FuelStatusCell } from './FuelStatusCell';
import { FuelNormImportModal } from './FuelNormImportModal';
import {
  buildNormWrite,
  classifyNorms,
  normSheetName,
  readNormSheet,
  type NormPlan,
  type NormRow,
} from './fuelNormImport';
import {
  classifyImport,
  fuelSheetNames,
  readFuelSheet,
  type ImportColumn,
  type ImportPlan,
  type ImportRow,
} from './fuelReportImport';
import { FuelTankBlock } from './FuelTankBlock';
import { FuelTanksTab } from './FuelTanksTab';
import { MoveModal, TankModal } from './FuelTankModals';
import { FuelTrucksTab } from './FuelTrucksTab';
import { PinnedTable } from './PinnedTable';
import {
  buildMoveEdit,
  draftOfMove,
  isLiveMove,
  moveKind,
  outsideLitres,
  tankPeriod,
  tankSpan,
  type TankInfo,
} from './fuelTankModel';
import { FuelFillModal, type FillOption, type TruckOption } from './FuelFillModal';
import {
  OUTSIDE_PLACE,
  buildFillDelete,
  buildFillWrite,
  buildStatusMark,
  draftOfFill,
  fillAmount,
  fillDriver,
  fillFigures,
  fillLitres,
  fillNote,
  fillOdometer,
  fillOdometerBefore,
  fillPlate,
  fillSource,
  fillTankId,
  fillTankName,
  fillMarks,
  fillTotals,
  fillTruckId,
  historyRange,
  fillUnitPrice,
  isLiveFill,
  monthKeyOf,
  normForType,
  prefillOdometerBefore,
  resolveNorm,
  sortFills,
  startUnitPrice,
  truckSummaries,
  type FillDraft,
  type ValidFill,
} from './fuelReportModel';
import { SORTABLE_COLUMNS, sortShownFills } from './fuelFillSort';

const canCreate = perms.oilTank.canCreate();
const canEdit = perms.oilTank.canEdit();
const canDelete = perms.oilTank.canDelete();

const canExport = perms.oilTank.canView();

const canEditTrucks = perms.truck.canEdit();

const fixed = (n: number | undefined, places = 2) =>
  n === undefined ? '' : n.toLocaleString(undefined, { maximumFractionDigits: places });

const PRESETS = ['thisWeek', 'thisMonth', 'lastMonth'] as const;
const rangeId = ({ from, to }: CashBookRange) => `${from}..${to}`;
const dayText = (iso: string) => iso.split('-').reverse().join('/');
const localDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};

async function readMonths<T>(
  bundle: { loadPartition: (key: string) => Promise<T[]> },
  range: CashBookRange,
): Promise<T[]> {
  const months = await Promise.all(monthKeysOfRange(range).map((key) => bundle.loadPartition(key)));
  return months.flat();
}

const emptyDraft = (recordDate: string, place = ''): FillDraft => ({
  recordDate,
  truckId: '',
  truckPlate: '',
  driverName: '',
  litres: undefined,
  unitPrice: undefined,
  totalAmount: undefined,
  place,
  tankName: '',
  odometerBefore: undefined,
  odometer: undefined,
  note: '',
});

export function FuelReportPage() {
  return (
    <DesktopOnlyGuard>
      <FuelReport />
    </DesktopOnlyGuard>
  );
}

function FuelReport() {
  const { t } = useTranslation();
  const tr = useCallback(
    (key: string, options?: Record<string, unknown>) =>
      t(key as never, options as never) as unknown as string,
    [t],
  );
  const today = todayInVnDateString();
  const [range, setRange] = useState<CashBookRange>(() => cashBookPresetRange('thisMonth', today));

  const [pendingStart, setPendingStart] = useState<string | null>(null);
  const rangeRef = useRef(range);
  useEffect(() => {
    rangeRef.current = range;
  }, [range]);
  const holds = useCallback(
    (monthKey: string) => monthKeysOfRange(rangeRef.current).includes(monthKey),
    [],
  );
  const [rows, setRows] = useState<FuelFill[]>([]);
  const [history, setHistory] = useState<FuelFill[]>([]);
  const [moves, setMoves] = useState<FuelTankMove[]>([]);
  const [moveHistory, setMoveHistory] = useState<FuelTankMove[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const trucks = useTruckAssetStore((s) => s.items);
  const trucksInit = useTruckAssetStore((s) => s.initialized);
  const loadTrucks = useTruckAssetStore((s) => s.loadAll);
  const norms = useFuelNormStore((s) => s.items);
  const normsInit = useFuelNormStore((s) => s.initialized);
  const loadNorms = useFuelNormStore((s) => s.loadAll);
  const priceItems = useFuelPriceStore((s) => s.items);
  const pricesInit = useFuelPriceStore((s) => s.initialized);
  const loadPrices = useFuelPriceStore((s) => s.loadAll);
  const tankItems = useFuelTankStore((s) => s.items);
  const tanksInit = useFuelTankStore((s) => s.initialized);
  const loadTanks = useFuelTankStore((s) => s.loadAll);
  const createTank = useFuelTankStore((s) => s.createSafely);
  const updateTank = useFuelTankStore((s) => s.updateSafely);
  const employees = useEmployeeStore((s) => s.items);

  useEffect(() => {
    if (!trucksInit) void loadTrucks();
    if (!normsInit) void loadNorms();
    if (!tanksInit) void loadTanks();
    if (!pricesInit) void loadPrices();
  }, [trucksInit, loadTrucks, normsInit, loadNorms, tanksInit, loadTanks, pricesInit, loadPrices]);

  const reload = useCallback(async () => {
    const r = rangeRef.current;
    try {
      const data = await readMonths(fuelFillsBundle, r);
      if (rangeId(rangeRef.current) !== rangeId(r)) return;
      setRows(data);
      setFailed(false);
      setLoaded(true);
    } catch {
      if (rangeId(rangeRef.current) === rangeId(r)) setFailed(true);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [range, reload]);

  useEffect(() => {
    let cancelled = false;
    readMonths(fuelTankMovesBundle, range)
      .then((data) => {
        if (!cancelled) setMoves(data);
      })
      .catch(() => {
        if (!cancelled) setMoves([]);
      });
    return () => {
      cancelled = true;
    };
  }, [range]);

  const reloadMoves = useCallback(async () => {
    const r = rangeRef.current;
    try {
      const data = await readMonths(fuelTankMovesBundle, r);
      if (rangeId(rangeRef.current) === rangeId(r)) setMoves(data);
    } catch {
      // The rows on screen stay; the next write reads its month again.
    }
  }, []);

  const goRange = useCallback((next: CashBookRange) => {
    if (rangeId(next) === rangeId(rangeRef.current)) return;

    setRows([]);
    setMoves([]);
    setLoaded(false);
    setRange(next);
  }, []);

  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(job, job);
    queue.current = run.catch(() => undefined);
    return run;
  }, []);

  const onConflict = useCallback(
    async (err: unknown) => {
      if (err instanceof EntityConflictError) {
        notifications.show({
          color: 'yellow',
          title: tr('common.conflict.title'),
          message: tr('common.conflict.message'),
        });
        await Promise.all([reload(), reloadMoves()]);
      }
    },
    [reload, reloadMoves, tr],
  );

  const truckById = useMemo(() => new Map(trucks.map((x) => [x.id, x])), [trucks]);
  const truckOptions: TruckOption[] = useMemo(
    () =>
      trucks
        .filter((x) => !x.extra?.isDeleted && x.isActive !== false)
        .map((x) => ({
          value: x.id,
          label: x.extra?.plateNumber || x.name || x.code,
          ...(typeof x.extra?.driverName === 'string' &&
            x.extra.driverName && { driver: x.extra.driverName }),
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [trucks],
  );
  const tanks = useMemo(
    () => tankItems.filter((x) => !x.extra?.isDeleted && x.isActive !== false),
    [tankItems],
  );
  const tankOptions: FillOption[] = useMemo(
    () => tanks.map((x) => ({ value: x.id, label: x.code })),
    [tanks],
  );

  const openingKey = tanks
    .map((x) => (typeof x.extra?.openingDate === 'string' ? x.extra.openingDate : ''))
    .filter(Boolean)
    .sort()
    .join('|');

  const readHistory = useCallback(async () => {
    const keys = monthKeysOfRange(range);
    const before = historyRange(keys[0]!, openingKey ? openingKey.split('|') : []);
    const [from, to] = [localDay(before.from), localDay(before.to)];
    const [y, m] = keys[keys.length - 1]!.split('-').map(Number) as [number, number];
    const [fills, laterFills, tankMoves] = await Promise.all([
      fuelFillsBundle.queryRange(from, to),
      keys[keys.length - 1]! < monthKeyOf(today)
        ? fuelFillsBundle.queryRange(new Date(y, m, 1), localDay(today))
        : [],
      fuelTankMovesBundle.queryRange(from, to),
    ]);
    return { fills: [...fills, ...laterFills], tankMoves };
  }, [range, openingKey, today]);
  const reloadHistory = useCallback(async () => {
    try {
      const h = await readHistory();
      setHistory(h.fills);
      setMoveHistory(h.tankMoves);
    } catch {
      setHistory([]);
      setMoveHistory([]);
    }
  }, [readHistory]);
  useEffect(() => {
    let cancelled = false;
    readHistory()
      .then((h) => {
        if (cancelled) return;
        setHistory(h.fills);
        setMoveHistory(h.tankMoves);
      })
      .catch(() => {
        if (cancelled) return;
        setHistory([]);
        setMoveHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [readHistory]);
  const [modal, setModal] = useState<{ draft: FillDraft; existing?: FuelFill } | null>(null);
  const [toDelete, setToDelete] = useState<FuelFill | null>(null);
  const [deleting, setDeleting] = useState(false);

  const save = useCallback(
    (valid: ValidFill, again: boolean, existing?: FuelFill) =>
      enqueue(async () => {
        const write = buildFillWrite(valid, resolveActorId() ?? '', existing);
        const key = monthKeyOf(valid.recordDate);
        try {
          if (!existing) {
            if (!holds(key)) await fuelFillsBundle.loadPartition(key);
            const created = await fuelFillsBundle.createSafely({ item: write, partitionKey: key });
            if (holds(key)) setRows((prev) => [...prev, created]);
            else await reloadHistory();
          } else {
            const from = monthKeyOf(existing.recordDate);
            const updated = await fuelFillsBundle.updateSafely({
              id: existing.id,
              version: existing.version,
              patch: write,
              partitionKey: from,
              ...(key !== from && { newPartitionKey: key }),
            });
            if (key === from) {
              setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
            } else {
              setRows((prev) => prev.filter((r) => r.id !== updated.id));
              await Promise.all([reload(), reloadHistory()]);
            }
          }
          if (!inRange(valid.recordDate, rangeRef.current)) {
            notifications.show({
              message: tr('fuelReport.movedOut', { day: dayText(valid.recordDate) }),
            });
          }
          if (!again) setModal(null);
        } catch (err) {
          await onConflict(err);
          throw err;
        }
      }),
    [enqueue, reload, reloadHistory, holds, onConflict, tr],
  );

  const confirmDelete = useCallback(async () => {
    const row = toDelete;
    if (!row) return;
    setDeleting(true);
    try {
      await enqueue(async () => {
        try {
          const struck = await fuelFillsBundle.updateSafely({
            id: row.id,
            version: row.version,
            patch: buildFillDelete(row, resolveActorId() ?? '', Date.now()),
            partitionKey: monthKeyOf(row.recordDate),
          });
          setRows((prev) => prev.map((r) => (r.id === struck.id ? struck : r)));
          notifications.show({ message: tr('fuelReport.deleted') });
        } catch (err) {
          await onConflict(err);
          throw err;
        }
      });
      setToDelete(null);
    } catch {
      // Told by the conflict toast; the confirm stays for another try.
    } finally {
      setDeleting(false);
    }
  }, [toDelete, enqueue, onConflict, tr]);

  const [marking, setMarking] = useState<string | null>(null);
  const [unmarking, setUnmarking] = useState<string | null>(null);
  const [markNote, setMarkNote] = useState('');
  const [markPick, setMarkPick] = useState<FuelStatusMark['to']>();
  const [savingMark, setSavingMark] = useState(false);

  const writeMark = async (row: FuelFill, mark: FuelStatusMark | null) => {
    setSavingMark(true);
    try {
      await enqueue(async () => {
        const key = monthKeyOf(row.recordDate);
        await fuelFillsBundle.loadPartition(key);
        const updated = await fuelFillsBundle.updateSafely({
          id: row.id,
          version: row.version,
          patch: buildStatusMark(row, mark, resolveActorId() ?? ''),
          partitionKey: key,
        });
        setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      });
      setMarking(null);
      setUnmarking(null);
    } catch (err) {
      if (err instanceof EntityConflictError) await onConflict(err);
      else notifications.show({ color: 'red', message: tr('fuelReport.statusMark.failed') });
    } finally {
      setSavingMark(false);
    }
  };

  const loggedOn = useCallback(
    (day: string) => resolveCurrentFuelPrice(priceItems, day),
    [priceItems],
  );
  const priceOn = useCallback((day: string) => loggedOn(day)?.price, [loggedOn]);

  const [allRows, allMoves] = useMemo(() => {
    const onScreen = monthKeysOfRange(range);
    const other = (r: { recordDate: string }) => !onScreen.includes(monthKeyOf(r.recordDate));
    return [
      [...history.filter(other), ...rows],
      [...moveHistory.filter(other), ...moves],
    ];
  }, [range, history, rows, moveHistory, moves]);
  const span = useMemo(() => tankSpan(range), [range]);

  const spanNote =
    span.from === range.from
      ? undefined
      : tr('fuelReport.tankBlock.period', { from: dayText(span.from), to: dayText(span.to) });
  const tankRows = useMemo(
    () =>
      tanks.map((x) => {
        const info: TankInfo = {
          id: x.id,
          name: x.code,
          openingLevel:
            typeof x.extra?.openingLevel === 'number' ? x.extra.openingLevel : undefined,
          openingDate: typeof x.extra?.openingDate === 'string' ? x.extra.openingDate : undefined,
        };
        return { tank: info, period: tankPeriod(info, span, allRows, allMoves) };
      }),
    [tanks, span, allRows, allMoves],
  );
  const rangeMoves = useMemo(
    () =>
      moves
        .filter((m) => isLiveMove(m) && inRange(String(m.recordDate), range))
        .sort((a, b) => String(a.recordDate).localeCompare(String(b.recordDate))),
    [moves, range],
  );

  const normOfTruck = useCallback(
    (truckId: string): number | undefined => {
      const extra = truckById.get(truckId)?.extra;
      const type = extra?.truckType;
      return resolveNorm(
        extra?.litersPer100km,
        normForType(norms, typeof type === 'string' ? type : undefined),
      );
    },
    [truckById, norms],
  );
  const normOf = useCallback(
    (row: FuelFill): number | undefined => normOfTruck(fillTruckId(row)),
    [normOfTruck],
  );

  const [tab, setTab] = useState('sheet');
  const [fPlate, setFPlate] = useState<string | null>(null);
  const [fPlace, setFPlace] = useState<string | null>(null);
  const [fStatus, setFStatus] = useState<string | null>(null);

  const rangeRows = useMemo(() => {
    const names = new Map(tanks.map((x) => [x.id, x.code]));
    return sortFills(rows.filter((r) => isLiveFill(r) && inRange(r.recordDate, range))).map((r) => {
      const name = fillSource(r) === 'tank' ? names.get(fillTankId(r)) : undefined;
      return name && name !== fillTankName(r) ? { ...r, extra: { ...r.extra, tankName: name } } : r;
    });
  }, [rows, range, tanks]);
  const outside = useMemo(() => outsideLitres(rows, span), [rows, span]);
  const shown = useMemo(
    () =>
      rangeRows.filter((r) => {
        if (fPlate && fillPlate(r) !== fPlate) return false;
        if (fPlace) {
          const place = fillSource(r) === 'outside' ? OUTSIDE_PLACE : fillTankName(r);
          if (place !== fPlace) return false;
        }
        if (fStatus) {
          const status = fillFigures(r, normOf(r)).status;
          if ((status ?? 'blank') !== fStatus) return false;
        }
        return true;
      }),
    [rangeRows, fPlate, fPlace, fStatus, normOf],
  );
  const totals = useMemo(() => fillTotals(shown), [shown]);
  const [sort, setSort] = useState<string>();

  const ordered = useMemo(
    () => sortShownFills(shown, sort, (r) => fillFigures(r, normOf(r)).status),
    [shown, sort, normOf],
  );

  const summaries = useMemo(
    () =>
      truckSummaries(
        rangeRows,
        truckOptions.map((o) => ({
          id: o.value,
          plate: o.label,
          ...(o.driver && { driver: o.driver }),
          norm: normOfTruck(o.value),
        })),
        normOfTruck,
      ),
    [rangeRows, truckOptions, normOfTruck],
  );

  const plateOptions = useMemo(
    () => [...new Set(rangeRows.map(fillPlate).filter(Boolean))].sort(),
    [rangeRows],
  );
  const placeOptions = useMemo(
    () => [
      ...tanks.map((x) => ({ value: x.code, label: x.code })),
      { value: OUTSIDE_PLACE, label: tr('fuelReport.place.outside') },
    ],
    [tanks, tr],
  );
  const statusOptions = (['ok', 'notYet', 'warning', 'blank'] as const).map((s) => ({
    value: s,
    label: tr(`fuelReport.status.${s}`),
  }));

  const markRow = rows.find((r) => r.id === marking);
  const markFigures = markRow && fillFigures(markRow, normOf(markRow));
  const markFrom =
    markFigures?.status === 'notYet' || markFigures?.status === 'warning'
      ? markFigures.status
      : undefined;

  const markTo = markFrom === 'warning' ? markPick : 'ok';
  const unmarkRow = rows.find((r) => r.id === unmarking);
  const unmarkFrom = unmarkRow && fillFigures(unmarkRow, normOf(unmarkRow)).mark?.from;

  const actorName = useCallback(
    (actor: string | undefined) =>
      actor ? (employees.find((e) => e.id === actor)?.name ?? actor) : '',
    [employees],
  );
  const hover = (row: FuelFill) =>
    [
      tr('fuelReport.hover.createdBy', { name: actorName(row.extra?.createdBy) }),
      row.extra?.updatedBy
        ? tr('fuelReport.hover.updatedBy', { name: actorName(row.extra.updatedBy) })
        : '',
    ]
      .filter(Boolean)
      .join(' · ');

  const defaultDate = inRange(today, range) ? today : range.from;

  const presets = useMemo(
    () =>
      PRESETS.map((p) => {
        const r = cashBookPresetRange(p, today);
        return { value: [r.from, r.to] as [string, string], label: tr(`common.datePreset.${p}`) };
      }),
    [today, tr],
  );

  const updateTruck = useTruckAssetStore((s) => s.updateSafely);
  const [normImp, setNormImp] = useState<{ rows: NormRow[]; error: 'noHeader' | null } | null>(
    null,
  );
  const [normProgress, setNormProgress] = useState<ImportProgress | null>(null);
  const [normStopped, setNormStopped] = useState<ImportProgress | null>(null);
  const normTrucks = useMemo(
    () =>
      trucks
        .filter((x) => !x.extra?.isDeleted && x.isActive !== false)
        .map((x) => ({
          id: x.id,
          plate: x.extra?.plateNumber || x.name || x.code,
          current: normOfTruck(x.id),
        })),
    [trucks, normOfTruck],
  );
  const normPlan: NormPlan | null = useMemo(
    () => (normImp && !normImp.error ? classifyNorms(normImp.rows, normTrucks) : null),
    [normImp, normTrucks],
  );
  const onNormFile = async (file: File | null) => {
    if (!file) return;
    setNormStopped(null);
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const name = normSheetName(wb);
      if (!name) {
        notifications.show({ color: 'red', message: tr('fuelReport.normImport.noSheet') });
        return;
      }
      const read = readNormSheet(wb, name, {
        plate: tr('fuelReport.trucksTab.plate'),
        norm: tr('fuelReport.trucksTab.norm'),
      });
      setNormImp(read.ok ? { rows: read.rows, error: null } : { rows: [], error: read.reason });
    } catch {
      notifications.show({ color: 'red', message: tr('fuelReport.normImport.readFailed') });
    }
  };

  const confirmNorms = () => {
    const plan = normPlan;
    if (!plan) return;
    const todo = plan.lines.filter((l) => l.verdict.kind === 'change' && l.truckId);
    setNormStopped(null);
    setNormProgress({ done: 0, total: todo.length });
    void enqueue(async () => {
      let done = 0;
      try {
        for (const line of todo) {
          const fresh = useTruckAssetStore.getState().items.find((x) => x.id === line.truckId);
          if (!fresh || line.verdict.kind !== 'change') throw new Error('truck gone');
          const write = buildNormWrite(fresh, line.verdict.to);
          await updateTruck({ id: fresh.id, version: fresh.version, patch: write });
          logActivity(
            'truck.update',
            fresh.id,
            deepDiff(
              { extra: { litersPer100km: (fresh as TruckAssetRow).extra?.litersPer100km } },
              { extra: { litersPer100km: line.verdict.to } },
            ),
          );
          done += 1;
          setNormProgress({ done, total: todo.length });
        }
        notifications.show({
          color: 'green',
          message: tr('fuelReport.normImport.done', { count: done }),
        });
        setNormImp(null);
      } catch {
        setNormStopped({ done, total: todo.length });
      } finally {
        setNormProgress(null);
      }
    });
  };

  type ImportState = {
    wb: XLSX.WorkBook;
    sheets: string[];
    sheet: string;
    rows: ImportRow[];
    existing: FuelFill[];
    error: 'noHeader' | null;
    loading: boolean;
  };
  const [imp, setImp] = useState<ImportState | null>(null);
  const [impProgress, setImpProgress] = useState<ImportProgress | null>(null);
  const [impStopped, setImpStopped] = useState<ImportProgress | null>(null);

  const importLabels = useMemo(() => {
    const keys: ImportColumn[] = [
      'date',
      'driver',
      'plate',
      'litres',
      'unitPrice',
      'amount',
      'kmBefore',
      'km',
      'place',
      'note',
    ];
    return Object.fromEntries(keys.map((k) => [k, tr(`fuelReport.columns.${k}`)])) as Record<
      ImportColumn,
      string
    >;
  }, [tr]);
  const importTrucks = useMemo(
    () => truckOptions.map((o) => ({ id: o.value, plate: o.label })),
    [truckOptions],
  );
  const importTanks = useMemo(() => tanks.map((x) => ({ id: x.id, name: x.code })), [tanks]);
  const outsideLabel = tr('fuelReport.place.outside');

  const prepareImport = useCallback(
    async (wb: XLSX.WorkBook, sheets: string[], sheet: string) => {
      const read = readFuelSheet(wb, sheet, importLabels);
      if (!read.ok) {
        setImp({ wb, sheets, sheet, rows: [], existing: [], error: 'noHeader', loading: false });
        return;
      }
      setImp({ wb, sheets, sheet, rows: read.rows, existing: [], error: null, loading: true });
      const months = [
        ...new Set(read.rows.flatMap((r) => (r.recordDate ? [monthKeyOf(r.recordDate)] : []))),
      ];
      try {
        const existing = (
          await Promise.all(months.map((m) => fuelFillsBundle.loadPartition(m)))
        ).flat();
        setImp({ wb, sheets, sheet, rows: read.rows, existing, error: null, loading: false });
      } catch {
        setImp(null);
        notifications.show({ color: 'red', message: tr('fuelReport.loadFailed') });
      }
    },
    [importLabels, tr],
  );

  const onImportFile = async (file: File | null) => {
    if (!file) return;
    setImpStopped(null);
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheets = fuelSheetNames(wb);
      if (sheets.length === 0) {
        notifications.show({ color: 'red', message: tr('fuelReport.import.noSheet') });
        return;
      }
      await prepareImport(wb, sheets, sheets[0]!);
    } catch {
      notifications.show({ color: 'red', message: tr('fuelReport.import.readFailed') });
    }
  };

  const importPlan: ImportPlan | null = useMemo(
    () =>
      imp && !imp.error && !imp.loading
        ? classifyImport(imp.rows, {
            trucks: importTrucks,
            tanks: importTanks,
            existing: imp.existing,
            outsideLabel,
          })
        : null,
    [imp, importTrucks, importTanks, outsideLabel],
  );

  const confirmImport = () => {
    const state = imp;
    if (!state || !importPlan) return;
    setImpStopped(null);
    setImpProgress({ done: 0, total: importPlan.counts.new });
    void enqueue(async () => {
      const created: FuelFill[] = [];
      let total = importPlan.counts.new;
      try {
        const fresh = (
          await Promise.all(importPlan.months.map((m) => fuelFillsBundle.loadPartition(m)))
        ).flat();
        const plan = classifyImport(state.rows, {
          trucks: importTrucks,
          tanks: importTanks,
          existing: [
            ...state.existing.filter((f) => !importPlan.months.includes(monthKeyOf(f.recordDate))),
            ...fresh,
          ],
          outsideLabel,
        });
        const todo = plan.lines.filter((l) => l.verdict.kind === 'new' && l.valid);
        total = todo.length;
        setImpProgress({ done: 0, total });
        const actor = resolveActorId() ?? '';
        for (const line of todo) {
          const write = buildFillWrite(line.valid!, actor);
          created.push(
            await fuelFillsBundle.createSafely({
              item: write,
              partitionKey: monthKeyOf(write.recordDate),
            }),
          );
          setImpProgress({ done: created.length, total });
        }
        notifications.show({
          color: 'green',
          message: tr('fuelReport.import.done', { count: created.length }),
        });
        setImp(null);
      } catch {
        setImpStopped({ done: created.length, total });
      } finally {
        const here = created.filter((f) => holds(monthKeyOf(f.recordDate)));
        if (here.length > 0) setRows((prev) => [...prev, ...here]);
        if (created.some((f) => !holds(monthKeyOf(f.recordDate)))) {
          await reloadHistory();
        }
        setImpProgress(null);
      }
    });
  };

  const exportRows = () => {
    const month = monthOfRange(range);
    const [y, m] = (month ?? '').split('-') as [string, string];
    const columns = [
      'stt',
      'date',
      'driver',
      'plate',
      'litres',
      'unitPrice',
      'amount',
      'kmBefore',
      'km',
      'kmRun',
      'place',
      'consumption',
      'norm',
      'delta',
      'status',
      'note',
    ].map((c) => tr(`fuelReport.columns.${c}`));
    try {
      exportFuelReportToExcel({
        range,
        rows: shown,
        normOf,
        tankRows,
        outside,
        summaries,
        labels: {
          sheet: month
            ? tr('fuelReport.excel.sheet', { month: Number(m) })
            : tr('fuelReport.excel.rangeSheet'),
          summarySheet: tr('fuelReport.excel.summarySheet'),
          title: tr('fuelReport.title'),
          periodLine: month
            ? tr('fuelReport.excel.monthLine', { month: m, year: y })
            : tr('fuelReport.excel.rangeLine', {
                from: dayText(range.from),
                to: dayText(range.to),
              }),
          total: tr('fuelReport.total'),
          outsideFill: tr('fuelReport.tankBlock.outside'),
          outsidePlace: tr('fuelReport.place.outside'),
          notOpen: tr('fuelReport.tankState.notOpen'),
          noOpening: tr('fuelReport.tankState.noOpening'),
          columns,
          tankBlock: {
            tank: tr('fuelReport.tankBlock.tank'),
            carriedIn: tr('fuelReport.tankBlock.carriedIn'),
            deliveries: tr('fuelReport.tankBlock.deliveries'),
            out: tr('fuelReport.tankBlock.out'),
            adjustments: tr('fuelReport.tankBlock.adjustments'),
            closing: tr('fuelReport.tankBlock.closing'),
            sum: tr('fuelReport.tankBlock.sum'),
          },
          summaryTitle: tr('fuelReport.excel.summaryTitle'),
          summaryColumns: ['stt', 'driver', 'plate', 'norm', 'average', 'delta', 'status'].map(
            (c) => tr(`fuelReport.trucksTab.${c}`),
          ),
          status: {
            ok: tr('fuelReport.status.ok'),
            notYet: tr('fuelReport.status.notYet'),
            warning: tr('fuelReport.status.warning'),
          },
        },
      });
    } catch {
      notifications.show({ color: 'red', message: tr('fuelReport.exportFailed') });
    }
  };

  const openNew = () => {
    const last = rangeRows[rangeRows.length - 1];
    setModal({
      draft: emptyDraft(
        defaultDate,
        last ? (fillSource(last) === 'outside' ? OUTSIDE_PLACE : (last.extra?.tankId ?? '')) : '',
      ),
    });
  };

  const [tankModal, setTankModal] = useState<{ existing?: FuelTank } | null>(null);
  const [moveModal, setMoveModal] = useState<{
    kind: FuelTankMoveKind;
    existing?: FuelTankMove;
  } | null>(null);

  const saveTank = async (v: { name: string; openingLevel: number; openingDate: string }) => {
    const existing = tankModal?.existing;
    const opening = { openingLevel: v.openingLevel, openingDate: v.openingDate };
    const actor = resolveActorId() ?? '';
    try {
      if (!existing) {
        await createTank({
          patch: { code: v.name, isActive: true, extra: { ...opening, createdBy: actor } },
        });
      } else {
        await updateTank({
          id: existing.id,
          version: existing.version,
          patch: { code: v.name, extra: { ...existing.extra, ...opening, updatedBy: actor } },
        });

        if (v.name !== existing.code) setFPlace(null);
      }
      setTankModal(null);
    } catch (err) {
      if (err instanceof EntityConflictError) await onConflict(err);
      else notifications.show({ color: 'red', message: tr('fuelReport.tank.saveFailed') });
      throw err;
    }
  };

  const saveMove = (
    kind: FuelTankMoveKind,
    v: { recordDate: string; extra: { tankId: string; litres: number; note?: string } },
    existing?: FuelTankMove,
  ) =>
    enqueue(async () => {
      const key = monthKeyOf(v.recordDate);
      const actor = resolveActorId() ?? '';
      try {
        if (!existing) {
          if (!holds(key)) await fuelTankMovesBundle.loadPartition(key);
          const created = await fuelTankMovesBundle.createSafely({
            item: { recordDate: v.recordDate, extra: { ...v.extra, kind, createdBy: actor } },
            partitionKey: key,
          });
          if (holds(key)) setMoves((prev) => [...prev, created]);
          else await reloadHistory();
        } else {
          const from = monthKeyOf(existing.recordDate);

          await Promise.all(
            [...new Set([from, key])].map((m) => fuelTankMovesBundle.loadPartition(m)),
          );
          const updated = await fuelTankMovesBundle.updateSafely({
            id: existing.id,
            version: existing.version,
            patch: buildMoveEdit(
              existing,
              { ...v, extra: { ...v.extra, kind, createdBy: '' } },
              actor,
            ),
            partitionKey: from,
            ...(key !== from && { newPartitionKey: key }),
          });
          if (key === from) {
            setMoves((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          } else {
            setMoves((prev) => prev.filter((r) => r.id !== updated.id));
            await Promise.all([reloadMoves(), reloadHistory()]);
          }
          if (!inRange(v.recordDate, rangeRef.current)) {
            notifications.show({
              message: tr('fuelReport.movesTable.movedOut', { day: dayText(v.recordDate) }),
            });
          }
        }
        setMoveModal(null);
      } catch (err) {
        await onConflict(err);
        throw err;
      }
    });

  const deleteMove = (move: FuelTankMove) =>
    enqueue(async () => {
      try {
        const struck = await fuelTankMovesBundle.updateSafely({
          id: move.id,
          version: move.version,
          patch: {
            extra: {
              ...move.extra,
              isDeleted: true,
              deletedBy: resolveActorId() ?? '',
              deletedAt: Date.now(),
            },
          },
          partitionKey: monthKeyOf(move.recordDate),
        });
        setMoves((prev) => prev.map((r) => (r.id === struck.id ? struck : r)));
        notifications.show({ message: tr('fuelReport.deleted') });
      } catch (err) {
        await onConflict(err);
      }
    });

  const headers = [
    'stt',
    'date',
    'driver',
    'plate',
    'litres',
    'unitPrice',
    'amount',
    'kmBefore',
    'km',
    'kmRun',
    'place',
    'consumption',
    'norm',
    'delta',
    'status',
    'note',
  ] as const;

  return (
    <Stack gap="md" p="md">
      <Group gap="sm" wrap="nowrap">
        <ThemeIcon size={38} radius="md" variant="light" color="primary">
          <IconDroplet size={20} stroke={1.75} />
        </ThemeIcon>
        <Title order={2}>{tr('fuelReport.title')}</Title>
      </Group>
      <Group gap="xs" align="flex-end">
        <DatePickerField
          type="range"
          label={tr('fuelReport.range')}
          valueFormat="DD/MM/YYYY"
          value={pendingStart ? [pendingStart, null] : [range.from, range.to]}
          presets={presets}
          clearable={false}
          allowSingleDateInRange
          w={250}
          data-field="range"
          onDropdownClose={() => setPendingStart(null)}
          onChange={([from, to]) => {
            if (from && to) {
              setPendingStart(null);
              goRange({ from, to });
            } else {
              setPendingStart(from);
            }
          }}
        />
      </Group>
      <Tabs value={tab} onChange={(v) => setTab(v ?? 'sheet')} keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab value="sheet">{tr('fuelReport.tabs.sheet')}</Tabs.Tab>
          <Tabs.Tab value="trucks">{tr('fuelReport.tabs.trucks')}</Tabs.Tab>
          <Tabs.Tab value="tanks">{tr('fuelReport.tabs.tanks')}</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="sheet" pt="md">
          <Stack gap="md">
            <FuelTankBlock rows={tankRows} outside={outside} periodNote={spanNote} />
            <Group gap="xs" align="flex-end">
              <Select
                label={tr('fuelReport.columns.plate')}
                data={plateOptions}
                value={fPlate}
                onChange={setFPlate}
                clearable
                searchable
                w={170}
              />
              <Select
                label={tr('fuelReport.columns.place')}
                data={placeOptions}
                value={fPlace}
                onChange={setFPlace}
                clearable
                w={150}
              />
              <Select
                label={tr('fuelReport.columns.status')}
                data={statusOptions}
                value={fStatus}
                onChange={setFStatus}
                clearable
                w={150}
              />
              {canCreate && (
                <Button
                  leftSection={<IconPlus size={14} />}
                  onClick={openNew}
                  data-action="add-fill"
                >
                  {tr('fuelReport.add')}
                </Button>
              )}
              {canCreate && (
                <FileButton onChange={(f) => void onImportFile(f)} accept=".xlsx,.xlsm,.xls">
                  {(props) => (
                    <Button
                      {...props}
                      variant="default"
                      leftSection={<IconUpload size={14} />}
                      data-action="import"
                    >
                      {tr('fuelReport.import.button')}
                    </Button>
                  )}
                </FileButton>
              )}
              {canExport && (
                <Button
                  variant="default"
                  leftSection={<IconDownload size={14} />}
                  disabled={shown.length === 0}
                  onClick={exportRows}
                  data-action="export"
                >
                  {tr('common.actions.exportExcel')}
                </Button>
              )}
            </Group>
            {failed ? (
              <Text c="red">{tr('fuelReport.loadFailed')}</Text>
            ) : (
              <PinnedTable
                scrollName="fills"
                striped
                withTableBorder
                miw={1400}
                data-loaded={loaded ? 'true' : 'false'}
              >
                <Table.Thead>
                  <Table.Tr>
                    {headers.map((h) => (
                      <Table.Th key={h} data-column={h}>
                        <SortHeader
                          label={tr(`fuelReport.columns.${h}`)}
                          field={h}
                          current={sort}
                          firstDir={h === 'driver' ? 'asc' : 'desc'}
                          onChange={
                            (SORTABLE_COLUMNS as readonly string[]).includes(h)
                              ? setSort
                              : undefined
                          }
                        />
                      </Table.Th>
                    ))}
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {loaded && shown.length === 0 && (
                    <Table.Tr>
                      <Table.Td colSpan={headers.length + 1}>
                        <Text c="dimmed" ta="center">
                          {tr('fuelReport.empty')}
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  )}
                  {ordered.map((row, i) => {
                    const fig = fillFigures(row, normOf(row));
                    const norm = normOf(row);
                    const marks = fillMarks(row, allRows, priceOn);
                    const place =
                      fillSource(row) === 'outside'
                        ? tr('fuelReport.place.outside')
                        : fillTankName(row);
                    return (
                      <Table.Tr key={row.id} title={hover(row)}>
                        <Table.Td>{i + 1}</Table.Td>
                        <Table.Td>
                          {String(row.recordDate ?? '')
                            .split('-')
                            .reverse()
                            .join('/')}
                        </Table.Td>
                        <Table.Td>{fillDriver(row)}</Table.Td>
                        <Table.Td>{fillPlate(row)}</Table.Td>
                        <Table.Td>{formatLitres(fillLitres(row))}</Table.Td>
                        <Table.Td
                          data-marks={marks.includes('priceOffLog') ? 'priceOffLog' : undefined}
                        >
                          {marks.includes('priceOffLog') && (
                            <Text span c="orange" title={tr('fuelReport.mark.priceOffLog')}>
                              ⚠{' '}
                            </Text>
                          )}
                          {fillUnitPrice(row) !== undefined ? formatNumber(fillUnitPrice(row)) : ''}
                        </Table.Td>
                        <Table.Td
                          data-marks={marks.includes('amountOff') ? 'amountOff' : undefined}
                        >
                          {marks.includes('amountOff') && (
                            <Text span c="orange" title={tr('fuelReport.mark.amountOff')}>
                              ⚠{' '}
                            </Text>
                          )}
                          {fillAmount(row) !== undefined
                            ? formatNumber(Math.round(fillAmount(row)!))
                            : ''}
                        </Table.Td>
                        <Table.Td data-marks={marks.includes('kmBefore') ? 'kmBefore' : undefined}>
                          {marks.includes('kmBefore') && (
                            <Text span c="orange" title={tr('fuelReport.mark.kmBefore')}>
                              ⚠{' '}
                            </Text>
                          )}
                          {fillOdometerBefore(row) !== undefined
                            ? formatNumber(fillOdometerBefore(row))
                            : ''}
                        </Table.Td>
                        <Table.Td
                          data-marks={marks.includes('kmNotAbove') ? 'kmNotAbove' : undefined}
                        >
                          {marks.includes('kmNotAbove') && (
                            <Text span c="orange" title={tr('fuelReport.mark.kmNotAbove')}>
                              ⚠{' '}
                            </Text>
                          )}
                          {fillOdometer(row) !== undefined ? formatNumber(fillOdometer(row)) : ''}
                        </Table.Td>
                        <Table.Td data-cell="kmRun">
                          {fillOdometerBefore(row) === undefined ? '' : formatNumber(fig.kmRun)}
                        </Table.Td>
                        <Table.Td>{place}</Table.Td>
                        <Table.Td>{fixed(fig.consumption)}</Table.Td>
                        <Table.Td>{fixed(norm)}</Table.Td>
                        <Table.Td>{fixed(fig.delta)}</Table.Td>
                        <Table.Td data-cell="status">
                          <FuelStatusCell
                            figures={fig}
                            canEdit={canEdit}
                            markerName={actorName(fig.mark?.by)}
                            onMark={() => {
                              setMarkNote('');
                              setMarkPick(undefined);
                              setMarking(row.id);
                            }}
                            onUnmark={() => setUnmarking(row.id)}
                          />
                        </Table.Td>
                        <Table.Td>{fillNote(row)}</Table.Td>
                        <Table.Td>
                          <Group gap={2} wrap="nowrap">
                            {canCreate && (
                              <ActionIcon
                                variant="subtle"
                                aria-label={tr('fuelReport.copy')}
                                data-action="copy"
                                onClick={() =>
                                  setModal({
                                    draft: { ...draftOfFill(row), recordDate: defaultDate },
                                  })
                                }
                              >
                                <IconCopy size={15} />
                              </ActionIcon>
                            )}
                            {canEdit && (
                              <ActionIcon
                                variant="subtle"
                                aria-label={tr('fuelReport.edit')}
                                data-action="edit"
                                onClick={() => setModal({ draft: draftOfFill(row), existing: row })}
                              >
                                <IconPencil size={15} />
                              </ActionIcon>
                            )}
                            {canDelete && (
                              <ActionIcon
                                variant="subtle"
                                color="red"
                                aria-label={tr('fuelReport.delete')}
                                data-action="delete"
                                onClick={() => setToDelete(row)}
                              >
                                <IconTrash size={15} />
                              </ActionIcon>
                            )}
                          </Group>
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
                <Table.Tfoot>
                  <Table.Tr data-row="totals" fw={600}>
                    <Table.Td colSpan={4}>
                      <Text fw={600}>{tr('fuelReport.total')}</Text>
                    </Table.Td>
                    <Table.Td data-total="litres">{formatLitres(totals.litres)}</Table.Td>
                    <Table.Td />
                    <Table.Td data-total="amount">{formatNumber(totals.amount)}</Table.Td>
                    <Table.Td />
                    <Table.Td />
                    <Table.Td data-total="km">{formatNumber(totals.km)}</Table.Td>
                    <Table.Td colSpan={7} />
                  </Table.Tr>
                </Table.Tfoot>
              </PinnedTable>
            )}
          </Stack>
        </Tabs.Panel>
        <Tabs.Panel value="trucks" pt="md">
          <Stack gap="md">
            {canEditTrucks && (
              <Group>
                <FileButton onChange={(f) => void onNormFile(f)} accept=".xlsx,.xlsm,.xls">
                  {(props) => (
                    <Button
                      {...props}
                      variant="default"
                      leftSection={<IconUpload size={14} />}
                      data-action="import-norms"
                    >
                      {tr('fuelReport.normImport.button')}
                    </Button>
                  )}
                </FileButton>
              </Group>
            )}
            <FuelTrucksTab summaries={summaries} />
          </Stack>
        </Tabs.Panel>
        <Tabs.Panel value="tanks" pt="md">
          <FuelTanksTab
            rows={tankRows}
            periodNote={spanNote}
            moves={rangeMoves}
            canCreate={canCreate}
            canEdit={canEdit}
            canDelete={canDelete}
            onAddTank={() => setTankModal({})}
            onAddMove={(kind) => setMoveModal({ kind })}
            onEditTank={(id) => setTankModal({ existing: tanks.find((x) => x.id === id) })}
            onEditMove={(m) => setMoveModal({ kind: moveKind(m), existing: m })}
            onDeleteMove={(m) => void deleteMove(m)}
          />
        </Tabs.Panel>
      </Tabs>

      <FuelNormImportModal
        opened={normImp !== null}
        onClose={() => {
          setNormImp(null);
          setNormStopped(null);
        }}
        plan={normPlan}
        error={normImp?.error ?? null}
        loading={false}
        progress={normProgress}
        stopped={normStopped}
        onConfirm={confirmNorms}
      />
      <FuelImportModal
        opened={imp !== null}
        onClose={() => {
          setImp(null);
          setImpStopped(null);
        }}
        sheets={imp?.sheets ?? []}
        sheet={imp?.sheet ?? ''}
        onSheet={(name) => imp && void prepareImport(imp.wb, imp.sheets, name)}
        plan={importPlan}
        error={imp?.error ?? null}
        loading={imp?.loading ?? false}
        progress={impProgress}
        stopped={impStopped}
        onConfirm={confirmImport}
      />
      {modal && (
        <FuelFillModal
          opened
          onClose={() => setModal(null)}
          draft={modal.draft}
          editing={Boolean(modal.existing)}
          trucks={truckOptions}
          tanks={tankOptions}
          startPrice={(place, date, saved) => {
            const written = saved && {
              id: '',
              version: '',
              createdAt: Number.MAX_SAFE_INTEGER,
              recordDate: saved.recordDate,
              extra: { ...saved.extra, createdBy: '' },
            };
            const known = written ? [...allRows, written] : allRows;
            return startUnitPrice(known, place, date, loggedOn, modal.existing?.id);
          }}
          prefillBefore={(truckId, date) =>
            prefillOdometerBefore(allRows, truckId, date, modal.existing?.id)
          }
          onSave={(valid, again) => save(valid, again, modal.existing)}
        />
      )}
      <ConfirmModal
        opened={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => void confirmDelete()}
        title={tr('fuelReport.confirmDeleteTitle')}
        message={tr('fuelReport.confirmDelete')}
        confirmLabel={tr('fuelReport.delete')}
        loading={deleting}
      />
      <ConfirmModal
        opened={markFrom !== undefined}
        onClose={() => setMarking(null)}
        onConfirm={() =>
          markRow &&
          markFrom &&
          markTo &&
          void writeMark(markRow, {
            from: markFrom,
            to: markTo,
            note: markNote.trim(),
            by: resolveActorId() ?? '',
            at: Date.now(),
          })
        }
        title={tr(
          markFrom === 'warning' ? 'fuelReport.statusMark.choose' : 'fuelReport.statusMark.button',
        )}
        message={tr(
          markFrom === 'warning'
            ? 'fuelReport.statusMark.chooseMessage'
            : 'fuelReport.statusMark.message',
          { status: markFrom ? tr(`fuelReport.status.${markFrom}`) : '' },
        )}
        confirmLabel={tr(
          markFrom === 'warning' ? 'fuelReport.statusMark.confirm' : 'fuelReport.statusMark.button',
        )}
        confirmColor="green"
        loading={savingMark}
        confirmDisabled={!markTo || !markNote.trim()}
      >
        {markFrom === 'warning' && (
          <Radio.Group
            label={tr('fuelReport.statusMark.pick')}
            value={markPick ?? null}
            onChange={(v) => setMarkPick(v as FuelStatusMark['to'])}
            required
            data-field="statusTo"
          >
            <Group gap="lg" mt={4}>
              {(['ok', 'notYet'] as const).map((s) => (
                <Radio key={s} value={s} label={tr(`fuelReport.status.${s}`)} />
              ))}
            </Group>
          </Radio.Group>
        )}
        <Textarea
          label={tr('fuelReport.statusMark.reason')}
          value={markNote}
          onChange={(e) => setMarkNote(e.currentTarget.value)}
          required
          autosize
          minRows={2}
          data-field="statusNote"
        />
      </ConfirmModal>
      <ConfirmModal
        opened={unmarkFrom !== undefined}
        onClose={() => setUnmarking(null)}
        onConfirm={() => unmarkRow && void writeMark(unmarkRow, null)}
        title={tr('fuelReport.statusMark.unmark')}
        message={tr('fuelReport.statusMark.unmarkMessage', {
          status: unmarkFrom ? tr(`fuelReport.status.${unmarkFrom}`) : '',
        })}
        confirmLabel={tr('fuelReport.statusMark.unmark')}
        loading={savingMark}
      />
      {tankModal && (
        <TankModal
          opened
          onClose={() => setTankModal(null)}
          today={today}
          existing={
            tankModal.existing && {
              name: tankModal.existing.code,
              openingLevel: tankModal.existing.extra?.openingLevel,
              openingDate: tankModal.existing.extra?.openingDate ?? '',
            }
          }
          names={tanks.filter((x) => x.id !== tankModal.existing?.id).map((x) => x.code)}
          onSave={saveTank}
        />
      )}
      {moveModal && (
        <MoveModal
          key={moveModal.existing?.id ?? moveModal.kind}
          kind={moveModal.kind}
          onClose={() => setMoveModal(null)}
          today={defaultDate}
          tanks={tankOptions}
          existing={moveModal.existing && draftOfMove(moveModal.existing)}
          onSave={(kind, v) => saveMove(kind, v, moveModal.existing)}
        />
      )}
    </Stack>
  );
}
