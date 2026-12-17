import { Button, Checkbox, Group, ScrollArea, Stack, Table, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconRestore } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useRowSelection } from '@/hooks/useRowSelection';
import { useProductInventoryStore } from '@/stores/useProductInventoryStore';
import type { Product } from '@/types';
import { isDefaultLocation } from '@/types/location';
import {
  countProducts,
  findNegativeRows,
  resetNegativeRows,
  type NegativeRow,
} from '@/utils/negativeStock';
import { isProductInventoryEnabled, perms } from '@/utils/permission';

export function ResetNegativeStockButton({ products }: { readonly products: readonly Product[] }) {
  const { t } = useTranslation();
  const allowed = isProductInventoryEnabled() && perms.productInventory.canResetNegative();
  const rows = useProductInventoryStore((s) => s.items);
  const negative = useMemo(
    () => (allowed ? findNegativeRows(products, rows) : []),
    [allowed, products, rows],
  );

  const [listed, setListed] = useState<NegativeRow[] | null>(null);
  const selection = useRowSelection();
  const listedIds = (listed ?? []).map((target) => target.row.id);
  const picked = (listed ?? []).filter((target) => selection.isSelected(target.row.id));
  const { allSelected, someSelected } = selection.headerState(listedIds);
  const [opening, setOpening] = useState(false);
  const [running, setRunning] = useState(false);

  if (negative.length === 0 && !listed) return null;

  const open = async () => {
    setOpening(true);
    await useProductInventoryStore.getState().revalidate();

    selection.clear();
    setListed(findNegativeRows(products, useProductInventoryStore.getState().items));
    setOpening(false);
  };

  const confirm = async () => {
    setRunning(true);
    const { done, failed } = await resetNegativeRows(picked, t('products.resetNegative.note'));
    setRunning(false);
    setListed(null);
    notifications.show({
      color: failed > 0 ? 'red' : 'green',
      message: t('products.resetNegative.result', { done, failed }),
    });
  };

  return (
    <>
      <Button
        variant="default"
        size="sm"
        leftSection={<IconRestore size={16} />}
        onClick={() => void open()}
        loading={opening}
      >
        {t('products.resetNegative.button')}
      </Button>
      <ConfirmModal
        opened={!!listed}
        onClose={() => {
          if (!running) setListed(null);
        }}
        onConfirm={() => void confirm()}
        title={t('products.resetNegative.button')}
        message={t('products.resetNegative.message', { total: countProducts(listed ?? []) })}
        confirmLabel={t('products.resetNegative.confirm')}
        loading={running}
        confirmDisabled={picked.length === 0}
      >
        <Group justify="space-between">
          <Checkbox
            checked={allSelected}
            indeterminate={someSelected}
            onChange={() => selection.toggleAllIn(listedIds)}
            label={t('products.resetNegative.selectAll')}
          />
          <Text size="xs" c="dimmed">
            {t('products.resetNegative.selectedCount', { count: countProducts(picked) })}
          </Text>
        </Group>
        <ScrollArea.Autosize mah="50vh">
          <Table>
            <Table.Tbody>
              {listed?.map(({ product, row }) => (
                <Table.Tr
                  key={row.id}
                  onClick={() => selection.toggle(row.id)}
                  style={{ cursor: 'pointer' }}
                >
                  <Table.Td w={36}>
                    <Checkbox
                      checked={selection.isSelected(row.id)}
                      onChange={() => selection.toggle(row.id)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={product.name}
                    />
                  </Table.Td>
                  <Table.Td>
                    <Stack gap={0}>
                      <Text size="sm">{product.name}</Text>
                      <Text size="xs" c="dimmed">
                        {[
                          product.extra?.sku,
                          isDefaultLocation(row.locationCode) ? null : row.locationCode,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </Stack>
                  </Table.Td>
                  <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>
                    <Text size="sm" span c="red">
                      {row.onHand.toLocaleString()}
                    </Text>
                    <Text size="sm" span>
                      {' → 0'}
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea.Autosize>
      </ConfirmModal>
    </>
  );
}
