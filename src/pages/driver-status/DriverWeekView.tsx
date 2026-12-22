import { Badge, Card, Group, Stack, Table, Text, UnstyledButton } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { WeekBoard, WeekCell, WeekRow } from './buildWeekBoard';

const DOW_KEYS = [
  'driverStatus.week.dow.mon',
  'driverStatus.week.dow.tue',
  'driverStatus.week.dow.wed',
  'driverStatus.week.dow.thu',
  'driverStatus.week.dow.fri',
  'driverStatus.week.dow.sat',
  'driverStatus.week.dow.sun',
] as const;

const shortDate = (day: string) => day.slice(8, 10) + '/' + day.slice(5, 7);

const cellBg = (state: WeekCell['state']): string | undefined =>
  state === 'clash'
    ? 'var(--mantine-color-red-0)'
    : state === 'leave'
      ? 'var(--mantine-color-orange-0)'
      : undefined;

function useWeekWords() {
  const { t } = useTranslation();
  const cellText = (cell: WeekCell) =>
    cell.jobs > 0
      ? t('driverStatus.week.jobs', { count: cell.jobs })
      : cell.state === 'leave'
        ? t('driverStatus.leave.label')
        : t('driverStatus.free');
  const rowName = (row: WeekRow) =>
    row.kind === 'hired'
      ? t('driverStatus.hired')
      : row.kind === 'unlisted'
        ? t('driverStatus.week.unlisted')
        : (row.driver?.name ?? '');
  const truckOf = (row: WeekRow) =>
    row.driver ? [row.driver.truckCode, row.driver.truckPlate].filter(Boolean).join(' · ') : '';
  return { t, cellText, rowName, truckOf };
}

type Props = {
  week: WeekBoard;
  isPhone: boolean;
  onOpenDay: (day: string) => void;
};

export function DriverWeekView({ week, isPhone, onOpenDay }: Props) {
  return isPhone ? (
    <Stack gap="sm">
      {week.rows.map((row, i) => (
        <WeekCard key={row.key} row={row} n={i + 1} onOpenDay={onOpenDay} />
      ))}
    </Stack>
  ) : (
    <WeekTable week={week} onOpenDay={onOpenDay} />
  );
}

function WeekTable({ week, onOpenDay }: Omit<Props, 'isPhone'>) {
  const { t, cellText, rowName, truckOf } = useWeekWords();
  return (
    <Table withTableBorder withColumnBorders verticalSpacing="xs" data-testid="week-table">
      <Table.Thead>
        <Table.Tr>
          <Table.Th w={48}>{t('driverStatus.columns.index')}</Table.Th>
          <Table.Th>{t('driverStatus.columns.driver')}</Table.Th>
          {week.days.map((day, d) => (
            <Table.Th key={day} ta="center" data-testid={`week-head-${day}`}>
              {t(DOW_KEYS[d])}
              <Text size="xs" c="dimmed" fw={400}>
                {shortDate(day)}
              </Text>
            </Table.Th>
          ))}
          <Table.Th ta="center">{t('driverStatus.week.totals.jobDays')}</Table.Th>
          <Table.Th ta="center">{t('driverStatus.week.totals.leaveDays')}</Table.Th>
          <Table.Th ta="center">{t('driverStatus.week.totals.jobs')}</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {week.rows.map((row, i) => (
          <Table.Tr key={row.key} data-testid={`week-row-${row.key}`}>
            <Table.Td>{i + 1}</Table.Td>
            <Table.Td>
              <Text size="sm" fw={500}>
                {rowName(row)}
              </Text>
              <Text size="xs" c="dimmed">
                {truckOf(row)}
              </Text>
            </Table.Td>
            {row.cells.map((cell) => (
              <Table.Td
                key={cell.day}
                p={0}
                style={{ background: cellBg(cell.state) }}
                data-testid={`week-cell-${row.key}-${cell.day}`}
                data-state={cell.state}
                data-jobs={cell.jobs}
              >
                <UnstyledButton
                  w="100%"
                  p="xs"
                  ta="center"
                  aria-label={`${rowName(row)} ${shortDate(cell.day)}: ${cellText(cell)}`}
                  onClick={() => onOpenDay(cell.day)}
                >
                  <Text size="sm" c={cell.state === 'free' ? 'dimmed' : undefined}>
                    {cellText(cell)}
                  </Text>
                  {cell.state === 'clash' && (
                    <Text size="xs" c="red" fw={600}>
                      {t('driverStatus.leave.clashShort')}
                    </Text>
                  )}
                </UnstyledButton>
              </Table.Td>
            ))}
            <Table.Td ta="center" data-testid={`week-total-jobDays-${row.key}`}>
              {row.totals.jobDays}
            </Table.Td>
            <Table.Td ta="center" data-testid={`week-total-leaveDays-${row.key}`}>
              {row.totals.leaveDays}
            </Table.Td>
            <Table.Td ta="center" data-testid={`week-total-jobs-${row.key}`}>
              {row.totals.jobs}
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}

const chipColor = (state: WeekCell['state']) =>
  state === 'clash' ? 'red' : state === 'leave' ? 'orange' : state === 'job' ? 'blue' : 'gray';

export function WeekCard({
  row,
  n,
  onOpenDay,
}: {
  row: WeekRow;
  n: number;
  onOpenDay: (day: string) => void;
}) {
  const { t, rowName, truckOf } = useWeekWords();
  return (
    <Card withBorder padding="sm" radius="md" data-testid={`week-card-${row.key}`}>
      <Group justify="space-between" wrap="nowrap" mb={6}>
        <Text fw={600}>
          {n}. {rowName(row)}
        </Text>
        <Text size="xs" c="dimmed">
          {truckOf(row)}
        </Text>
      </Group>
      <Group gap={4} wrap="nowrap" justify="space-between">
        {row.cells.map((cell, d) => (
          <UnstyledButton
            key={cell.day}
            onClick={() => onOpenDay(cell.day)}
            data-testid={`week-chip-${row.key}-${cell.day}`}
            data-state={cell.state}
            data-jobs={cell.jobs}
            aria-label={`${rowName(row)} ${shortDate(cell.day)}`}
            style={{ flex: 1, minWidth: 0 }}
          >
            <Stack gap={2} align="center">
              <Text size="10px" c="dimmed">
                {t(DOW_KEYS[d])}
              </Text>
              <Badge
                variant={cell.state === 'free' ? 'outline' : 'light'}
                color={chipColor(cell.state)}
                size="md"
                px={4}
                w="100%"
              >
                {cell.jobs > 0
                  ? cell.jobs
                  : cell.state === 'leave'
                    ? t('driverStatus.week.leaveChip')
                    : '–'}
              </Badge>
            </Stack>
          </UnstyledButton>
        ))}
      </Group>
      <Group gap="md" mt={8}>
        <Text size="xs" c="dimmed">
          {t('driverStatus.week.totals.jobDays')}: {row.totals.jobDays}
        </Text>
        <Text size="xs" c="dimmed">
          {t('driverStatus.week.totals.leaveDays')}: {row.totals.leaveDays}
        </Text>
        <Text size="xs" c="dimmed">
          {t('driverStatus.week.totals.jobs')}: {row.totals.jobs}
        </Text>
      </Group>
    </Card>
  );
}
