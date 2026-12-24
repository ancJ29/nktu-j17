import { ActionIcon, Button, Group, Stack, Table, Text } from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import type { FuelTankMove, FuelTankMoveKind } from '@/types/fuel-report';
import { formatLitres } from '@/utils/number';
import { StockCell, type TankPeriodRow } from './FuelTankBlock';
import { moveKind, moveLitres, moveNote, moveTankId } from './fuelTankModel';

type Props = {
  readonly rows: readonly TankPeriodRow[];

  readonly moves: readonly FuelTankMove[];
  readonly canCreate: boolean;
  readonly canDelete: boolean;
  readonly onAddTank: () => void;
  readonly onAddMove: (kind: FuelTankMoveKind) => void;
  readonly onDeleteMove: (move: FuelTankMove) => void;
};

export function FuelTanksTab({
  rows,
  moves,
  canCreate,
  canDelete,
  onAddTank,
  onAddMove,
  onDeleteMove,
}: Props) {
  const { t } = useTranslation();
  const tr = (key: string) => t(key as never) as unknown as string;
  const nameOf = (id: string) => rows.find((r) => r.tank.id === id)?.tank.name ?? '';
  const cols = [
    'tank',
    'opening',
    'carriedIn',
    'deliveries',
    'out',
    'adjustments',
    'closing',
  ] as const;
  return (
    <Stack gap="md">
      {canCreate && (
        <Group gap="xs">
          <Button
            variant="default"
            leftSection={<IconPlus size={14} />}
            onClick={onAddTank}
            data-action="add-tank"
          >
            {tr('fuelReport.tank.add')}
          </Button>
          <Button
            leftSection={<IconPlus size={14} />}
            onClick={() => onAddMove('delivery')}
            disabled={rows.length === 0}
            data-action="add-delivery"
          >
            {tr('fuelReport.tanksTab.addDelivery')}
          </Button>
          <Button
            variant="light"
            leftSection={<IconPlus size={14} />}
            onClick={() => onAddMove('adjustment')}
            disabled={rows.length === 0}
            data-action="add-adjustment"
          >
            {tr('fuelReport.tanksTab.addAdjustment')}
          </Button>
        </Group>
      )}
      <Table.ScrollContainer minWidth={760}>
        <Table striped withTableBorder data-tab="tanks">
          <Table.Thead>
            <Table.Tr>
              {cols.map((c) => (
                <Table.Th key={c} ta={c === 'tank' ? 'left' : 'right'}>
                  {tr(`fuelReport.tanksTab.${c}`)}
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={cols.length}>
                  <Text c="dimmed" ta="center">
                    {tr('fuelReport.tanksTab.empty')}
                  </Text>
                </Table.Td>
              </Table.Tr>
            )}
            {rows.map(({ tank, period }) => (
              <Table.Tr key={tank.id} data-tank={tank.id}>
                <Table.Td>{tank.name}</Table.Td>
                <Table.Td ta="right">
                  {tank.openingDate
                    ? `${formatLitres(tank.openingLevel)} · ${tank.openingDate.split('-').reverse().join('/')}`
                    : ''}
                </Table.Td>
                {period.state === 'open' ? (
                  <>
                    <Table.Td ta="right">
                      <StockCell value={period.carriedIn} />
                    </Table.Td>
                    <Table.Td ta="right">{formatLitres(period.deliveries)}</Table.Td>
                    <Table.Td ta="right">{formatLitres(period.out)}</Table.Td>
                    <Table.Td ta="right">{formatLitres(period.adjustments)}</Table.Td>
                    <Table.Td ta="right">
                      <StockCell value={period.closing} name="closing" />
                    </Table.Td>
                  </>
                ) : (
                  <Table.Td colSpan={5} ta="right">
                    <Text span c="dimmed" size="sm">
                      {tr(`fuelReport.tankState.${period.state}`)}
                    </Text>
                  </Table.Td>
                )}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      <Table.ScrollContainer minWidth={760}>
        <Table withTableBorder data-tab="moves">
          <Table.Thead>
            <Table.Tr>
              {(['date', 'tank', 'kind', 'litres', 'note'] as const).map((c) => (
                <Table.Th key={c}>{tr(`fuelReport.movesTable.${c}`)}</Table.Th>
              ))}
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {moves.map((m) => (
              <Table.Tr key={m.id} data-move={m.id}>
                <Table.Td>{m.recordDate.split('-').reverse().join('/')}</Table.Td>
                <Table.Td>{nameOf(moveTankId(m))}</Table.Td>
                <Table.Td>{tr(`fuelReport.moveKind.${moveKind(m)}`)}</Table.Td>
                <Table.Td ta="right">{formatLitres(moveLitres(m))}</Table.Td>
                <Table.Td>{moveNote(m)}</Table.Td>
                <Table.Td>
                  {canDelete && (
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label={tr('fuelReport.delete')}
                      data-action="delete-move"
                      onClick={() => onDeleteMove(m)}
                    >
                      <IconTrash size={15} />
                    </ActionIcon>
                  )}
                </Table.Td>
              </Table.Tr>
            ))}
            {moves.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={6}>
                  <Text c="dimmed" ta="center">
                    {tr('fuelReport.movesTable.empty')}
                  </Text>
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Stack>
  );
}
