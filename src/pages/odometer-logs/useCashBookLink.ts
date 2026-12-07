import { notifications } from '@mantine/notifications';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { device, logger } from '@credo/base-ui/utils';
import { useEmployeeStore } from '@/stores/useEmployeeStore';
import type { OdometerLog } from '@/types';
import { resolveActorId } from '@/utils/activityLogger';
import { todayInVnDateString } from '@/utils/dateTimeField';
import { employeeDisplayName } from '@/utils/employeeDisplayName';
import { featureFlags } from '@/utils/features';
import { perms } from '@/utils/permission';
import {
  bookKeys,
  dayCandidate,
  isInBook,
  lineCandidate,
  monthsToRead,
  type CashBookCandidate,
  type Words,
} from './cashBookFromOdometer';
import type { PaybackLine } from './fuelLedgerModel';
import { loadCashBookMonth, logToCashBook } from './logToCashBook';

export type CashBookLink = ReturnType<typeof useCashBookLink>;

export function useCashBookLink({
  active,
  since,
}: {
  readonly active: boolean;

  readonly since: string;
}) {
  const { t } = useTranslation();
  const tr = useCallback<Words>(
    (key, options) => t(key as never, options as never) as unknown as string,
    [t],
  );
  const employees = useEmployeeStore((s) => s.items);
  const enabled = !device.isMobile && featureFlags.nktuCashBook.enabled && perms.cashBook.canView();
  const months = enabled && active ? monthsToRead(since, todayInVnDateString()).join(',') : '';

  const [read, setRead] = useState<{ months: string; keys: ReadonlySet<string> }>();
  const [reads, setReads] = useState(0);
  const [pending, setPending] = useState<CashBookCandidate>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!months) return;
    let cancelled = false;
    void (async () => {
      const keys: string[] = [];

      for (const month of months.split(',')) {
        keys.push(...bookKeys(await loadCashBookMonth(month)));
      }
      if (!cancelled) setRead({ months, keys: new Set(keys) });
    })().catch((err) => {
      logger.error('Cash book read failed:', err);
      if (!cancelled) {
        notifications.show({ color: 'red', message: tr('odometerLog.cashBook.readFailed') });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [months, reads, tr]);

  const nameOf = (employeeId: string, fallback: string) =>
    employeeDisplayName(
      employees.find((e) => e.id === employeeId),
      'shortName',
    ) || fallback;

  const confirm = async (recordDate: string, description: string) => {
    if (!pending) return;
    setSaving(true);
    try {
      const result = await logToCashBook(
        { ...pending, recordDate, description },
        pending.recordDate,
        resolveActorId() ?? '',
      );
      if (result === 'conflict') {
        notifications.show({
          color: 'yellow',
          title: tr('common.conflict.title'),
          message: tr('common.conflict.message'),
        });
      } else {
        setRead((prev) => prev && { ...prev, keys: new Set(prev.keys).add(pending.key) });
        notifications.show({
          color: result === 'written' ? 'green' : 'yellow',
          message: tr(`odometerLog.cashBook.${result}`),
        });
      }
      setPending(undefined);
      setReads((n) => n + 1);
    } catch (err) {
      logger.error('Cash book write failed:', err);
      notifications.show({ color: 'red', message: tr('odometerLog.cashBook.writeFailed') });
    } finally {
      setSaving(false);
    }
  };

  return {
    enabled,

    ready: read !== undefined && read.months === months,
    canWrite: enabled && perms.cashBook.canCreate(),
    isLogged: (key: string) => !!read && isInBook(key, read.keys),
    day: (log: OdometerLog) =>
      dayCandidate(log, nameOf(log.extra?.employeeId, log.extra?.employeeName ?? ''), tr),
    line: (employeeId: string, employeeName: string, lines: PaybackLine[], index: number) =>
      lineCandidate(employeeId, lines, index, nameOf(employeeId, employeeName), tr),
    pending,
    saving,
    open: setPending,
    close: () => setPending(undefined),
    confirm,
  };
}
