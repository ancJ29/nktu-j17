import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Modal,
  SegmentedControl,
  Stack,
  Table,
  Text,
  Textarea,
  ThemeIcon,
  Title,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconCalendarOff,
  IconDownload,
  IconChevronLeft,
  IconChevronRight,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useMediaQuery } from '@mantine/hooks';
import { logger } from '@credo/base-ui/utils';
import { DatePickerField } from '@/components/DatePickerField';
import { ROUTES } from '@/constants/routes';
import { EntityConflictError } from '@/stores/createEntityStore';
import { useCustomerStore } from '@/stores/useCustomerStore';
import { useDriverLeaveStore } from '@/stores/useDriverLeaveStore';
import { useEmployeeStore } from '@/stores/useEmployeeStore';
import { useTruckAssetStore } from '@/stores/useTruckAssetStore';
import { useShipmentTypeLabel } from '@/pages/transport-orders/shipmentType';
import { formatDate } from '@/utils/dateFormat';
import { perms, isDriverDepartment } from '@/utils/permission';
import {
  buildDayBoard,
  jobNote,
  defaultBoardDay,
  shiftDay,
  type BoardDriver,
  type BoardJob,
  type BoardLeave,
  type BoardRow,
} from './buildDayBoard';
import { buildWeekBoard, weekDays, weekStart } from './buildWeekBoard';
import { DriverWeekView } from './DriverWeekView';
import { exportDriverStatusToExcel } from './driverStatusExcel';
import { useDayBoardOrders } from './useDayBoardOrders';

const canEditLeave = perms.transportOrder.canEdit();

const canExport = perms.transportOrder.canExport();

type DayDate = string | null;

function useBoardDrivers(): BoardDriver[] {
  const employees = useEmployeeStore((s) => s.items);
  const trucks = useTruckAssetStore((s) => s.items);
  return useMemo(() => {
    const byId = new Map(trucks.filter((t) => !t.extra?.isDeleted).map((t) => [t.id, t]));
    const byDriver = new Map<string, (typeof trucks)[number]>();
    for (const t of byId.values()) if (t.extra?.driverId) byDriver.set(t.extra.driverId, t);
    return employees
      .filter((e) => e.isActive && !e.extra?.isDeleted && isDriverDepartment(e.department))
      .map((e): BoardDriver => {
        const truck = byId.get(e.extra?.truckAssetId ?? '') ?? byDriver.get(e.id);
        return {
          id: e.id,
          name: e.name,
          ...(truck
            ? { truckId: truck.id, truckCode: truck.code, truckPlate: truck.extra?.plateNumber }
            : {}),
        };
      });
  }, [employees, trucks]);
}

