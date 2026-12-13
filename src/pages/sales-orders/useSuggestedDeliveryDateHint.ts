import { useTranslation } from 'react-i18next';
import type { SalesOrder } from '@/types';
import { isSuggestedDeliveryDateAllowed } from '@/utils/permission';
import { formatSuggestedDeliveryDates } from './salesOrderSuggestedDate';

export function useSuggestedDeliveryDateHint(
  orders: readonly Pick<SalesOrder, 'extra'>[],
): string | undefined {
  const { t } = useTranslation();
  if (!isSuggestedDeliveryDateAllowed()) return undefined;
  const days = formatSuggestedDeliveryDates(orders);
  return days && `${t('salesOrders.detail.suggestedDeliveryDate')}: ${days}`;
}
