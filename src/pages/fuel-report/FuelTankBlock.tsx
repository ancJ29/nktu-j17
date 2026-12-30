import { Stack, Switch, Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatLitres } from '@/utils/number';
import { wholeLitres, type TankInfo, type TankPeriod } from './fuelTankModel';
import { useShowAdjustments } from './useShowAdjustments';

export type TankPeriodRow = { tank: TankInfo; period: TankPeriod };

export function StockCell({ value, name }: { value: number; name?: string }) {
  const shown = wholeLitres(value);
  return (
    <Text
      span
      inherit
      c={shown < 0 ? 'red' : undefined}
      fw={shown < 0 ? 600 : undefined}
      data-stock={name}
      data-negative={shown < 0 ? 'true' : undefined}
    >
      {formatLitres(shown)}
    </Text>
  );
}

export function FuelTankBlock({
  rows,
  outside,
  periodNote,
}: {
  readonly rows: readonly TankPeriodRow[];
  readonly outside: number;

  readonly periodNote?: string;
}) {
  const { t } = useTranslation();
  const tr = (key: string) => t(key as never) as unknown as string;
  const [showAdjustments, setShowAdjustments] = useShowAdjustments();
  const cols = (
    ['tank', 'carriedIn', 'deliveries', 'out', 'adjustments', 'closing'] as const
  ).filter((c) => showAdjustments || c !== 'adjustments');
  return (
    <Stack gap={4}>
      <Switch
        label={tr('fuelReport.tanksTab.showAdjustments')}
        checked={showAdjustments}
        onChange={(e) => setShowAdjustments(e.currentTarget.checked)}
        data-action="show-adjustments"
      />
      {periodNote && (
        <Text size="sm" c="dimmed" data-period="tanks">
          {periodNote}
        </Text>
      )}
      <Table withTableBorder w="auto" data-block="tanks">
        <Table.Thead>
          <Table.Tr>
            {cols.map((c) => (
              <Table.Th key={c} ta={c === 'tank' ? 'left' : 'right'}>
                {tr(`fuelReport.tankBlock.${c}`)}
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map(({ tank, period }) => (
            <Table.Tr key={tank.id} data-tank={tank.id}>
              <Table.Td>{tank.name}</Table.Td>
              {period.state === 'open' ? (
                <>
                  <Table.Td ta="right">
                    <StockCell value={period.carriedIn} />
                  </Table.Td>
                  <Table.Td ta="right">{formatLitres(wholeLitres(period.deliveries))}</Table.Td>
                  <Table.Td ta="right">{formatLitres(wholeLitres(period.out))}</Table.Td>
                  {showAdjustments && (
                    <Table.Td ta="right">{formatLitres(wholeLitres(period.adjustments))}</Table.Td>
                  )}
                  <Table.Td ta="right">
                    <StockCell value={period.closing} name="closing" />
                  </Table.Td>
                </>
              ) : (
                <Table.Td colSpan={cols.length - 1} ta="right">
                  <Text span c="dimmed" size="sm" data-state={period.state}>
                    {tr(`fuelReport.tankState.${period.state}`)}
                  </Text>
                </Table.Td>
              )}
            </Table.Tr>
          ))}
          <Table.Tr data-row="outside">
            <Table.Td>{tr('fuelReport.tankBlock.outside')}</Table.Td>
            <Table.Td colSpan={2} />
            <Table.Td ta="right" data-total="outside">
              {formatLitres(wholeLitres(outside))}
            </Table.Td>
            <Table.Td colSpan={showAdjustments ? 2 : 1} />
          </Table.Tr>
        </Table.Tbody>
      </Table>
    </Stack>
  );
}