export function DriverStatusPage() {
  const { t } = useTranslation();
  const isPhone = useMediaQuery('(max-width: 767.98px)') ?? false;
  const shipmentLabel = useShipmentTypeLabel();

  const [day, setDay] = useState(() => defaultBoardDay());
  const [view, setView] = useState<'day' | 'week'>('day');

  const employeesInit = useEmployeeStore((s) => s.initialized);
  const loadEmployees = useEmployeeStore((s) => s.loadAll);
  const trucksInit = useTruckAssetStore((s) => s.initialized);
  const loadTrucks = useTruckAssetStore((s) => s.loadAll);
  const customers = useCustomerStore((s) => s.items);
  const customersInit = useCustomerStore((s) => s.initialized);
  const loadCustomers = useCustomerStore((s) => s.loadAll);
  const leaves = useDriverLeaveStore((s) => s.items);
  const leavesInit = useDriverLeaveStore((s) => s.initialized);
  const loadLeaves = useDriverLeaveStore((s) => s.loadAll);
  const createLeave = useDriverLeaveStore((s) => s.createSafely);
  const deleteLeave = useDriverLeaveStore((s) => s.deleteSafely);

  useEffect(() => {
    if (!employeesInit) void loadEmployees();
    if (!trucksInit) void loadTrucks();
    if (!customersInit) void loadCustomers();
    if (!leavesInit) void loadLeaves();
  }, [
    employeesInit,
    loadEmployees,
    trucksInit,
    loadTrucks,
    customersInit,
    loadCustomers,
    leavesInit,
    loadLeaves,
  ]);

  const drivers = useBoardDrivers();
  const { orders, loading, failed, reload } = useDayBoardOrders(weekStart(day));

  const customerLabel = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of customers) {
      const label = c.extra?.shortName?.trim() || c.name?.trim();
      if (c.code && label) map.set(c.code, label);
    }
    return (code: string) => map.get(code);
  }, [customers]);

  const board = useMemo(
    () =>
      buildDayBoard({
        day,
        orders: orders ?? [],
        drivers,
        leaves,
        customerLabel,
        shipmentLabel,
      }),
    [day, orders, drivers, leaves, customerLabel, shipmentLabel],
  );

  const week = useMemo(
    () =>
      view === 'week'
        ? buildWeekBoard({
            day,
            orders: orders ?? [],
            drivers,
            leaves,
            customerLabel,
            shipmentLabel,
          })
        : null,
    [view, day, orders, drivers, leaves, customerLabel, shipmentLabel],
  );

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
      free: t('driverStatus.free'),
      hired: t('driverStatus.hired'),
      containers: (count: number) => t('driverStatus.containers', { count }),
    };
    try {
      if (week) exportDriverStatusToExcel(week.days, week.boards, labels);
      else exportDriverStatusToExcel([day], [board], labels);
    } catch (err) {
      logger.error('Driver status export failed:', err);
      notifications.show({ color: 'red', message: t('driverStatus.exportError') });
    }
  }, [t, week, day, board]);

  const [adding, setAdding] = useState<BoardDriver | null>(null);
  const [removing, setRemoving] = useState<{ driver?: BoardDriver; leave: BoardLeave } | null>(
    null,
  );
  const [from, setFrom] = useState<DayDate>(day);
  const [to, setTo] = useState<DayDate>(day);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const openAdd = useCallback(
    (driver: BoardDriver) => {
      setFrom(day);
      setTo(day);
      setNote('');
      setAdding(driver);
    },
    [day],
  );

  const fail = useCallback(
    (
      err: unknown,
      key: 'driverStatus.notifications.leaveError' | 'driverStatus.notifications.leaveRemoveError',
    ) => {
      logger.error('Driver leave write failed:', err);
      if (err instanceof EntityConflictError) {
        notifications.show({
          color: 'yellow',
          title: t('common.conflict.title'),
          message: t('common.conflict.message'),
          autoClose: 8000,
        });
      } else {
        notifications.show({ color: 'red', message: t(key) });
      }
    },
    [t],
  );

  const saveLeave = useCallback(async () => {
    if (!adding || !from || !to || to < from) return;
    setSaving(true);
    try {
      await createLeave({
        patch: {
          driverId: adding.id,
          driverName: adding.name,
          fromDate: from,
          toDate: to,
          note: note.trim(),
        },
      });
      notifications.show({ color: 'green', message: t('driverStatus.notifications.leaveSaved') });
      setAdding(null);
    } catch (err) {
      fail(err, 'driverStatus.notifications.leaveError');
    } finally {
      setSaving(false);
    }
  }, [adding, from, to, note, createLeave, t, fail]);

  const removeLeave = useCallback(async () => {
    if (!removing) return;
    const stored = leaves.find((l) => l.id === removing.leave.id);
    if (!stored) {
      setRemoving(null);
      return;
    }
    setSaving(true);
    try {
      await deleteLeave({ id: stored.id, version: stored.version });
      notifications.show({ color: 'green', message: t('driverStatus.notifications.leaveRemoved') });
      setRemoving(null);
    } catch (err) {
      fail(err, 'driverStatus.notifications.leaveRemoveError');
    } finally {
      setSaving(false);
    }
  }, [removing, leaves, deleteLeave, t, fail]);

  const dayLabel = formatDate(`${day}T12:00:00+07:00`);
  const days = weekDays(day);
  const weekLabel = t('driverStatus.week.range', {
    from: formatDate(`${days[0]}T12:00:00+07:00`),
    to: formatDate(`${days[6]}T12:00:00+07:00`),
  });
  const c = board.counts;
  const skipped = week ? week.skipped : board.skipped;
  const rowCount = week ? week.rows.length : board.rows.length;
  const step = view === 'week' ? 7 : 1;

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
            disabled={loading || failed || rowCount === 0}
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

      {view === 'day' && (
        <Group gap="xs" data-testid="board-summary">
          <Badge variant="light" color="blue">
            {t('driverStatus.summary.working', { count: c.working })}
          </Badge>
          <Badge variant="light" color="orange">
            {t('driverStatus.summary.onLeave', { count: c.onLeave })}
          </Badge>
          <Badge variant="light" color="gray">
            {t('driverStatus.summary.free', { count: c.free })}
          </Badge>
          {c.hired > 0 && (
            <Badge variant="light" color="grape">
              {t('driverStatus.summary.hired', { count: c.hired })}
            </Badge>
          )}
          {c.clash > 0 && (
            <Badge variant="light" color="red">
              {t('driverStatus.summary.clash', { count: c.clash })}
            </Badge>
          )}
        </Group>
      )}

      {failed && (
        <Alert color="red" icon={<IconAlertTriangle size={16} />}>
          <Group justify="space-between">
            <Text size="sm">{t('driverStatus.loadError')}</Text>
            <Button size="xs" variant="default" onClick={reload}>
              {t('driverStatus.retry')}
            </Button>
          </Group>
        </Alert>
      )}
      {skipped > 0 && (
        <Alert color="yellow" icon={<IconAlertTriangle size={16} />}>
          {t('driverStatus.skipped', { count: skipped })}
        </Alert>
      )}
      {loading && !failed && <Loader size="sm" />}
      {!loading && rowCount === 0 && (
        <Text c="dimmed" ta="center" py="xl">
          {t('driverStatus.empty')}
        </Text>
      )}

      {week ? (
        <DriverWeekView
          week={week}
          isPhone={isPhone}
          onOpenDay={(d) => {
            setDay(d);
            setView('day');
          }}
        />
      ) : isPhone ? (
        <Stack gap="sm">
          {board.rows.map((row, i) => (
            <BoardCard key={row.key} row={row} n={i + 1} onAdd={openAdd} onRemove={setRemoving} />
          ))}
        </Stack>
      ) : (
        <Table withTableBorder withColumnBorders verticalSpacing="xs" data-testid="board-table">
          <Table.Thead>
            <Table.Tr>
              <Table.Th w={48}>{t('driverStatus.columns.index')}</Table.Th>
              <Table.Th>{t('driverStatus.columns.truck')}</Table.Th>
              <Table.Th>{t('driverStatus.columns.driver')}</Table.Th>
              <Table.Th>{t('driverStatus.columns.customer')}</Table.Th>
              <Table.Th>{t('driverStatus.columns.shipmentType')}</Table.Th>
              <Table.Th>{t('driverStatus.columns.pickup')}</Table.Th>
              <Table.Th>{t('driverStatus.columns.delivery')}</Table.Th>
              <Table.Th>{t('driverStatus.columns.note')}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {board.rows.map((row, i) => (
              <BoardTableRow
                key={row.key}
                row={row}
                n={i + 1}
                onAdd={openAdd}
                onRemove={setRemoving}
              />
            ))}
          </Table.Tbody>
        </Table>
      )}

      <Modal
        opened={adding !== null}
        onClose={() => setAdding(null)}
        title={t('driverStatus.leave.addTitle', { name: adding?.name ?? '' })}
      >
        <Stack gap="sm">
          <DatePickerField
            label={t('driverStatus.leave.from')}
            data-testid="leave-from"
            clearable={false}
            value={from}
            onChange={setFrom}
          />
          <DatePickerField
            label={t('driverStatus.leave.to')}
            data-testid="leave-to"
            clearable={false}
            minDate={from ?? undefined}
            value={to}
            onChange={setTo}
          />
          <Textarea
            label={t('driverStatus.leave.note')}
            data-testid="leave-note"
            autosize
            minRows={2}
            value={note}
            onChange={(e) => setNote(e.currentTarget.value)}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setAdding(null)}>
              {t('common.actions.cancel')}
            </Button>
            <Button
              data-testid="leave-save"
              loading={saving}
              disabled={!from || !to || to < from}
              onClick={() => void saveLeave()}
            >
              {t('driverStatus.leave.save')}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={removing !== null}
        onClose={() => setRemoving(null)}
        title={t('driverStatus.leave.removeTitle')}
      >
        <Stack gap="sm">
          <Text size="sm">
            {removing
              ? t('driverStatus.leave.removeBody', {
                  name: removing.driver?.name ?? '',
                  from: formatDate(`${removing.leave.fromDate}T12:00:00+07:00`),
                  to: formatDate(`${removing.leave.toDate}T12:00:00+07:00`),
                })
              : ''}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setRemoving(null)}>
              {t('common.actions.cancel')}
            </Button>
            <Button
              color="red"
              data-testid="leave-remove-confirm"
              loading={saving}
              onClick={() => void removeLeave()}
            >
              {t('driverStatus.leave.remove')}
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

