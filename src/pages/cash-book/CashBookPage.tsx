import { Button, Group, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCash, IconDownload } from '@tabler/icons-react';
import { device } from '@credo/base-ui/utils';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DatePickerField } from '@/components/DatePickerField';
import { useEmployeeStore } from '@/stores/useEmployeeStore';
import type { BookEntry } from '@/types';
import { logActivity } from '@/utils/activityLogger';
import { exportCashBookToExcel } from './cashBookExcel';
import { todayInVnDateString } from '@/utils/dateTimeField';
import { perms } from '@/utils/permission';
import { BookTable } from '@/pages/books/BookTable';
import { useBookWrites } from '@/pages/books/useBookWrites';
import { CASH_BOOK_KIND } from '@/pages/books/bookKinds';
import { isVisibleBookRow, sortBookRows } from '@/pages/books/bookModel';
import {
  cashBookPresetRange,
  inRange,
  monthKeysOfRange,
  type CashBookPreset,
  type CashBookRange,
} from './cashBookRange';

const kind = CASH_BOOK_KIND;
const isMobile = device.isMobile;
const canCreate = kind.canCreate();
const canEdit = kind.canEdit();
const canDelete = kind.canDelete();

const canExport = perms.cashBook.canExport();

const PRESETS: readonly CashBookPreset[] = ['thisWeek', 'thisMonth', 'lastMonth'];

const PAGE_BOX = isMobile
  ? undefined
  : {
      height: 'calc(100dvh - var(--app-shell-header-offset, 56px) - var(--mantine-spacing-sm) * 2)',
      minHeight: 480,
    };

const rangeId = (r: CashBookRange) => `${r.from}|${r.to}`;

const readMonths = (r: CashBookRange) =>
  Promise.all(monthKeysOfRange(r).map((key) => kind.bundle.loadPartition(key))).then((parts) =>
    parts.flat(),
  );

export function CashBookPage() {
  const { t } = useTranslation();
  const tr = useCallback(
    (key: string, options?: Record<string, unknown>) =>
      t(key as never, options as never) as unknown as string,
    [t],
  );
  const today = todayInVnDateString();
  const [range, setRange] = useState<CashBookRange>(() => cashBookPresetRange('thisMonth', today));

  const [pendingStart, setPendingStart] = useState<string | null>(null);
  const [rows, setRows] = useState<BookEntry[]>([]);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const rangeRef = useRef(range);
  useEffect(() => {
    rangeRef.current = range;
  }, [range]);
  const employees = useEmployeeStore((s) => s.items);

  const reload = useCallback(async () => {
    const r = rangeRef.current;
    try {
      const data = await readMonths(r);
      if (rangeId(rangeRef.current) !== rangeId(r)) return;
      setRows(data);
      setFailed(false);
    } catch {
      if (rangeId(rangeRef.current) === rangeId(r)) setFailed(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    readMonths(range)
      .then((data) => {
        if (cancelled) return;
        setRows(data);
        setFailed(false);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [range]);

  const goRange = useCallback((next: CashBookRange) => {
    if (rangeId(next) === rangeId(rangeRef.current)) return;

    setRows([]);
    setLoaded(false);
    setRange(next);
  }, []);

  const presets = useMemo(
    () =>
      PRESETS.map((p) => {
        const r = cashBookPresetRange(p, today);
        return {
          value: [r.from, r.to] as [string, string],
          label: tr(`common.datePreset.${p}`),
        };
      }),
    [today, tr],
  );

  const actorName = useCallback(
    (actor: string) => {
      const e = employees.find((x) => x.id === actor);
      return e?.name ?? actor;
    },
    [employees],
  );

  const { save, remove } = useBookWrites({
    kind,
    holds: (key) => monthKeysOfRange(rangeRef.current).includes(key),
    shows: (recordDate) => inRange(recordDate, rangeRef.current),
    setRows,
    reload,
  });

  const visible = sortBookRows(
    rows.filter((r) => isVisibleBookRow(r) && inRange(r.recordDate, range)),
  );
  const defaultDate = inRange(today, range) ? today : range.from;

  const exportRows = useCallback(
    (ordered: readonly BookEntry[]) => {
      try {
        const count = exportCashBookToExcel(ordered, {
          range,
          labels: {
            sheet: tr(`books.${kind.i18nPrefix}.title`),
            date: tr(`books.${kind.i18nPrefix}.columns.date`),
            description: tr(`books.${kind.i18nPrefix}.columns.description`),
            in: tr(`books.${kind.i18nPrefix}.columns.in`),
            out: tr(`books.${kind.i18nPrefix}.columns.out`),
            note: tr(`books.${kind.i18nPrefix}.columns.note`),
            total: tr('books.table.total'),
            balance: tr(`books.${kind.i18nPrefix}.balance`),
          },
        });
        logActivity('cashBook.export', undefined, { count, from: range.from, to: range.to });
      } catch {
        notifications.show({ color: 'red', message: tr('books.table.exportFailed') });
      }
    },
    [range, tr],
  );

  return (
    <Stack gap={isMobile ? 'md' : 'lg'} p="md" style={PAGE_BOX}>
      <Group gap="sm" wrap="nowrap">
        <ThemeIcon size={38} radius="md" variant="light" color="primary">
          <IconCash size={20} stroke={1.75} />
        </ThemeIcon>
        <Title order={2}>{tr(`books.${kind.i18nPrefix}.title`)}</Title>
      </Group>
      <Group gap="xs" align="flex-end" wrap="nowrap">
        <DatePickerField
          type="range"
          label={tr(`books.${kind.i18nPrefix}.rangeLabel`)}
          valueFormat="DD/MM/YYYY"
          value={pendingStart ? [pendingStart, null] : [range.from, range.to]}
          presets={presets}
          clearable={false}
          allowSingleDateInRange
          dropdownType={isMobile ? 'modal' : 'popover'}
          w={isMobile ? '100%' : 250}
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
      {failed ? (
        <Text c="red">{tr('books.table.loadFailed')}</Text>
      ) : (
        <BookTable
          kind={kind}
          rows={visible}
          defaultDate={defaultDate}
          canCreate={canCreate && !isMobile}
          canEdit={canEdit && !isMobile}
          canDelete={canDelete && !isMobile}
          onSave={save}
          onDelete={remove}
          actorName={actorName}
          loaded={loaded}
          boundedBody={!isMobile}
          toolbar={
            canExport
              ? (ordered) => (
                  <Button
                    size="xs"
                    variant="default"
                    leftSection={<IconDownload size={14} />}
                    disabled={ordered.length === 0}
                    onClick={() => exportRows(ordered)}
                  >
                    {tr('common.actions.exportExcel')}
                  </Button>
                )
              : undefined
          }
        />
      )}
    </Stack>
  );
}
