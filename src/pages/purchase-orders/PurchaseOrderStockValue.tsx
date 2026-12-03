import { Group, Loader, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { lookupLabelOf, type useLookupV2Labels } from '@/hooks';
import type { LineStock } from './purchaseOrderLineStock';

export function PurchaseOrderStockValue({
  stock,
  unitLabels,
}: {
  readonly stock: LineStock;
  readonly unitLabels: ReturnType<typeof useLookupV2Labels>;
}) {
  const { t } = useTranslation();
  if (stock.kind === 'loading') {
    return <Loader size="xs" aria-label={t('purchaseOrders.columns.stockLoading')} />;
  }
  if (stock.kind !== 'onHand') {
    return (
      <Text size="sm" c="dimmed">
        {stock.kind === 'none' ? '—' : t('purchaseOrders.columns.stockUnreadable')}
      </Text>
    );
  }
  return (
    <Group gap={4} wrap="nowrap" justify="flex-end" align="baseline">
      <Text size="sm" fw={700} c={stock.qty < 0 ? 'red' : undefined}>
        {stock.qty.toLocaleString()}
      </Text>
      <Text size="sm" c="dimmed">
        {lookupLabelOf(unitLabels, stock.unit)}
      </Text>
    </Group>
  );
}
