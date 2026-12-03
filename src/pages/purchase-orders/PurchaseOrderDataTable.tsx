import { useMemo, type Ref } from 'react';
import { useNavigate } from 'react-router';
import { ActionIcon, Badge, Box, Group, Stack, Text } from '@mantine/core';
import { IconCopy, IconListDetails } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '@/constants/routes';
import type { PurchaseOrder } from '@/types';
import { DataTable } from '@credo/base-ui/components';
import type { DataTableColumnFilterConfig } from '@credo/base-ui/hooks';
import { RecordRefLine } from '@/components/RecordRefLine';
import { formatDate, formatDayMonth } from '@/utils/dateFormat';
import {
  isLocationsEnabled,
  isPricingManagementEnabled,
  perms,
  tableDensity,
} from '@/utils/permission';
import { findPurchaseOrderStatus } from './purchaseOrderStatuses';
import { ArrivalText } from './ArrivalText';
import { NO_CLAMP, PurchaseOrderPaymentState } from './PurchaseOrderPaymentState';
import { arrivalFor, type ArrivalsState } from './purchaseOrderArrivals';
import {
  formatMoney,
  poCurrency,
  poExtra,
  plannedArrivalIso,
  poCustomer,
  poOrderDateIso,
  poSalesOrder,
  poStatus,
  orderTotal,
} from './purchaseOrderModel';
import { useColumnWidths } from '@/hooks/useColumnWidths';
import { useProductStore } from '@/stores/useProductStore';
import { PurchaseOrderProducts } from './PurchaseOrderProducts';
import { purchaseOrderProductsSummary } from './purchaseOrderProductsSummary';
import { showPurchaseOrderVendor } from './purchaseOrderVendorAccess';

const locationsEnabled = isLocationsEnabled();
const showPrice = isPricingManagementEnabled() && perms.purchaseOrder.canViewPrice();
const showVendor = showPurchaseOrderVendor();

const PRODUCTS_WIDTH = { base: 90, xl: 140 };

type Props = {
  readonly orders: PurchaseOrder[];

  readonly arrivals: ArrivalsState;

  readonly employeeNameById: ReadonlyMap<string, string>;

  readonly employeeListNameById: ReadonlyMap<string, string>;
  readonly isLoading?: boolean;
  readonly viewportRef?: Ref<HTMLDivElement>;

  readonly onShowItems?: (order: PurchaseOrder) => void;

  readonly getColumnFilter?: (key: string) => DataTableColumnFilterConfig | undefined;
};

export function ShortDate({ iso }: { readonly iso: string | null | undefined }) {
  if (!iso) return <Text fz="sm">—</Text>;
  return (
    <Text fz="sm" title={formatDate(iso)}>
      {formatDayMonth(iso)}
    </Text>
  );
}

