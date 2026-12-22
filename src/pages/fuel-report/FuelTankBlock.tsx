import { Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatLitres } from '@/utils/number';
import type { TankInfo, TankMonth } from './fuelTankModel';

export type TankMonthRow = { tank: TankInfo; month: TankMonth };

export function StockCell({ value, name }: { value: number; name?: string }) {
  return (
    <Text
      span
      inherit
      c={value < 0 ? 'red' : undefined}
      fw={value < 0 ? 600 : undefined}
      data-stock={name}
      data-negative={value < 0 ? 'true' : undefined}
    >
      {formatLitres(value)}
    </Text>
  );
}

export function FuelTankBlock({
  rows,
  outside,
}: {
  readonly rows: readonly TankMonthRow[];
  readonly outside: number;
}) {
  const { t } = useTranslation();
  const tr = (key: string) => t(key as never) as unknown as string;
  const cols = ['tank', 'carriedIn', 'deliveries', 'out', 'adjustments', 'closing'] as const;
  return (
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
        {rows.map(({ tank, month }) => (
          <Table.Tr key={tank.id} data-tank={tank.id}>
            <Table.Td>{tank.name}</Table.Td>
            {month.state === 'open' ? (
              <>
                <Table.Td ta="right">
                  <StockCell value={month.carriedIn} />
                </Table.Td>
                <Table.Td ta="right">{formatLitres(month.deliveries)}</Table.Td>
                <Table.Td ta="right">{formatLitres(month.out)}</Table.Td>
                <Table.Td ta="right">{formatLitres(month.adjustments)}</Table.Td>
                <Table.Td ta="right">
                  <StockCell value={month.closing} name="closing" />
                </Table.Td>
              </>
            ) : (
              <Table.Td colSpan={5} ta="right">
                <Text span c="dimmed" size="sm" data-state={month.state}>
                  {tr(`fuelReport.tankState.${month.state}`)}
                </Text>
              </Table.Td>
            )}
          </Table.Tr>
        ))}
        <Table.Tr data-row="outside">
          <Table.Td>{tr('fuelReport.tankBlock.outside')}</Table.Td>
          <Table.Td colSpan={2} />
          <Table.Td ta="right" data-total="outside">
            {formatLitres(outside)}
          </Table.Td>
          <Table.Td colSpan={2} />
        </Table.Tr>
      </Table.Tbody>
    </Table>
  );
}
