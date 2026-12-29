import { ActionIcon, Button, Group, Stack, Switch, Table, Text } from '@mantine/core';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import type { FuelTankMove, FuelTankMoveKind } from '@/types/fuel-report';
import { formatLitres } from '@/utils/number';
import { StockCell, type TankPeriodRow } from './FuelTankBlock';
import { moveKind, moveLitres, moveNote, moveTankId, wholeLitres } from './fuelTankModel';
import { PinnedTable } from './PinnedTable';
import { useShowAdjustments } from './useShowAdjustments';

type Props = {
  readonly rows: readonly TankPeriodRow[];

  readonly periodNote?: string;

  readonly moves: readonly FuelTankMove[];
  readonly canCreate: boolean;
  readonly canEdit: boolean;
  readonly canDelete: boolean;
  readonly onAddTank: () => void;
  readonly onAddMove: (kind: FuelTankMoveKind) => void;
  readonly onEditTank: (tankId: string) => void;
  readonly onEditMove: (move: FuelTankMove) => void;
  readonly onDeleteMove: (move: FuelTankMove) => void;
};

export function FuelTanksTab({
  rows,
  periodNote,
  moves,
  canCreate,
  canEdit,
  canDelete,
  onAddTank,
  onAddMove,
  onEditTank,
  onEditMove,
  onDeleteMove,
}: Props) {
  const { t } = useTranslation();
  const tr = (key: string) => t(key as never) as unknown as string;
  const nameOf = (id: string) => rows.find((r) => r.tank.id === id)?.tank.name ?? '';
  const [showAdjustments, setShowAdjustments] = useShowAdjustments();
  const cols = (
    ['tank', 'carriedIn', 'deliveries', 'out', 'adjustments', 'closing'] as const
  ).filter((c) => showAdjustments || c !== 'adjustments');
  return (
    <Stack gap="md">
      <Group gap="md">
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
        <Switch
          label={tr('fuelReport.tanksTab.showAdjustments')}
          checked={showAdjustments}
          onChange={(e) => setShowAdjustments(e.currentTarget.checked)}
          data-action="show-adjustments"
        />
      </Group>
      {periodNote && (
        <Text size="sm" c="dimmed" data-period="tanks">
          {periodNote}
        </Text>
      )}
      <PinnedTable scrollName="tanks" striped withTableBorder miw={760} data-tab="tanks">
        <Table.Thead>
          <Table.Tr>
            {cols.map((c) => (
              <Table.Th key={c} ta={c === 'tank' ? 'left' : 'right'}>
                {tr(`fuelReport.tanksTab.${c}`)}
              </Table.Th>
            ))}
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.length === 0 && (
            <Table.Tr>
              <Table.Td colSpan={cols.length + 1}>
                <Text c="dimmed" ta="center">
                  {tr('fuelReport.tanksTab.empty')}
                </Text>
              </Table.Td>
            </Table.Tr>
          )}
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
                  <Text span c="dimmed" size="sm">
                    {tr(`fuelReport.tankState.${period.state}`)}
                  </Text>
                </Table.Td>
              )}
              <Table.Td>
                {canEdit && (
                  <ActionIcon
                    variant="subtle"
                    aria-label={tr('fuelReport.edit')}
                    data-action="edit-tank"
                    onClick={() => onEditTank(tank.id)}
                  >
                    <IconPencil size={15} />
                  </ActionIcon>
                )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </PinnedTable>
      <PinnedTable scrollName="moves" withTableBorder miw={760} data-tab="moves">
        <Table.Thead>
          <Table.Tr>
            {(['date', 'tank', 'kind', 'litres', 'note'] as const).map((c) => (
              <Table.Th key={c} ta={c === 'litres' ? 'right' : 'left'}>
                {tr(`fuelReport.movesTable.${c}`)}
              </Table.Th>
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
                <Group gap={2} wrap="nowrap">
                  {canEdit && (
                    <ActionIcon
                      variant="subtle"
                      aria-label={tr('fuelReport.edit')}
                      data-action="edit-move"
                      onClick={() => onEditMove(m)}
                    >
                      <IconPencil size={15} />
                    </ActionIcon>
                  )}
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
                </Group>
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
      </PinnedTable>
    </Stack>
  );
}
