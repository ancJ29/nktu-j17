import { Anchor, Badge, Group, Loader, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { FieldLabel } from '@credo/base-ui/components';
import { SalesOrderStatusBadgeBase } from '@/components/sales-orders/SalesOrderStatusBadgeBase';
import type { SalesOrderStatusBadgeVariant } from '@/components/sales-orders/salesOrderStatusBadgeVariant';
import { ROUTES } from '@/constants/routes';
import { salesOrderFieldOptions } from '@/pages/sales-orders/useSalesOrderFieldOptions';
import type { LinkedSalesOrder } from './purchaseOrderSalesOrderSeed';

const STATUS_ONLY: SalesOrderStatusBadgeVariant = {
  freightIsExternal: false,
  showCancelledFallback: true,
  showDeliveryKindBadge: false,
  deliveryMethodBadge: 'none',
  showBillingBadges: false,
  showTags: false,
};

type Props = {
  readonly link: { id: string; number: string };
  readonly linked: LinkedSalesOrder;
};

export function PurchaseOrderLinkedSalesOrder({ link, linked }: Props) {
  const { t } = useTranslation();
  const deleted = linked.kind === 'ok' && !!linked.order.extra?.isDeleted;
  return (
    <Stack gap={4} data-testid="po-sales-order">
      <FieldLabel>{t('purchaseOrders.link.salesOrder')}</FieldLabel>
      <Group gap={6}>
        {deleted ? (
          <Text size="sm" c="dimmed">
            {link.number}
          </Text>
        ) : (
          <Anchor
            component={Link}
            to={ROUTES.SALES_ORDERS.DETAIL.replace(':id', link.id)}
            size="sm"
            fw={600}
          >
            {link.number}
          </Anchor>
        )}
        {linked.kind === 'pending' && <Loader size="xs" />}
        {linked.kind === 'unreadable' && (
          <Text size="xs" c="dimmed" fs="italic">
            {t('purchaseOrders.link.unreadable')}
          </Text>
        )}
        {deleted ? (
          <Badge color="gray" variant="light" size="sm">
            {t('purchaseOrders.link.deleted')}
          </Badge>
        ) : (
          linked.kind === 'ok' && (
            <SalesOrderStatusBadgeBase
              extra={{
                status: linked.order.extra?.status,
                cancellation: linked.order.extra?.cancellation,
              }}
              resolveStatus={salesOrderFieldOptions.resolveStatus}
              resolveDeliveryMethod={salesOrderFieldOptions.resolveDeliveryMethod}
              variant={STATUS_ONLY}
            />
          )
        )}
      </Group>
    </Stack>
  );
}
