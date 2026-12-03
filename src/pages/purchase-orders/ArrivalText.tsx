import { Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatDate, formatDayMonth } from '@/utils/dateFormat';
import type { Arrival } from './purchaseOrderArrivals';

export function ArrivalText({
  arrival,
  size = 'sm',
  short = false,
}: {
  readonly arrival: Arrival | null;
  readonly size?: 'xs' | 'sm';

  readonly short?: boolean;
}) {
  const { t } = useTranslation();
  if (arrival?.kind === 'received') {
    const iso = new Date(`${arrival.day}T00:00:00+07:00`).toISOString();
    return (
      <Text
        size={size}
        style={{ whiteSpace: 'nowrap' }}
        title={short ? formatDate(iso) : undefined}
      >
        {short ? formatDayMonth(iso) : formatDate(iso)}
      </Text>
    );
  }
  if (arrival?.kind === 'draft') {
    return (
      <Text size={size} c="dimmed" style={short ? undefined : { whiteSpace: 'nowrap' }}>
        {t('purchaseOrders.columns.draftReceipt')}
      </Text>
    );
  }
  return (
    <Text size={size} c="dimmed">
      —
    </Text>
  );
}
