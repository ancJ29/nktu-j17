import {
  ActionIcon,
  Button,
  FileButton,
  Group,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { MonthPickerInput } from '@mantine/dates';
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
import { DesktopOnlyGuard } from '@/components/DesktopOnlyGuard';
import { EntityConflictError } from '@/stores/createEntityStore';
import { useEmployeeStore } from '@/stores/useEmployeeStore';
import { useFuelPriceStore } from '@/stores/useFuelPriceStore';
import { resolveCurrentFuelPrice } from '@/pages/cost-norms/fuelPrice';
import { useFuelNormStore } from '@/stores/useFuelNormStore';
import {
  fuelFillsBundle,
  fuelTankMovesBundle,
  useFuelTankStore,
} from '@/stores/useFuelReportStores';
import { useTruckAssetStore } from '@/stores/useTruckAssetStore';
import type { FuelFill, FuelTankMove, FuelTankMoveKind } from '@/types/fuel-report';
import { logActivity, resolveActorId } from '@/utils/activityLogger';
import { deepDiff } from '@/utils/deepDiff';
import type { TruckAssetRow } from '@/types';
import { todayInVnDateString } from '@/utils/dateTimeField';
import { formatLitres, formatNumber } from '@/utils/number';
import { perms } from '@/utils/permission';
import * as XLSX from 'xlsx';
import { exportFuelReportToExcel } from './fuelReportExcel';
import { FuelImportModal, type ImportProgress } from './FuelImportModal';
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
import { isLiveMove, outsideLitres, tankMonth, type TankInfo } from './fuelTankModel';
import { FuelFillModal, type FillOption, type TruckOption } from './FuelFillModal';
import {
  OUTSIDE_PLACE,
  buildFillDelete,
  buildFillWrite,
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
  truckSummaries,
  type FillDraft,
  type FuelStatus,
  type ValidFill,
} from './fuelReportModel';

const canCreate = perms.oilTank.canCreate();
const canEdit = perms.oilTank.canEdit();
const canDelete = perms.oilTank.canDelete();

const canExport = perms.oilTank.canView();

const canEditTrucks = perms.truck.canEdit();

const STATUS_COLOR: Record<FuelStatus, string> = { ok: 'green', notYet: 'orange', warning: 'red' };
const fixed = (n: number | undefined, places = 2) =>
  n === undefined ? '' : n.toLocaleString(undefined, { maximumFractionDigits: places });

const monthStart = (month: string) => `${month}-01`;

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
  const [month, setMonth] = useState(() => monthKeyOf(today));
  const monthRef = useRef(month);
  useEffect(() => {
    monthRef.current = month;
  }, [month]);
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
  const employees = useEmployeeStore((s) => s.items);

  useEffect(() => {
    if (!trucksInit) void loadTrucks();
    if (!normsInit) void loadNorms();
    if (!tanksInit) void loadTanks();
    if (!pricesInit) void loadPrices();
  }, [trucksInit, loadTrucks, normsInit, loadNorms, tanksInit, loadTanks, pricesInit, loadPrices]);

  const reload = useCallback(async () => {
    const m = monthRef.current;
    try {
      const data = await fuelFillsBundle.loadPartition(m);
      if (monthRef.current !== m) return;
      setRows(data);
      setFailed(false);
      setLoaded(true);
    } catch {
      if (monthRef.current === m) setFailed(true);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [month, reload]);

  useEffect(() => {
    let cancelled = false;
    fuelTankMovesBundle
      .loadPartition(month)
      .then((data) => {
        if (!cancelled) setMoves(data);
      })
      .catch(() => {
        if (!cancelled) setMoves([]);
      });
    return () => {
      cancelled = true;
    };
  }, [month]);

  const goMonth = useCallback((next: string) => {
    if (next === monthRef.current) return;

    setRows([]);
    setMoves([]);
    setLoaded(false);
    setMonth(next);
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
        await reload();
      }
    },
    [reload, tr],
  );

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
            const created = await fuelFillsBundle.createSafely({ item: write, partitionKey: key });
            if (key === monthRef.current) setRows((prev) => [...prev, created]);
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
              await reload();
            }
          }
          if (key !== monthRef.current) {
            notifications.show({
              message: tr('fuelReport.movedOut', { month: key.split('-').reverse().join('/') }),
            });
          }
          if (!again) setModal(null);
        } catch (err) {
          await onConflict(err);
          throw err;
        }
      }),
    [enqueue, reload, onConflict, tr],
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
    const range = historyRange(month, openingKey ? openingKey.split('|') : []);
    const day = (d: string) => {
      const [y, m, dd] = d.split('-').map(Number) as [number, number, number];
      return new Date(y, m - 1, dd);
    };
    const [from, to] = [day(range.from), day(range.to)];
    const [fills, tankMoves] = await Promise.all([
      fuelFillsBundle.queryRange(from, to),
      fuelTankMovesBundle.queryRange(from, to),
    ]);
    return { fills, tankMoves };
  }, [month, openingKey]);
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

  const priceOn = useCallback(
    (day: string) => resolveCurrentFuelPrice(priceItems, day)?.price,
    [priceItems],
  );
  const allRows = useMemo(() => [...history, ...rows], [history, rows]);
  const allMoves = useMemo(() => [...moveHistory, ...moves], [moveHistory, moves]);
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
        return { tank: info, month: tankMonth(info, month, allRows, allMoves) };
      }),
    [tanks, month, allRows, allMoves],
  );
  const monthMoves = useMemo(
    () =>
      moves
        .filter((m) => isLiveMove(m) && String(m.recordDate).slice(0, 7) === month)
        .sort((a, b) => String(a.recordDate).localeCompare(String(b.recordDate))),
    [moves, month],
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

  const monthRows = useMemo(
    () => sortFills(rows.filter((r) => isLiveFill(r) && monthKeyOf(r.recordDate) === month)),
    [rows, month],
  );
  const outside = useMemo(() => outsideLitres(monthRows, month), [monthRows, month]);
  const shown = useMemo(
    () =>
      monthRows.filter((r) => {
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
    [monthRows, fPlate, fPlace, fStatus, normOf],
  );
  const totals = useMemo(() => fillTotals(shown), [shown]);

  const summaries = useMemo(
    () =>
      truckSummaries(
        monthRows,
        truckOptions.map((o) => ({
          id: o.value,
          plate: o.label,
          ...(o.driver && { driver: o.driver }),
          norm: normOfTruck(o.value),
        })),
        normOfTruck,
      ),
    [monthRows, truckOptions, normOfTruck],
  );

  const plateOptions = useMemo(
    () => [...new Set(monthRows.map(fillPlate).filter(Boolean))].sort(),
    [monthRows],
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

  const defaultDate = monthKeyOf(today) === month ? today : monthStart(month);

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
        const here = created.filter((f) => monthKeyOf(f.recordDate) === monthRef.current);
        if (here.length > 0) setRows((prev) => [...prev, ...here]);
        if (created.some((f) => monthKeyOf(f.recordDate) !== monthRef.current)) {
          await reloadHistory();
        }
        setImpProgress(null);
      }
    });
  };

  const exportRows = () => {
    const [y, m] = month.split('-') as [string, string];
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
        month,
        rows: shown,
        normOf,
        tankRows,
        outside,
        summaries,
        labels: {
          sheet: tr('fuelReport.excel.sheet', { month: Number(m) }),
          summarySheet: tr('fuelReport.excel.summarySheet'),
          title: tr('fuelReport.title'),
          monthLine: tr('fuelReport.excel.monthLine', { month: m, year: y }),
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
    const last = monthRows[monthRows.length - 1];
    setModal({
      draft: emptyDraft(
        defaultDate,
        last ? (fillSource(last) === 'outside' ? OUTSIDE_PLACE : (last.extra?.tankId ?? '')) : '',
      ),
    });
  };

  const [tankModal, setTankModal] = useState(false);
  const [moveModal, setMoveModal] = useState<FuelTankMoveKind | null>(null);

  const saveTank = async (v: { name: string; openingLevel: number; openingDate: string }) => {
    try {
      await createTank({
        patch: {
          code: v.name,
          isActive: true,
          extra: {
            openingLevel: v.openingLevel,
            openingDate: v.openingDate,
            createdBy: resolveActorId() ?? '',
          },
        },
      });
      setTankModal(false);
    } catch (err) {
      notifications.show({ color: 'red', message: tr('fuelReport.tank.saveFailed') });
      throw err;
    }
  };

  const saveMove = (
    kind: FuelTankMoveKind,
    v: { recordDate: string; extra: { tankId: string; litres: number; note?: string } },
  ) =>
    enqueue(async () => {
      const key = monthKeyOf(v.recordDate);
      try {
        const created = await fuelTankMovesBundle.createSafely({
          item: {
            recordDate: v.recordDate,
            extra: { ...v.extra, kind, createdBy: resolveActorId() ?? '' },
          },
          partitionKey: key,
        });
        if (key === monthRef.current) setMoves((prev) => [...prev, created]);
        else await reloadHistory();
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
        <MonthPickerInput
          label={tr('fuelReport.month')}
          valueFormat="MM/YYYY"
          value={monthStart(month)}
          clearable={false}
          w={160}
          onChange={(v) => v && goMonth(v.slice(0, 7))}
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
            <FuelTankBlock rows={tankRows} outside={outside} />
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
              <Table.ScrollContainer minWidth={1400}>
                <Table striped withTableBorder data-loaded={loaded ? 'true' : 'false'}>
                  <Table.Thead>
                    <Table.Tr>
                      {headers.map((h) => (
                        <Table.Th key={h}>{tr(`fuelReport.columns.${h}`)}</Table.Th>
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
                    {shown.map((row, i) => {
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
                          <Table.Td ta="right">{formatLitres(fillLitres(row))}</Table.Td>
                          <Table.Td
                            ta="right"
                            data-marks={marks.includes('priceOffLog') ? 'priceOffLog' : undefined}
                          >
                            {marks.includes('priceOffLog') && (
                              <Text span c="orange" title={tr('fuelReport.mark.priceOffLog')}>
                                ⚠{' '}
                              </Text>
                            )}
                            {fillUnitPrice(row) !== undefined
                              ? formatNumber(fillUnitPrice(row))
                              : ''}
                          </Table.Td>
                          <Table.Td
                            ta="right"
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
                          <Table.Td
                            ta="right"
                            data-marks={marks.includes('kmBefore') ? 'kmBefore' : undefined}
                          >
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
                            ta="right"
                            data-marks={marks.includes('kmNotAbove') ? 'kmNotAbove' : undefined}
                          >
                            {marks.includes('kmNotAbove') && (
                              <Text span c="orange" title={tr('fuelReport.mark.kmNotAbove')}>
                                ⚠{' '}
                              </Text>
                            )}
                            {fillOdometer(row) !== undefined ? formatNumber(fillOdometer(row)) : ''}
                          </Table.Td>
                          <Table.Td ta="right" data-cell="kmRun">
                            {fillOdometerBefore(row) === undefined ? '' : formatNumber(fig.kmRun)}
                          </Table.Td>
                          <Table.Td>{place}</Table.Td>
                          <Table.Td ta="right">{fixed(fig.consumption)}</Table.Td>
                          <Table.Td ta="right">{fixed(norm)}</Table.Td>
                          <Table.Td ta="right">{fixed(fig.delta)}</Table.Td>
                          <Table.Td>
                            {fig.status && (
                              <Text size="sm" c={STATUS_COLOR[fig.status]} fw={500}>
                                {tr(`fuelReport.status.${fig.status}`)}
                              </Text>
                            )}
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
                                  onClick={() =>
                                    setModal({ draft: draftOfFill(row), existing: row })
                                  }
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
                      <Table.Td ta="right" data-total="litres">
                        {formatLitres(totals.litres)}
                      </Table.Td>
                      <Table.Td />
                      <Table.Td ta="right" data-total="amount">
                        {formatNumber(totals.amount)}
                      </Table.Td>
                      <Table.Td />
                      <Table.Td />
                      <Table.Td ta="right" data-total="km">
                        {formatNumber(totals.km)}
                      </Table.Td>
                      <Table.Td colSpan={7} />
                    </Table.Tr>
                  </Table.Tfoot>
                </Table>
              </Table.ScrollContainer>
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
            moves={monthMoves}
            canCreate={canCreate}
            canDelete={canDelete}
            onAddTank={() => setTankModal(true)}
            onAddMove={setMoveModal}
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
          priceOn={priceOn}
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
      {tankModal && (
        <TankModal
          opened
          onClose={() => setTankModal(false)}
          today={today}
          names={tanks.map((x) => x.code)}
          onSave={saveTank}
        />
      )}
      {moveModal && (
        <MoveModal
          key={moveModal}
          kind={moveModal}
          onClose={() => setMoveModal(null)}
          today={defaultDate}
          tanks={tankOptions}
          onSave={saveMove}
        />
      )}
    </Stack>
  );
}
