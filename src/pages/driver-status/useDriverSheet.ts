import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { notifications } from '@mantine/notifications';
import { logger } from '@credo/base-ui/utils';
import { getCurrentEmployeeStamp } from '@/hooks/useCurrentEmployee';
import { EntityConflictError } from '@/stores/createEntityStore';
import { driverStatusRowsBundle } from '@/stores/useDriverStatusStores';
import type { DriverSheetExtra, DriverSheetRow } from '@/types';
import { resolveActorId } from '@/utils/activityLogger';
import { buildDaySheet, canCopyOnto, monthKeyOf, type TruckDriver } from './buildDaySheet';

export type LineFields = Partial<
  Pick<
    DriverSheetExtra,
    'truck' | 'driver' | 'customer' | 'shipmentType' | 'pickup' | 'delivery' | 'note' | 'leave'
  >
>;

const BLANK: Omit<DriverSheetExtra, 'order' | 'createdBy'> = {
  truck: '',
  driver: '',
  customer: '',
  shipmentType: '',
  pickup: '',
  delivery: '',
  note: '',
  leave: false,
};

function actor(): { id: string; name?: string } {
  return { id: resolveActorId() ?? '', name: getCurrentEmployeeStamp().userName };
}

export function useDriverSheet(months: readonly string[]) {
  const { t } = useTranslation();
  const monthsKey = months.join(',');
  const [byMonth, setByMonth] = useState<Record<string, DriverSheetRow[]>>({});
  const ref = useRef<Record<string, DriverSheetRow[]>>({});
  const [failed, setFailed] = useState(false);

  const [epoch, setEpoch] = useState(0);

  const held = useRef(false);
  const [filling, setFilling] = useState(false);

  const setMonth = useCallback(
    (month: string, fn: (rows: DriverSheetRow[]) => DriverSheetRow[]) => {
      ref.current = { ...ref.current, [month]: fn(ref.current[month] ?? []) };
      if (!held.current) setByMonth(ref.current);
    },
    [],
  );

  const reloadMonth = useCallback(
    async (month: string) => {
      const data = await driverStatusRowsBundle.loadPartition(month);
      setMonth(month, () => data);
    },
    [setMonth],
  );

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        for (const m of monthsKey.split(',')) {
          if (cancelled) return;
          if (!(m in ref.current)) await reloadMonth(m);
        }
      } catch (err) {
        logger.error('Driver status load failed:', err);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [monthsKey, reloadMonth, attempt]);

  const retry = useCallback(() => {
    ref.current = {};
    setByMonth({});
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  const rows = Object.values(byMonth).flat();
  const loaded = months.every((m) => m in byMonth);

  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback(<T>(job: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(job, job);
    queue.current = run.catch(() => undefined);
    return run;
  }, []);

  const write = useCallback(
    async (month: string, job: () => Promise<void>): Promise<boolean> => {
      try {
        await enqueue(job);
        return true;
      } catch (err) {
        logger.error('Driver status write failed:', err);
        if (err instanceof EntityConflictError) {
          notifications.show({
            color: 'yellow',
            title: t('common.conflict.title'),
            message: t('common.conflict.message'),
            autoClose: 8000,
          });
        } else {
          notifications.show({ color: 'red', message: t('driverStatus.notifications.saveError') });
        }
        try {
          await reloadMonth(month);
        } catch {
          // The month stays as it was; the next write or a retry reads it again.
        }
        setEpoch((e) => e + 1);
        return false;
      }
    },
    [enqueue, reloadMonth, t],
  );

  const createOne = useCallback(
    async (day: string, order: number, fields: LineFields) => {
      const who = actor();
      const month = monthKeyOf(day);
      const created = await driverStatusRowsBundle.createSafely({
        item: {
          recordDate: day,
          extra: {
            ...BLANK,
            ...fields,
            order,
            createdBy: who.id,
            ...(who.name && { createdByName: who.name }),
          } satisfies DriverSheetExtra,
        },
        partitionKey: month,
      });
      setMonth(month, (prev) => [...prev, created]);
    },
    [setMonth],
  );

  const patchOne = useCallback(
    async (id: string, month: string, change: Partial<DriverSheetExtra>) => {
      const row = ref.current[month]?.find((r) => r.id === id);
      if (!row) return;
      const who = actor();
      const updated = await driverStatusRowsBundle.updateSafely({
        id,
        version: row.version,
        patch: {
          extra: {
            ...row.extra,
            ...change,
            updatedBy: who.id,
            ...(who.name && { updatedByName: who.name }),
          },
        },
        partitionKey: month,
      });
      setMonth(month, (prev) => prev.map((r) => (r.id === id ? updated : r)));
    },
    [setMonth],
  );

  const addLine = useCallback(
    (day: string, order: number, fields: LineFields = {}) =>
      write(monthKeyOf(day), () => createOne(day, order, fields)),
    [write, createOne],
  );

  const changeLine = useCallback(
    (day: string, id: string, change: Partial<DriverSheetExtra>) =>
      write(monthKeyOf(day), () => patchOne(id, monthKeyOf(day), change)),
    [write, patchOne],
  );

  const placeLines = useCallback(
    (day: string, places: Array<{ id: string; order: number }>) =>
      write(monthKeyOf(day), async () => {
        for (const p of places) await patchOne(p.id, monthKeyOf(day), { order: p.order });
      }),
    [write, patchOne],
  );

  const removeLine = useCallback(
    async (day: string, id: string) => {
      const who = actor();
      const ok = await write(monthKeyOf(day), () =>
        patchOne(id, monthKeyOf(day), {
          isDeleted: true,
          deletedBy: who.id,
          deletedAt: Date.now(),
        }),
      );
      if (ok) notifications.show({ message: t('driverStatus.notifications.deleted') });
      return ok;
    },
    [write, patchOne, t],
  );

  const setDayLines = useCallback(
    async (
      day: string,
      lines: readonly TruckDriver[],
      only: 'empty' | 'untouched',
    ): Promise<'done' | 'skipped' | 'failed'> => {
      const month = monthKeyOf(day);
      let result: 'done' | 'skipped' = 'skipped';
      setFilling(true);
      try {
        const ok = await write(month, async () => {
          await reloadMonth(month);
          const current = buildDaySheet(ref.current[month] ?? [], day);
          if (only === 'empty' ? current.length > 0 : !canCopyOnto(current)) return;
          const who = actor();
          held.current = true;
          try {
            for (const l of current) {
              await patchOne(l.id, month, {
                isDeleted: true,
                deletedBy: who.id,
                deletedAt: Date.now(),
              });
            }
            for (const [i, l] of lines.entries()) await createOne(day, i + 1, l);
            result = 'done';
          } finally {
            held.current = false;
            setByMonth(ref.current);
          }
        });
        return ok ? result : 'failed';
      } finally {
        setFilling(false);
      }
    },
    [write, reloadMonth, patchOne, createOne],
  );

  const peekMonth = useCallback(
    async (month: string): Promise<DriverSheetRow[]> =>
      ref.current[month] ?? (await driverStatusRowsBundle.loadPartition(month)),
    [],
  );

  return {
    rows,
    loaded,
    failed,
    retry,
    epoch,
    filling,
    addLine,
    setDayLines,
    peekMonth,
    changeLine,
    placeLines,
    removeLine,
  };
}
