import {
  ActionIcon,
  Badge,
  Card,
  Checkbox,
  Divider,
  Group,
  Skeleton,
  Stack,
  Text,
} from '@mantine/core';
import { IconAlertTriangle, IconListDetails, IconRobot } from '@tabler/icons-react';
import { InfiniteScrollSentinel } from '@credo/base-ui/components';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '@/constants/routes';
import { RecordRefLine } from '@/components/RecordRefLine';
import { formatDate, formatDateTime } from '@/utils/dateFormat';
import type { SalesOrder, Employee } from '@/types';
import type { ResolvedStatusOption, ResolvedTagOption } from '@/utils/permission';
import { useMemo } from 'react';
import { SalesOrderStatusBadgeBase } from '@/components/sales-orders/SalesOrderStatusBadgeBase';
import type { SalesOrderStatusBadgeVariant } from '@/components/sales-orders/salesOrderStatusBadgeVariant';
import { FieldRow } from '@/components/FieldRow';
import { useCustomerStore } from '@/stores/useCustomerStore';
import { resolveSalesOrderCustomerName } from '@/utils/customerDisplay';
import { employeeShortNameById } from '@/utils/employeeDisplayName';
import { isCheatCompletedSalesOrder } from '@/utils/salesOrderCheatMarker';
import { resolveSalesOrderRowBg } from './urgencyRowBg';
import {
  getPricingVatRate,
  isPricingManagementEnabled,
  isSuggestedDeliveryDateAllowed,
  isWarehouseStaffAllowed,
  perms,
} from '@/utils/permission';
import { formatWarehouseStaffNames, readWarehouseStaff } from './salesOrderWarehouseStaff';
import { readSuggestedDeliveryDate } from './salesOrderSuggestedDate';
import {
  computeSalesOrderTotals,
  isSalesOrderBillingExempt,
  isSalesOrderMissingMoneyInfo,
  salesOrderDeadlineDay,
} from '@/utils/salesOrderPricing';
import { todayInVnDateString } from '@/utils/dateTimeField';
import { featureFlags } from '@/utils/features';
import { SalesOrderPaymentMark } from './SalesOrderPaymentMark';
import type { SalesOrderListView } from './salesOrderListVariant';

const showPrice = isPricingManagementEnabled() && perms.salesOrder.canViewPrice();
const termsOn = featureFlags.paymentTerms.enabled && showPrice;
const warehouseStaffAllowed = isWarehouseStaffAllowed();
const suggestedDeliveryDateAllowed = isSuggestedDeliveryDateAllowed();

type SalesOrderCardListProps = {
  readonly orders: SalesOrder[];
  readonly isLoading?: boolean;
  readonly resolveStatus: (value: string | undefined | null) => ResolvedStatusOption;
  readonly resolveDeliveryMethod: (value: string | undefined | null) => string;
  readonly employees: Employee[];
  readonly tagOptions: ResolvedTagOption[];

  readonly onShowItems?: (order: SalesOrder) => void;

  readonly view: SalesOrderListView;

  readonly onToggleBillingExempt?: (order: SalesOrder) => void;

  readonly showCheatMarker?: boolean;

  readonly vacuousCompletionIds?: ReadonlySet<string>;

  readonly statusBadgeVariant: SalesOrderStatusBadgeVariant;

  readonly hasMore?: boolean;
  readonly onLoadMore?: () => void;
  readonly loadingMoreLabel?: string;
};

function SalesOrderCardSkeleton() {
  return (
    <Card withBorder padding="md" radius="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Skeleton h={22} w="55%" />
          <Skeleton h={26} w={80} radius="xl" />
        </Group>
        <Stack gap={6}>
          <Skeleton h={14} w="75%" />
          <Skeleton h={14} w="65%" />
          <Skeleton h={14} w="80%" />
          <Skeleton h={14} w="55%" />
        </Stack>
      </Stack>
    </Card>
  );
}