type RowProps = {
  row: BoardRow;
  n: number;
  onAdd: (driver: BoardDriver) => void;
  onRemove: (target: { driver?: BoardDriver; leave: BoardLeave }) => void;
};

function useRowWords() {
  const { t } = useTranslation();
  const leaveRange = (l: BoardLeave) =>
    l.fromDate === l.toDate
      ? t('driverStatus.leave.label')
      : t('driverStatus.leave.labelRange', {
          from: formatDate(`${l.fromDate}T12:00:00+07:00`),
          to: formatDate(`${l.toDate}T12:00:00+07:00`),
        });
  const noteOf = (job: BoardJob) =>
    jobNote(job, {
      containers: (count) => t('driverStatus.containers', { count }),
      hired: t('driverStatus.hired'),
    });
  return { t, leaveRange, noteOf };
}

function truckText(row: BoardRow, job?: BoardJob): string {
  if (row.driver?.truckCode || row.driver?.truckPlate) {
    return [row.driver.truckCode, row.driver.truckPlate].filter(Boolean).join(' · ');
  }
  return job?.plate ?? '';
}

function driverText(row: BoardRow, job?: BoardJob): string {
  return row.driver?.name ?? job?.driverName ?? '';
}

function OrderLink({ job }: { job: BoardJob }) {
  const { t } = useTranslation();
  return (
    <Tooltip label={t('driverStatus.openOrder', { number: job.orderNumber })} withArrow>
      <Text
        component={Link}
        to={ROUTES.TRANSPORT_ORDERS.DETAIL.replace(':id', job.orderId)}
        size="sm"
        c="blue"
        td="none"
        fw={500}
      >
        {job.customer || job.orderNumber}
      </Text>
    </Tooltip>
  );
}

