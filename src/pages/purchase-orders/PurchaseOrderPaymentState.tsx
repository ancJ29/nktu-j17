import { Badge, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { PurchaseOrder } from '@/types';
import { formatDate } from '@/utils/dateFormat';
import { isPricingManagementEnabled, perms } from '@/utils/permission';
import { businessDateString } from '@/utils/code';
import { PAYMENT_STATE_COLOR } from '@/utils/paymentStateColor';
import {
  formatMoney,
  isOverdue,
  poCurrency,
  poIsPaid,
  poPayment,
  poPaymentReading,
  poPaymentUntracked,
} from './purchaseOrderModel';

export const NO_CLAMP = {
  root: { maxWidth: 'none', overflow: 'visible', whiteSpace: 'nowrap' },
  label: { overflow: 'visible', textOverflow: 'clip', whiteSpace: 'nowrap' },
} as const;

const showPrice = isPricingManagementEnabled() && perms.purchaseOrder.canViewPrice();

export function PurchaseOrderPaymentState({
  order: item,
  size,
}: {
  readonly order: PurchaseOrder;
  readonly size?: 'sm' | 'md';
}) {
  const { t } = useTranslation();
  const today = businessDateString();
  const overdue = isOverdue(item, today);
  const reading = poPaymentReading(item, today);

  if (poPaymentUntracked(item)) {
    return (
      <Badge
        variant="light"
        size={size}
        w="max-content"
        styles={NO_CLAMP}
        color={PAYMENT_STATE_COLOR.untracked}
      >
        {t('purchaseOrders.payment.untracked')}
      </Badge>
    );
  }
  return (
    <Stack gap={2}>
      <Badge
        variant="light"
        size={size}
        w="max-content"
        styles={NO_CLAMP}
        color={PAYMENT_STATE_COLOR[reading.tone]}
      >
        {t(reading.labelKey)}
      </Badge>
      {showPrice && poPayment(item).state === 'partial' && (
        <Text size="xs" c="dimmed">
          {t('purchaseOrders.payment.leftShort', {
            amount: `${formatMoney(poPayment(item).remaining, poCurrency(item))} ${poCurrency(item)}`,
          })}
        </Text>
      )}
      {item.paymentDeadline && !poIsPaid(item) && (
        <Text size="xs" c={overdue ? 'red' : 'dimmed'}>
          {t('purchaseOrders.payment.deadlineShort', {
            date: formatDate(item.paymentDeadline),
          })}
        </Text>
      )}
    </Stack>
  );
}