export function SalesOrderCardList({
  orders,
  isLoading,
  resolveStatus,
  resolveDeliveryMethod,
  employees,
  tagOptions,
  onShowItems,
  view,
  onToggleBillingExempt,
  showCheatMarker = false,
  vacuousCompletionIds,
  statusBadgeVariant,
  hasMore = false,
  onLoadMore,
  loadingMoreLabel,
}: SalesOrderCardListProps) {
  const { t } = useTranslation();
  const vatRate = getPricingVatRate();
  const navigate = useNavigate();
  const getCustomerByCode = useCustomerStore((s) => s.getByCode);
  const financeMode = view === 'finance';
  const warehouseMode = view === 'warehouse';
  const showMoney = financeMode || (warehouseMode && showPrice);

  const employeeMap = useMemo(() => employeeShortNameById(employees), [employees]);

  if (isLoading) {
    return (
      <Stack gap="sm">
        {Array.from({ length: 5 }, (_, i) => (
          <SalesOrderCardSkeleton key={i} />
        ))}
      </Stack>
    );
  }

  if (orders.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl" size="sm">
        {t('salesOrders.noItems')}
      </Text>
    );
  }

  return (
    <Stack gap="sm">
      {orders.map((order) => {
        const extra = order.extra ?? {};
        const staffName = extra.assignedStaff ? employeeMap.get(extra.assignedStaff) : undefined;

        const warehouseStaffNames =
          warehouseStaffAllowed && !financeMode
            ? formatWarehouseStaffNames(readWarehouseStaff(extra), (id) => employeeMap.get(id))
            : '';
        const createdByName = extra.createdBy ? employeeMap.get(extra.createdBy) : undefined;

        return (
          <Card
            key={order.id}
            withBorder
            radius="md"
            padding="md"
            bg={
              financeMode
                ? undefined
                : resolveSalesOrderRowBg(extra.isUrgent === true, resolveStatus(extra.status).stage)
            }
            onClick={() => navigate(ROUTES.SALES_ORDERS.DETAIL.replace(':id', order.id))}
            style={{ cursor: 'pointer' }}
          >
            <Stack gap="sm">
              <Group justify="space-between" wrap="nowrap" align="flex-start" gap="sm">
                <Group gap={6} wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
                  <Text fw={700} size="lg" style={{ minWidth: 0, wordBreak: 'break-word' }}>
                    {order.orderNumber}
                  </Text>
                  {showCheatMarker && isCheatCompletedSalesOrder(order) && (
                    <Badge
                      color="grape"
                      variant="light"
                      size="xs"
                      leftSection={<IconRobot size={10} aria-hidden />}
                      style={{ flexShrink: 0 }}
                      title={t('salesOrders.cheatMarker.tooltip')}
                    >
                      {t('salesOrders.cheatMarker.label')}
                    </Badge>
                  )}
                  {vacuousCompletionIds?.has(order.id) && (
                    <Badge
                      color="red"
                      variant="light"
                      size="xs"
                      leftSection={<IconAlertTriangle size={10} aria-hidden />}
                      style={{ flexShrink: 0 }}
                      title={t('salesOrders.vacuousCompletion.tooltip')}
                    >
                      {t('salesOrders.vacuousCompletion.label')}
                    </Badge>
                  )}
                  {financeMode && isSalesOrderMissingMoneyInfo(order, vatRate) && (
                    <Badge
                      color="orange"
                      variant="light"
                      size="xs"
                      leftSection={<IconAlertTriangle size={10} aria-hidden />}
                      style={{ flexShrink: 0 }}
                    >
                      {t('salesOrders.finance.missingLabel')}
                    </Badge>
                  )}
                </Group>
                {onShowItems && (
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label={t('salesOrders.detail.viewItems')}
                    onClick={(e) => {
                      e.stopPropagation();
                      onShowItems(order);
                    }}
                  >
                    <IconListDetails size={18} />
                  </ActionIcon>
                )}
              </Group>

              <Stack gap={4}>
                {extra.purchaseOrderId && (
                  <RecordRefLine
                    label={t('purchaseOrders.link.purchaseOrder')}
                    text={extra.purchaseOrderCode ?? '—'}
                    to={ROUTES.PURCHASE_ORDERS.DETAIL.replace(':id', extra.purchaseOrderId)}
                  />
                )}
                <FieldRow
                  label={t('common.labels.customer')}
                  value={resolveSalesOrderCustomerName(order, getCustomerByCode) || '-'}
                />
                {warehouseMode && extra.customerPONumber && (
                  <FieldRow
                    label={t('salesOrders.form.customerPONumberLabel')}
                    value={extra.customerPONumber}
                  />
                )}
                {staffName && (
                  <FieldRow label={t('salesOrders.detail.assignedStaff')} value={staffName} />
                )}
                {warehouseStaffNames && (
                  <FieldRow
                    label={t('salesOrders.detail.warehouseStaff')}
                    value={warehouseStaffNames}
                  />
                )}
                {extra.orderDate && (
                  <FieldRow
                    label={t('salesOrders.form.orderDateLabel')}
                    value={formatDateTime(extra.orderDate)}
                  />
                )}
                {extra.deliveryDate && (
                  <FieldRow
                    label={t('salesOrders.detail.deliveryDate')}
                    value={formatDate(extra.deliveryDate)}
                  />
                )}
                {suggestedDeliveryDateAllowed && readSuggestedDeliveryDate(extra) !== undefined && (
                  <FieldRow
                    label={t('salesOrders.detail.suggestedDeliveryDate')}
                    value={formatDate(extra.suggestedDeliveryDate)}
                  />
                )}
                {createdByName && (
                  <FieldRow label={t('salesOrders.detail.createdBy')} value={createdByName} />
                )}
                {showMoney &&
                  (() => {
                    const totals = computeSalesOrderTotals(order, vatRate);
                    return (
                      <>
                        <FieldRow
                          label={t('salesOrders.finance.subtotalLabel')}
                          value={totals.subtotal.toLocaleString()}
                        />
                        <FieldRow
                          label={t('salesOrders.finance.vatLabel')}
                          value={totals.vat.toLocaleString()}
                        />
                        {warehouseMode ? (
                          <FieldRow
                            label={t('salesOrders.finance.afterTaxLabel')}
                            value={(totals.subtotal + totals.vat).toLocaleString()}
                          />
                        ) : (
                          <>
                            <FieldRow
                              label={t('salesOrders.finance.grandTotalLabel')}
                              value={totals.grandTotal.toLocaleString()}
                            />
                            {financeMode && termsOn && (
                              <>
                                <FieldRow
                                  label={t('salesOrders.finance.dueDateLabel')}
                                  value={
                                    salesOrderDeadlineDay(order.extra)
                                      ? formatDate(order.extra?.paymentDeadline)
                                      : '—'
                                  }
                                />
                                <SalesOrderPaymentMark
                                  order={order}
                                  vatRate={vatRate}
                                  todayVn={todayInVnDateString()}
                                />
                              </>
                            )}
                            <FieldRow
                              label={t('salesOrders.billing.invoiceLabel')}
                              value={
                                order.extra?.invoiceIssued
                                  ? t('salesOrders.billing.invoiceIssued')
                                  : '—'
                              }
                            />
                            {onToggleBillingExempt && (
                              <Checkbox
                                mt={4}
                                size="sm"
                                label={t('salesOrders.finance.exemptLabel')}
                                checked={isSalesOrderBillingExempt(extra)}
                                onChange={() => onToggleBillingExempt(order)}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </>
                        )}
                      </>
                    );
                  })()}
                <Divider variant="dashed" my="xs" />
                <SalesOrderStatusBadgeBase
                  extra={extra}
                  resolveStatus={resolveStatus}
                  resolveDeliveryMethod={resolveDeliveryMethod}
                  tagOptions={tagOptions}
                  size="sm"
                  variant={statusBadgeVariant}
                />
              </Stack>
            </Stack>
          </Card>
        );
      })}

      {onLoadMore && (
        <InfiniteScrollSentinel
          hasMore={hasMore}
          onLoadMore={onLoadMore}
          renderedCount={orders.length}
          label={loadingMoreLabel}
        />
      )}
    </Stack>
  );
}
