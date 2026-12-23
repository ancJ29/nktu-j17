import {
  ActionIcon,
  Alert,
  Button,
  Group,
  Loader,
  Modal,
  SegmentedControl,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconPlus,
  IconUsers,
} from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '@mantine/hooks';
import { logger } from '@credo/base-ui/utils';
import { DatePickerField } from '@/components/DatePickerField';
import { useEmployeeStore } from '@/stores/useEmployeeStore';
import { useTruckAssetStore } from '@/stores/useTruckAssetStore';
import { formatDate } from '@/utils/dateFormat';
import { isAssignableDriver, perms } from '@/utils/permission';
import {
  buildDaySheet,
  canCopyOnto,
  copyFromDay,
  defaultBoardDay,
  driverOptions,
  fillFromTrucks,
  isUntouched,
  lastDayWithLines,
  monthKeyOf,
  monthsToRead,
  moveOrders,
  orderAfter,
  shiftDay,
  recentValues,
  suggestionsFor,
  truckOptions,
  type SheetLine,
  type TruckDriver,
} from './buildDaySheet';
import { buildWeekBoard, weekDays } from './buildWeekBoard';
import { DaySheetCards, DaySheetTable, type SheetEditor } from './DaySheetTable';
import { DriverWeekView } from './DriverWeekView';
import { exportDriverStatusToExcel } from './driverStatusExcel';
import { useDriverSheet } from './useDriverSheet';

const canEdit = perms.transportOrder.canEdit();

const canExport = perms.transportOrder.canExport();