export function PurchaseOrderDataTable({
  orders,
  arrivals,
  employeeNameById,
  employeeListNameById,
  isLoading,
  viewportRef,
  onShowItems,
  getColumnFilter,
}: Props) {
  const { t } = useTranslation();
  const resizableColumns = useColumnWidths('purchase-orders');
  const navigate = useNavigate();
  const products = useProductStore((s) => s.items);
  const productByCode = useMemo(() => new Map(products.map((p) => [p.code, p])), [products]);

  const columns = useMemo(
    () => [
      {
        key: 'orderNumber',
        filter: getColumnFilter?.('orderNumber'),
        header: t('purchaseOrders.columns.orderNumber'),
        width: '140px',
        render: (item: PurchaseOrder) => (
          <Stack gap={2}>
            <Group gap={6} wrap="nowrap" align="center">
              <Text fz="sm" fw={500} style={{ whiteSpace: 'nowrap' }}>
                {item.orderNumber || '—'}
              </Text>
              {poExtra(item).copyFromId && (
                <IconCopy size={12} color="var(--mantine-color-dimmed)" />
              )}
            </Group>
            {item.reference && (
              <Text size="xs" c="dimmed" ff="monospace" lineClamp={1}>
                {item.reference}
              </Text>
            )}
            {/* The internal note, never printed: the Sales Order list's line. */}
            {item.notes && (
              <Text size="xs" c="dimmed" lineClamp={1}>
                {t('__new__.01-common.labels.note')}: {item.notes}
              </Text>
            )}
            {/* 11 px so the whole number fits the column the 1366 px laptop leaves. */}
            {poSalesOrder(item) && (
              <RecordRefLine
                fz={11}
                label={t('purchaseOrders.link.salesOrder')}
                text={poSalesOrder(item)!.number}
                to={ROUTES.SALES_ORDERS.DETAIL.replace(':id', poSalesOrder(item)!.id)}
              />
            )}
          </Stack>
        ),
      },
      ...(showVendor
        ? [
            {
              key: 'vendor',
              header: t('common.labels.vendor'),
              width: '13%',
              render: (item: PurchaseOrder) => (
                <Stack gap={2}>
                  <Text fz="sm" fw={500} lh={1.25}>
                    {item.vendorName || '—'}
                  </Text>
                  {locationsEnabled && item.locationName && (
                    <Text size="xs" c="dimmed" lineClamp={1}>
                      {item.locationName}
                    </Text>
                  )}
                </Stack>
              ),
            },
          ]
        : []),
      {
        key: 'customer',
        header: t('purchaseOrders.form.customerLabel'),
        width: '11%',
        render: (item: PurchaseOrder) => (
          <Text fz="sm">{poCustomer(item)?.name || poCustomer(item)?.code || '—'}</Text>
        ),
      },
      {
        key: 'products',
        filter: getColumnFilter?.('products'),
        header: t('purchaseOrders.columns.products'),
        width: '110px',
        render: (item: PurchaseOrder) => {
          const summary = purchaseOrderProductsSummary(item, productByCode);
          return summary.names.length === 0 ? (
            <Text fz="sm">—</Text>
          ) : (
            <PurchaseOrderProducts summary={summary} width={PRODUCTS_WIDTH} />
          );
        },
      },
      ...(showPrice
        ? [
            {
              key: 'total',
              filter: getColumnFilter?.('total'),
              header: t('purchaseOrders.columns.total'),
              width: '110px',
              ta: 'right' as const,
              render: (item: PurchaseOrder) => (
                <Text fz="sm" fw={500} ta="right">
                  {formatMoney(orderTotal(item), poCurrency(item))} {poCurrency(item)}
                </Text>
              ),
            },
          ]
        : []),
      {
        key: 'paid',
        header: t('purchaseOrders.columns.payment'),
        width: '170px',
        render: (item: PurchaseOrder) => <PurchaseOrderPaymentState order={item} size="sm" />,
      },
      {
        key: 'orderDate',
        header: t('purchaseOrders.form.orderDateLabel'),
        width: '60px',
        render: (item: PurchaseOrder) => <ShortDate iso={poOrderDateIso(item)} />,
      },
      {
        key: 'arrival',
        header: t('purchaseOrders.columns.arrival'),
        width: '60px',
        render: (item: PurchaseOrder) => (
          <Stack gap={2}>
            <ShortDate iso={plannedArrivalIso(item)} />
            <ArrivalText short arrival={arrivalFor(arrivals, item)} />
          </Stack>
        ),
      },
      {
        key: 'pic',
        header: t('common.labels.assignedTo'),
        width: '100px',
        render: (item: PurchaseOrder) => {
          const id = poExtra(item).assignedTo;
          return (
            <Text fz="sm" title={(id && employeeNameById.get(id)) || undefined}>
              {(id && employeeListNameById.get(id)) || '—'}
            </Text>
          );
        },
      },
      {
        key: 'requestedBy',
        header: t('purchaseOrders.form.requestedByLabel'),
        width: '100px',
        render: (item: PurchaseOrder) => {
          const id = poExtra(item).requestedBy;
          return (
            <Text fz="sm" title={(id && employeeNameById.get(id)) || undefined}>
              {(id && employeeListNameById.get(id)) || '—'}
            </Text>
          );
        },
      },
      {
        key: 'status',
        header: t('__new__.01-common.labels.status'),
        ta: 'center' as const,
        width: '110px',
        render: (item: PurchaseOrder) => {
          const status = findPurchaseOrderStatus(poStatus(item));
          return (
            <Box ta="center" pr="sm">
              <Badge color={status.color} variant="light" size="sm" styles={NO_CLAMP}>
                {t(status.labelKey)}
              </Badge>
            </Box>
          );
        },
      },
      ...(onShowItems
        ? [
            {
              key: '__items',
              header: '',
              width: '56px',
              ta: 'center' as const,
              render: (item: PurchaseOrder) => (
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={t('purchaseOrders.detail.viewItems')}
                  onClick={(e) => {
                    e.stopPropagation();
                    onShowItems(item);
                  }}
                >
                  <IconListDetails size={18} />
                </ActionIcon>
              ),
            },
          ]
        : []),
    ],
    [
      t,
      onShowItems,
      arrivals,
      employeeNameById,
      employeeListNameById,
      productByCode,
      getColumnFilter,
    ],
  );

  return (
    <DataTable
      resizableColumns={resizableColumns}
      withIndex
      noActions
      density={tableDensity()}
      maxHeight="calc(100vh - 250px)"
      viewportRef={viewportRef}
      data={orders as (PurchaseOrder & Record<string, unknown>)[]}
      columns={columns}
      isLoading={isLoading}
      emptyMessage={t('purchaseOrders.noItems')}
      onRowClick={(item) => navigate(ROUTES.PURCHASE_ORDERS.DETAIL.replace(':id', item.id))}
    />
  );
}