function ClashBadge({ size }: { size: 'xs' | 'sm' }) {
  const { t } = useTranslation();
  return (
    <Tooltip label={t('driverStatus.leave.clash')} withArrow>
      <Badge
        size={size}
        color="red"
        variant="light"
        leftSection={<IconAlertTriangle size={10} />}
        data-testid="clash-badge"
      >
        {t('driverStatus.leave.clashShort')}
      </Badge>
    </Tooltip>
  );
}

function stateColor(row: BoardRow): string | undefined {
  return row.state === 'clash'
    ? 'var(--mantine-color-red-0)'
    : row.state === 'leave'
      ? 'var(--mantine-color-orange-0)'
      : undefined;
}

export function BoardTableRow({ row, n, onAdd, onRemove }: RowProps) {
  const { t, leaveRange, noteOf } = useRowWords();
  const lines: Array<
    { kind: 'job'; job: BoardJob } | { kind: 'leave'; leave: BoardLeave } | { kind: 'free' }
  > = [
    ...row.leaves.map((leave) => ({ kind: 'leave' as const, leave })),
    ...row.jobs.map((job) => ({ kind: 'job' as const, job })),
  ];
  if (lines.length === 0) lines.push({ kind: 'free' });
  const span = lines.length;
  const bg = stateColor(row);

  return (
    <Fragment>
      {lines.map((line, i) => (
        <Table.Tr
          key={line.kind === 'job' ? line.job.key : line.kind === 'leave' ? line.leave.id : 'free'}
          data-testid={`board-row-${row.key}`}
          data-state={row.state}
          style={{ background: bg }}
        >
          {i === 0 && (
            <>
              <Table.Td rowSpan={span}>{n}</Table.Td>
              <Table.Td rowSpan={span}>{truckText(row, row.jobs[0])}</Table.Td>
              <Table.Td rowSpan={span}>
                <Text size="sm" fw={500}>
                  {driverText(row, row.jobs[0])}
                </Text>
                {row.state === 'clash' && <ClashBadge size="xs" />}
              </Table.Td>
            </>
          )}
          {line.kind === 'job' && (
            <>
              <Table.Td>
                <OrderLink job={line.job} />
              </Table.Td>
              <Table.Td>{line.job.shipmentType}</Table.Td>
              <Table.Td>{line.job.pickup}</Table.Td>
              <Table.Td>{line.job.delivery}</Table.Td>
              <Table.Td>{noteOf(line.job)}</Table.Td>
            </>
          )}
          {line.kind === 'leave' && (
            <Table.Td colSpan={5}>
              <Group gap="xs" justify="space-between" wrap="nowrap">
                <Group gap="xs">
                  <Badge
                    color="orange"
                    variant="filled"
                    leftSection={<IconCalendarOff size={12} />}
                  >
                    {leaveRange(line.leave)}
                  </Badge>
                  {line.leave.note && <Text size="sm">{line.leave.note}</Text>}
                </Group>
                {canEditLeave && (
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    color="red"
                    leftSection={<IconTrash size={12} />}
                    data-testid={`leave-remove-${row.driver?.id}`}
                    onClick={() => onRemove({ driver: row.driver, leave: line.leave })}
                  >
                    {t('driverStatus.leave.remove')}
                  </Button>
                )}
              </Group>
            </Table.Td>
          )}
          {line.kind === 'free' && (
            <Table.Td colSpan={5}>
              <Group gap="xs" justify="space-between" wrap="nowrap">
                <Text size="sm" c="dimmed">
                  {t('driverStatus.free')}
                </Text>
                {canEditLeave && row.driver && (
                  <Button
                    size="compact-xs"
                    variant="light"
                    color="orange"
                    data-testid={`leave-add-${row.driver.id}`}
                    onClick={() => onAdd(row.driver!)}
                  >
                    {t('driverStatus.leave.add')}
                  </Button>
                )}
              </Group>
            </Table.Td>
          )}
        </Table.Tr>
      ))}
    </Fragment>
  );
}