export function DriverStatusPage() {
  const { t } = useTranslation();
  const isPhone = useMediaQuery('(max-width: 767.98px)') ?? false;

  const [day, setDay] = useState(() => defaultBoardDay());
  const [view, setView] = useState<'day' | 'week'>('day');

  const days = weekDays(day);
  const months = useMemo(
    () => (view === 'week' ? monthsToRead(days[0], days[6]) : monthsToRead(day, day)),

    [view, day],
  );
  const sheet = useDriverSheet(months);
  const { rows } = sheet;

  const lines = useMemo(() => buildDaySheet(rows, day), [rows, day]);
  const week = useMemo(
    () => (view === 'week' ? buildWeekBoard(rows, day) : null),
    [rows, day, view],
  );

  const trucks = useTruckAssetStore((st) => st.items);
  const trucksReady = useTruckAssetStore((st) => st.initialized);
  const loadTrucks = useTruckAssetStore((st) => st.loadAll);
  const employees = useEmployeeStore((st) => st.items);
  const loadEmployees = useEmployeeStore((st) => st.loadAll);
  useEffect(() => {
    void loadTrucks();
    void loadEmployees();
  }, [loadTrucks, loadEmployees]);

  const suggestions = useMemo(() => {
    return {
      note: suggestionsFor(rows, 'note'),
      customer: recentValues(rows, 'customer'),
      pickup: recentValues(rows, 'pickup'),
      delivery: recentValues(rows, 'delivery'),
      truck: truckOptions(trucks, rows),
      driver: driverOptions(
        employees.filter(isAssignableDriver).map((e) => e.name),
        rows,
      ),
    };
  }, [rows, trucks, employees]);
  const driverOfTruck = useCallback(
    (plate: string) => fillFromTrucks(trucks).find((l) => l.truck === plate)?.driver ?? '',
    [trucks],
  );

  const stampOf = useCallback(
    (id: string) => {
      const row = rows.find((r) => r.id === id);
      if (!row) return '';
      const e = row.extra;
      return [
        t('driverStatus.hover.createdBy', { name: e.createdByName || e.createdBy }),
        e.updatedBy
          ? t('driverStatus.hover.updatedBy', { name: e.updatedByName || e.updatedBy })
          : '',
      ]
        .filter(Boolean)
        .join(' · ');
    },
    [rows, t],
  );

  const [toDelete, setToDelete] = useState<SheetLine | null>(null);
  const [deleting, setDeleting] = useState(false);

  const editor: SheetEditor = {
    day,
    epoch: sheet.epoch,
    stamp: stampOf,
    driverOfTruck,
    change: (id, change) => void sheet.changeLine(day, id, change),
    insertBelow: (index) => void sheet.addLine(day, orderAfter(lines, index)),
    move: (index, dir) => {
      const places = moveOrders(lines, index, dir);
      if (places.length > 0) void sheet.placeLines(day, places);
    },

    remove: (line) => (isUntouched(line) ? void sheet.removeLine(day, line.id) : setToDelete(line)),
  };

  const fillDay = useCallback(
    () => void sheet.setDayLines(day, fillFromTrucks(trucks), 'empty'),
    [sheet, trucks, day],
  );

  const confirmDelete = useCallback(async () => {
    if (!toDelete) return;
    setDeleting(true);
    const ok = await sheet.removeLine(day, toDelete.id);
    setDeleting(false);
    if (ok) setToDelete(null);
  }, [toDelete, sheet, day]);

  const { peekMonth } = sheet;
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyFrom, setCopyFrom] = useState(day);
  const [preview, setPreview] = useState<{ from: string; lines: TruckDriver[] } | null>(null);
  const [copying, setCopying] = useState(false);
  useEffect(() => {
    if (!copyOpen) return;
    let cancelled = false;
    (async () => {
      try {
        const monthRows = await peekMonth(monthKeyOf(copyFrom));
        if (!cancelled) setPreview({ from: copyFrom, lines: copyFromDay(monthRows, copyFrom) });
      } catch (err) {
        logger.error('Driver status copy read failed:', err);
        if (!cancelled) setPreview({ from: copyFrom, lines: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [copyOpen, copyFrom, peekMonth]);
  const openCopy = () => {
    setCopyFrom(lastDayWithLines(rows, day) ?? shiftDay(day, -1));
    setCopyOpen(true);
  };
  const copyLines = preview?.from === copyFrom ? preview.lines : null;
  const confirmCopy = async () => {
    if (!copyLines || copyLines.length === 0) return;
    setCopying(true);
    const result = await sheet.setDayLines(day, copyLines, 'untouched');
    setCopying(false);
    if (result === 'done') {
      notifications.show({
        message: t('driverStatus.notifications.copied', {
          count: copyLines.length,
          from: formatDate(`${copyFrom}T12:00:00+07:00`),
        }),
      });
    } else if (result === 'skipped') {
      notifications.show({ message: t('driverStatus.copy.skipped') });
    }
    if (result !== 'failed') setCopyOpen(false);
  };

  const exportExcel = useCallback(() => {
    const labels = {
      columns: [
        'index',
        'date',
        'truck',
        'driver',
        'customer',
        'shipmentType',
        'pickup',
        'delivery',
        'note',
      ].map((k) => t(`driverStatus.excelColumns.${k}` as 'driverStatus.excelColumns.index')),
      leave: t('driverStatus.leave.label'),
      shipment: { in: t('driverStatus.shipment.in'), out: t('driverStatus.shipment.out') },
    };
    try {
      if (week) exportDriverStatusToExcel(week.days, week.sheets, labels);
      else exportDriverStatusToExcel([day], [lines], labels);
    } catch (err) {
      logger.error('Driver status export failed:', err);
      notifications.show({ color: 'red', message: t('driverStatus.exportError') });
    }
  }, [t, week, day, lines]);

  const dayLabel = formatDate(`${day}T12:00:00+07:00`);
  const weekLabel = t('driverStatus.week.range', {
    from: formatDate(`${days[0]}T12:00:00+07:00`),
    to: formatDate(`${days[6]}T12:00:00+07:00`),
  });
  const rowCount = week ? week.rows.length : lines.length;
  const step = view === 'week' ? 7 : 1;
  const loading = !sheet.loaded && !sheet.failed;

  return (
    <Stack gap="md" data-testid="driver-status-page">
      <Group gap="sm" align="center" wrap="nowrap">
        <ThemeIcon variant="light" size="lg" radius="md">
          <IconUsers size={18} />
        </ThemeIcon>
        <Title order={3}>{t('driverStatus.title')}</Title>
      </Group>

      <Group gap="xs" align="flex-end">
        <SegmentedControl
          data-testid="board-view"
          aria-label={t('driverStatus.view.label')}
          value={view}
          onChange={(v) => setView(v as 'day' | 'week')}
          data={[
            { value: 'day', label: t('driverStatus.view.day') },
            { value: 'week', label: t('driverStatus.view.week') },
          ]}
        />
        <ActionIcon
          variant="default"
          size="lg"
          aria-label={t(
            view === 'week' ? 'driverStatus.week.previous' : 'driverStatus.day.previous',
          )}
          onClick={() => setDay((d) => shiftDay(d, -step))}
        >
          <IconChevronLeft size={16} />
        </ActionIcon>
        <DatePickerField
          aria-label={t('driverStatus.day.label')}
          data-testid="board-day"
          clearable={false}
          value={day}
          onChange={(v) => v && setDay(v)}
          w={150}
        />
        <ActionIcon
          variant="default"
          size="lg"
          aria-label={t(view === 'week' ? 'driverStatus.week.next' : 'driverStatus.day.next')}
          onClick={() => setDay((d) => shiftDay(d, step))}
        >
          <IconChevronRight size={16} />
        </ActionIcon>
        <Button variant="default" onClick={() => setDay(defaultBoardDay())}>
          {t(view === 'week' ? 'driverStatus.week.current' : 'driverStatus.day.today')}
        </Button>
        {!isPhone && canExport && (
          <Button
            variant="default"
            leftSection={<IconDownload size={14} />}
            disabled={loading || sheet.failed || rowCount === 0}
            onClick={exportExcel}
            data-testid="board-export"
          >
            {t('common.actions.exportExcel')}
          </Button>
        )}
      </Group>

      {view === 'week' && (
        <Text size="sm" fw={500} data-testid="week-range">
          {weekLabel}
        </Text>
      )}

      {sheet.failed && (
        <Alert color="red" icon={<IconAlertTriangle size={16} />}>
          <Group justify="space-between">
            <Text size="sm">{t('driverStatus.loadError')}</Text>
            <Button size="xs" variant="default" onClick={sheet.retry}>
              {t('driverStatus.retry')}
            </Button>
          </Group>
        </Alert>
      )}
      {loading && <Loader size="sm" />}

      {week ? (
        <>
          {sheet.loaded && rowCount === 0 && (
            <Text c="dimmed" ta="center" py="xl">
              {t('driverStatus.emptyWeek')}
            </Text>
          )}
          <DriverWeekView
            week={week}
            isPhone={isPhone}
            onOpenDay={(d) => {
              setDay(d);
              setView('day');
            }}
          />
        </>
      ) : (
        <>
          {sheet.loaded && lines.length === 0 && !sheet.filling && (
            <Stack gap="xs" align="center" py="md">
              <Text c="dimmed" ta="center">
                {t('driverStatus.empty')}
              </Text>
              {!isPhone && canEdit && (
                <Group gap="xs" justify="center">
                  <Button data-testid="sheet-fill" disabled={!trucksReady} onClick={fillDay}>
                    {t('driverStatus.actions.fill')}
                  </Button>
                  <Button variant="default" data-testid="sheet-copy" onClick={openCopy}>
                    {t('driverStatus.actions.copyFrom')}
                  </Button>
                </Group>
              )}
            </Stack>
          )}
          {sheet.filling && (
            <Text c="dimmed" ta="center" py="md" data-testid="sheet-filling">
              {t('driverStatus.filling')}
            </Text>
          )}
          {isPhone ? (
            <DaySheetCards lines={lines} />
          ) : (
            lines.length > 0 && (
              <DaySheetTable
                lines={lines}
                suggestions={suggestions}
                editor={editor}
                canEdit={canEdit}
              />
            )
          )}
          {!isPhone && canEdit && sheet.loaded && (
            <Group gap="xs">
              <Button
                leftSection={<IconPlus size={14} />}
                data-testid="sheet-add"
                onClick={() => void sheet.addLine(day, orderAfter(lines, null))}
              >
                {t('driverStatus.actions.add')}
              </Button>
              {lines.length > 0 && canCopyOnto(lines) && (
                <Button variant="default" data-testid="sheet-copy" onClick={openCopy}>
                  {t('driverStatus.actions.copyFrom')}
                </Button>
              )}
            </Group>
          )}
        </>
      )}

      <Modal
        opened={copyOpen}
        onClose={() => setCopyOpen(false)}
        title={t('driverStatus.copy.title')}
      >
        <Stack gap="sm">
          <DatePickerField
            aria-label={t('driverStatus.copy.pick')}
            data-testid="copy-day"
            clearable={false}
            value={copyFrom}
            onChange={(v) => v && setCopyFrom(v)}
          />
          <Text size="sm" data-testid="copy-count">
            {copyLines === null
              ? t('driverStatus.copy.loading')
              : copyLines.length === 0
                ? t('driverStatus.copy.none')
                : t('driverStatus.copy.count', { count: copyLines.length })}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setCopyOpen(false)}>
              {t('common.actions.cancel')}
            </Button>
            <Button
              data-testid="copy-confirm"
              loading={copying}
              disabled={!copyLines || copyLines.length === 0 || copyFrom === day}
              onClick={() => void confirmCopy()}
            >
              {t('driverStatus.copy.confirm')}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={toDelete !== null}
        onClose={() => setToDelete(null)}
        title={t('driverStatus.delete.title')}
      >
        <Stack gap="sm">
          <Text size="sm">
            {t('driverStatus.delete.body', {
              name:
                [toDelete?.truck, toDelete?.driver].filter(Boolean).join(' · ') ||
                `#${toDelete?.stt ?? ''}`,
            })}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setToDelete(null)}>
              {t('common.actions.cancel')}
            </Button>
            <Button
              color="red"
              data-testid="sheet-delete-confirm"
              loading={deleting}
              onClick={() => void confirmDelete()}
            >
              {t('driverStatus.delete.confirm')}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Text size="xs" c="dimmed">
        {view === 'week' ? weekLabel : dayLabel}
      </Text>
    </Stack>
  );
}
