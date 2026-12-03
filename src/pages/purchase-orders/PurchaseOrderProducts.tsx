import { Box, Text, type BoxProps } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { PurchaseOrderProductsSummary } from './purchaseOrderProductsSummary';

export function PurchaseOrderProducts({
  summary,
  size = 'sm',
  width,
}: {
  readonly summary: PurchaseOrderProductsSummary;
  readonly size?: 'xs' | 'sm';

  readonly width?: BoxProps['w'];
}) {
  const { t } = useTranslation();
  return (
    <Box w={width} title={summary.names.join('\n') || undefined}>
      {summary.shown.map((name, i) => (
        <Text key={i} size={size} lh={1.3} truncate>
          {name}
        </Text>
      ))}
      {summary.more > 0 && (
        <Text size={size} lh={1.3} c="dimmed" style={{ whiteSpace: 'nowrap' }}>
          {t('purchaseOrders.columns.moreProducts', { count: summary.more })}
        </Text>
      )}
    </Box>
  );
}