export function BoardCard({ row, n, onAdd, onRemove }: RowProps) {
  const { t, leaveRange, noteOf } = useRowWords();
  return (
    <Card
      withBorder
      padding="sm"
      radius="md"
      data-testid={`board-card-${row.key}`}
      data-state={row.state}
      style={{ background: stateColor(row) }}
    >
      <Group justify="space-between" wrap="nowrap" mb={4}>
        <Text fw={600}>
          {n}. {driverText(row, row.jobs[0])}
        </Text>
        <Text size="xs" c="dimmed">
          {truckText(row, row.jobs[0])}
        </Text>
      </Group>
      <Stack gap={6}>
        {row.state === 'clash' && <ClashBadge size="sm" />}
        {row.leaves.map((leave) => (
          <Group key={leave.id} justify="space-between" wrap="nowrap">
            <Group gap="xs">
              <Badge color="orange" variant="filled" leftSection={<IconCalendarOff size={12} />}>
                {leaveRange(leave)}
              </Badge>
              {leave.note && <Text size="sm">{leave.note}</Text>}
            </Group>
            {canEditLeave && (
              <ActionIcon
                variant="subtle"
                color="red"
                aria-label={t('driverStatus.leave.remove')}
                data-testid={`leave-remove-${row.driver?.id}`}
                onClick={() => onRemove({ driver: row.driver, leave })}
              >
                <IconTrash size={16} />
              </ActionIcon>
            )}
          </Group>
        ))}
        {row.jobs.map((job) => (
          <Stack key={job.key} gap={0}>
            <Group gap="xs">
              <OrderLink job={job} />
              <Badge size="xs" variant="light">
                {job.shipmentType}
              </Badge>
              {noteOf(job) && (
                <Text size="xs" c="dimmed">
                  {noteOf(job)}
                </Text>
              )}
            </Group>
            <Text size="sm">
              {job.pickup} → {job.delivery}
            </Text>
          </Stack>
        ))}
        {row.state === 'free' && (
          <Group justify="space-between">
            <Text size="sm" c="dimmed">
              {t('driverStatus.free')}
            </Text>
            {canEditLeave && row.driver && (
              <Button
                size="compact-xs"
                variant="light"
                color="orange"
                data-testid={`leave-add-${row.driver.id}`}
                onClick={() => onAdd(row.driver!)}
              >
                {t('driverStatus.leave.add')}
              </Button>
            )}
          </Group>
        )}
      </Stack>
    </Card>
  );
}
