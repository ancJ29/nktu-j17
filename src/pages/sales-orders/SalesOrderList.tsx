import { Box, Button, Group, SegmentedControl, Stack } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconDownload, IconTruckDelivery } from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '@/constants/routes';
import { getCurrentEmployeeId, getCurrentIsRoot } from '@/hooks/useCurrentEmployee';
import { useColumnFilterLabels } from '@/hooks/useColumnFilterLabels';
import { setSalesOrderQueryRange, useSalesOrderStore } from '@/stores/useSalesOrderStore';
import { EntityConflictError } from '@/stores/createEntityStore';
import { useIsRoot } from '@/hooks/useIsRoot';
import { useCustomerStore } from '@/stores/useCustomerStore';
import { useEmployeeStore } from '@/stores/useEmployeeStore';
import { useDeliveryRequestStore } from '@/stores/useDeliveryRequestStore';
import { ListPagination } from '@/components/custom/ListPagination';
import { LIST_LAZY_RENDER_CHUNK } from '@/config/listDefaults';
import { device, logger } from '@credo/base-ui/utils';
import { parseColumnFilters, useColumnFilters } from '@credo/base-ui/hooks';
import { exportSalesOrdersToExcel } from '@/utils/salesOrderExcel';
import { exportSalesOrdersToAccountingExcel } from '@/utils/salesOrderAccountingExcel';
import { useListFilter } from '@/hooks/useListFilter';
import { useSelectionMode } from '@/hooks/useRowSelection';
import { useTransactionalRangeRefetch } from '@/hooks/useTransactionalRangeRefetch';
import {
  DesktopFilterBar,
  type SelectFilter,
  type MultiSelectFilter,
} from '@/components/DesktopFilterBar';
import { DesktopFilterMorePopover } from '@/components/DesktopFilterMorePopover';
import { FilterPill } from '@/components/FilterPill';
import { ListPageHeader } from '@/components/ListPageHeader';
import { ListStatsCards, type ListStatCell } from '@/components/ListStatsCards';
import { StickyListChrome } from '@/components/StickyListChrome';
import {
  MobileFilterBar,
  type MobileFilterDef,
  type MobileMultiFilterDef,
} from '@/components/MobileFilterBar';
import { multiOptionFilter } from '@/components/mobileFilterDefs';
import { MobileFilterMoreDrawer } from '@/components/MobileFilterMoreDrawer';
import { QuickFilterChips, type QuickFilterChip } from '@/components/QuickFilterChips';
import { TransactionalFilterPillsRow } from '@/components/TransactionalFilterPillsRow';
import { type MoreFilterDef, type DateRangePreset } from '@/types/date-range';
import {
  EMPTY_DATE_RANGE,
  defaultLastNDaysRange,
  formatDateRangeLabel,
} from '@/utils/listFilterDateRange';
import {
  getPricingVatRate,
  getSalesOrderPicDepartments,
  getSalesOrderWarehouseStaffDepartments,
  isDeliveryRequestsEnabled,
  isInternalDeliveryAllowed,
  isPricingManagementEnabled,
  isSuggestedDeliveryDateAllowed,
  isWarehouseStaffAllowed,
  makeEmployeeDepartmentFilter,
  perms,
} from '@/utils/permission';
import { resolveSalesOrderCustomerName } from '@/utils/customerDisplay';
import { isSalesOrderBillingExempt, sumSalesOrderFinance } from '@/utils/salesOrderPricing';

import { collectVacuouslyCompletedSalesOrderIds } from './vacuousCompletionMarker';
import { BulkCreateDeliveryRequestModal } from './BulkCreateDeliveryRequestModal';
import { NKTUBulkCreateDeliveryRequestModal } from './NKTUBulkCreateDeliveryRequestModal';
import { useListScrollRestoration } from '@/hooks';
import { fetchWindowForPick } from '@/utils/fetchWindowForPick';
import { LIST_FETCH_WINDOW_DAYS } from '@/utils/statusSelectionForPick';
import { SalesOrderCardList } from './SalesOrderCardList';
import { SalesOrderDataTable } from './SalesOrderDataTable';
import { SalesOrderFinanceTotals } from './SalesOrderFinanceTotals';
import { PAYMENT_FILTERS, parsePaymentFilter } from './salesOrderPaymentFilter';
import { featureFlags } from '@/utils/features';
import { SalesOrderItemsPreviewDrawer } from './SalesOrderItemsPreviewDrawer';
import { salesOrderFieldOptions } from './useSalesOrderFieldOptions';
import { buildSalesOrderColumnFilterDefs } from './salesOrderColumnFilters';
import { useSalesOrderListFilters } from './useSalesOrderListFilters';
import {
  notConfirmedOrderIds,
  orderTakesDelivery,
} from '@/pages/delivery-requests/orderTakesDelivery';
import { RESOLVED_DELIVERY_REQUEST_VARIANT } from '@/pages/delivery-requests/deliveryRequestVariant';
import { buildOrdersWithDR, useDeliveryRequestSync } from './useDeliveryRequestSync';
import { advanceDeliveredSalesOrders } from './reconcileFromDeliveries';
import { useMyEmployee } from '@/hooks/useMyEmployee';
import type { SalesOrderListVariant, SalesOrderListView } from './salesOrderListVariant';
import type { DeliveryRequest, SalesOrder } from '@/types';

const isMobile = device.isMobile;
const NO_ROWS: SalesOrder[] = [];

const FETCH_WINDOW_DAYS = LIST_FETCH_WINDOW_DAYS;
const canCreate = perms.salesOrder.canCreate();

const canEditOrders = perms.salesOrder.canEdit();

const showPrice = isPricingManagementEnabled() && perms.salesOrder.canViewPrice();

const pricingVatRate = getPricingVatRate();
const canExport = perms.salesOrder.canExport();
const canViewAll = perms.salesOrder.canViewAll();
const canViewSelf = perms.salesOrder.canViewSelf();
const canViewSetComponentInventory = perms.salesOrder.canViewSetComponentInventory();
const deliveryEnabled = isDeliveryRequestsEnabled();

const canBulkCreateDeliveries = !isMobile && deliveryEnabled && perms.deliveryRequest.canCreate();

const canAutoCompleteOnList = deliveryEnabled && perms.salesOrder.canTransitionStatus();
const internalDeliveryAllowed = isInternalDeliveryAllowed();

const deliveryKindFilterEnabled = deliveryEnabled && internalDeliveryAllowed;
const suggestedDateAllowed = isSuggestedDeliveryDateAllowed();
const picEmployeeFilter = makeEmployeeDepartmentFilter(getSalesOrderPicDepartments());
const warehouseStaffAllowed = isWarehouseStaffAllowed();
const warehouseStaffEmployeeFilter = makeEmployeeDepartmentFilter(
  getSalesOrderWarehouseStaffDepartments(),
);
const { statusOptions, resolveStatus, resolveDeliveryMethod, tagOptions } = salesOrderFieldOptions;

export function SalesOrderList({ variant }: { variant: SalesOrderListVariant }) {
  const { t, i18n } = useTranslation();
  const scrollViewportRef = useListScrollRestoration(ROUTES.SALES_ORDERS.LIST);

  const isRootUser = useIsRoot();

  const [bulkDrOpened, { open: openBulkDr, close: closeBulkDr }] = useDisclosure(false);

  const [itemsOrder, setItemsOrder] = useState<SalesOrder | null>(null);

  const selection = useSelectionMode();
  const {
    selectionMode,
    selectedKeys: selectedIds,
    toggle: toggleRow,
    exitSelectionMode,
  } = selection;
  const enterSelectionMode = selection.enterSelectionMode;

  const {
    items: storeOrders,
    loading,
    initialized,
    error,
    cachedAt,
    loadAll,
    forceRefresh,
  } = useSalesOrderStore();

  const {
    items: customers,
    loadAll: loadCustomers,
    initialized: customersInit,
    getByCode: getCustomerByCode,
  } = useCustomerStore();
  const {
    items: employees,
    loadAll: loadEmployees,
    initialized: employeesInit,
  } = useEmployeeStore();

  const deliveryRequests = useDeliveryRequestStore((s) => s.items);

  const visibleStoreOrders = useMemo(() => {
    const live = storeOrders.filter((o) => !o.extra?.isDeleted);
    if (canViewAll) return live;
    if (!canViewSelf) return [];
    const me = getCurrentEmployeeId();
    if (!me) return [];
    return live.filter((o) => o.extra?.assignedStaff === me);
  }, [storeOrders]);

  const ordersWithDR = useMemo(() => buildOrdersWithDR(deliveryRequests), [deliveryRequests]);

  const filters = useSalesOrderListFilters(
    visibleStoreOrders,
    variant.defaultDateRangeDays,
    variant.internalDeliveryFirstSort,
    ordersWithDR,
    variant.statusBadge.freightIsExternal,
  );

  const viewOptions = [
    { value: 'ops', label: t('salesOrders.finance.viewOps') },
    ...(showPrice ? [{ value: 'finance', label: t('salesOrders.finance.viewFinance') }] : []),
    ...(variant.showWarehouseView
      ? [{ value: 'warehouse', label: t('salesOrders.finance.viewWarehouse') }]
      : []),
  ];
  const viewMode: SalesOrderListView = viewOptions.some((o) => o.value === filters.view)
    ? filters.view
    : 'ops';
  const financeMode = viewMode === 'finance';

  const paymentTermsOn = featureFlags.paymentTerms.enabled && financeMode;

  useEffect(() => {
    if (!initialized && !error) loadAll();
    if (!customersInit) loadCustomers();
    if (!employeesInit) loadEmployees();
  }, [initialized, error, loadAll, customersInit, loadCustomers, employeesInit, loadEmployees]);

  useEffect(() => {
    if (error) {
      notifications.show({
        color: 'red',
        title: t('salesOrders.notifications.fetchError'),
        message: '',
      });
    }
  }, [error, t]);

  const baseFetchRange = useMemo(() => defaultLastNDaysRange(FETCH_WINDOW_DAYS), []);

  const createdPickFrom = filters.createdDateRange.from?.getTime() ?? null;
  const deliveryPickFrom = filters.deliveryDateRange.from?.getTime() ?? null;
  const suggestedPickFrom = filters.suggestedDateRange.from?.getTime() ?? null;
  const fetchRange = useMemo(
    () =>
      fetchWindowForPick(
        baseFetchRange,
        [createdPickFrom, deliveryPickFrom, suggestedPickFrom].map((ms) => ({
          from: ms === null ? null : new Date(ms),
          to: null,
          preset: null,
        })),
      ),
    [baseFetchRange, createdPickFrom, deliveryPickFrom, suggestedPickFrom],
  );
  useTransactionalRangeRefetch({
    range: fetchRange,
    setStoreRange: setSalesOrderQueryRange,
    forceRefresh,
  });

  const needDeliveryRequests =
    canAutoCompleteOnList ||
    (canBulkCreateDeliveries && variant.bulkDrMode === 'selection') ||
    isRootUser ||
    (variant.showItemsPreview && itemsOrder !== null) ||
    filters.withoutDeliveryRequest;
  const { setWithoutDeliveryRequest } = filters;
  const { ready: drsReady, coversRange: drsCoverRange } = useDeliveryRequestSync({
    needed: needDeliveryRequests,
    fetchRange,
    filterOn: filters.withoutDeliveryRequest,

    onLoadFailed: () => {
      setWithoutDeliveryRequest(false);
      notifications.show({
        color: 'red',
        title: t('deliveryRequests.notifications.fetchError'),
        message: '',
      });
    },
  });

  const dataPending = filters.withoutDeliveryRequest && !drsCoverRange;

  const listOrders = dataPending ? NO_ROWS : filters.allOrders;

  const currentEmployee = useMyEmployee();
  const autoCompleteStartedRef = useRef(false);
  useEffect(() => {
    if (!canAutoCompleteOnList || !drsReady || !initialized) return;

    if (autoCompleteStartedRef.current || visibleStoreOrders.length === 0) return;
    autoCompleteStartedRef.current = true;
    void advanceDeliveredSalesOrders({
      orders: visibleStoreOrders,
      actor: currentEmployee ? { id: currentEmployee.id, name: currentEmployee.name } : undefined,
      t,
    }).then((completed) => {
      if (completed.length === 0) return;
      notifications.show({
        color: 'green',
        message: t('salesOrders.listAutoComplete.summary', {
          count: completed.length,
          orders: completed.join(', '),
        }),
      });
    });
  }, [drsReady, initialized, visibleStoreOrders, currentEmployee, t]);

  const columnFiltersShown = !isMobile && variant.showColumnHeaderFilters;
  const columnFilterLabels = useColumnFilterLabels();
  const columnFilterDefs = useMemo(
    () =>
      columnFiltersShown
        ? buildSalesOrderColumnFilterDefs({
            view: viewMode,
            priceVisible: showPrice,
            vatRate: pricingVatRate,
            termsOn: featureFlags.paymentTerms.enabled,
            invoiceIssuedLabel: t('salesOrders.billing.invoiceIssued'),
            labels: columnFilterLabels,
          })
        : [],
    [columnFiltersShown, viewMode, columnFilterLabels, t],
  );
  const columnFilterValues = useMemo(
    () => parseColumnFilters(filters.columnFilters),
    [filters.columnFilters],
  );
  const columnFilters = useColumnFilters(listOrders, columnFilterDefs, {
    value: columnFilterValues,
    onChange: filters.setColumnFilters,
  });

  const appliedColumnFilters = columnFilterDefs.some(
    (def) => (columnFilterValues[def.key]?.length ?? 0) > 0,
  )
    ? filters.columnFilters
    : '';

  const {
    search,
    setSearch,
    page,
    setPage,
    pageSize,
    setPageSize,
    filtered,
    paginated,
    totalPages,
    totalItems,
    hasMore,
    loadMore,
  } = useListFilter(listOrders, {
    filters: {
      status: filters.statusFilter,
      customer: filters.customerFilter,
      staff: filters.staffFilter,
      warehouseStaff: filters.warehouseStaffFilter,
      columnFilters: appliedColumnFilters,
    },
    filterFn: columnFilters.predicate,
    searchFields: (item) => [
      item.orderNumber,
      item.extra?.customerPONumber ?? '',
      resolveSalesOrderCustomerName(item, getCustomerByCode) ?? '',
    ],

    search: filters.search,
    onSearchChange: filters.setSearch,
    page: filters.page,
    onPageChange: filters.setPage,

    lazyKey: ROUTES.SALES_ORDERS.LIST,
  });

  const loadingMoreLabel = t('__new__.01-common.list.loadingMore', {
    chunk: Math.min(totalItems - paginated.length, LIST_LAZY_RENDER_CHUNK),
    total: totalItems,
  });

  const clearAll = filters.clearFilters;

  const hasActiveFilters = filters.hasActiveFilters || !!search || appliedColumnFilters !== '';

  const financeSummary = useMemo(() => sumSalesOrderFinance(filtered, pricingVatRate), [filtered]);

  const handleToggleBillingExempt = useCallback(
    async (order: SalesOrder) => {
      const nextExempt = !isSalesOrderBillingExempt(order.extra);
      const { billingNotRequired: _drop, ...restExtra } = order.extra ?? {};
      const nextExtra = nextExempt ? { ...restExtra, billingNotRequired: true } : restExtra;
      try {
        await useSalesOrderStore.getState().updateSafely({
          id: order.id,
          version: order.version,
          patch: { extra: nextExtra },
        });
      } catch (err) {
        if (err instanceof EntityConflictError) {
          notifications.show({
            color: 'yellow',
            title: t('common.conflict.title'),
            message: t('common.conflict.message'),
            autoClose: 8000,
          });
          forceRefresh();
        } else {
          logger.error('Toggle sales-order billing-exempt failed:', err);
          notifications.show({
            color: 'red',
            message: t('salesOrders.finance.exemptError'),
          });
        }
      }
    },
    [t, forceRefresh],
  );

  const itemsOrderDRs = useMemo<DeliveryRequest[]>(() => {
    if (!itemsOrder) return [];
    return deliveryRequests.filter(
      (d) => d.salesOrderId === itemsOrder.id && !d.extra?.isDeleted,
    ) as DeliveryRequest[];
  }, [itemsOrder, deliveryRequests]);

  const vacuousCompletionIds = useMemo(
    () =>
      isRootUser && drsReady
        ? collectVacuouslyCompletedSalesOrderIds(paginated, ordersWithDR)
        : undefined,
    [isRootUser, drsReady, paginated, ordersWithDR],
  );

  const selectedOrders = useMemo(
    () =>
      filtered.filter(
        (o) =>
          selectedIds.has(o.id) &&
          !ordersWithDR.has(o.id) &&
          orderTakesDelivery(o, RESOLVED_DELIVERY_REQUEST_VARIANT),
      ),
    [filtered, selectedIds, ordersWithDR],
  );

  const pageOrders = hasMore ? filtered : paginated;

  const notConfirmedIds = useMemo(
    () => notConfirmedOrderIds(pageOrders, RESOLVED_DELIVERY_REQUEST_VARIANT),
    [pageOrders],
  );
  const selectableOnPage = useMemo(
    () => pageOrders.filter((o) => !ordersWithDR.has(o.id) && !notConfirmedIds.has(o.id)),
    [pageOrders, ordersWithDR, notConfirmedIds],
  );
  const selectableOnPageIds = useMemo(() => selectableOnPage.map((o) => o.id), [selectableOnPage]);
  const { allSelected: allPageSelected, someSelected: somePageSelected } =
    selection.headerState(selectableOnPageIds);
  const toggleAllOnPage = useCallback(
    () => selection.toggleAllIn(selectableOnPageIds),
    [selection, selectableOnPageIds],
  );

  const statusFilterData = useMemo(
    () => statusOptions.map((s) => ({ value: s.value, label: s.label })),
    [],
  );

  const customerFilterData = useMemo(
    () =>
      customers
        .filter((c) => c.isActive)
        .map((c) => ({ value: c.code, label: c.extra?.shortName || c.name })),
    [customers],
  );

  const staffFilterData = useMemo(
    () => employees.filter(picEmployeeFilter).map((e) => ({ value: e.id, label: e.name })),
    [employees],
  );

  const warehouseStaffFilterData = useMemo(
    () =>
      warehouseStaffAllowed
        ? employees
            .filter(warehouseStaffEmployeeFilter)
            .map((e) => ({ value: e.id, label: e.name }))
        : [],
    [employees],
  );

  const employeeNames = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of employees) m.set(e.id, e.name);
    return m;
  }, [employees]);

  const employeeCodes = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of employees) m.set(e.id, e.code);
    return m;
  }, [employees]);
  const myDepartment = useMemo(() => {
    const me = getCurrentEmployeeId();
    return me ? (employees.find((e) => e.id === me)?.department ?? null) : null;
  }, [employees]);
  const canAccountingExport =
    !!variant.accountingExport &&
    (getCurrentIsRoot() ||
      (!!myDepartment && variant.accountingExport.allowedDepartments.includes(myDepartment)));

  const handleAccountingExport = useCallback(() => {
    if (filtered.length === 0) {
      notifications.show({
        color: 'yellow',
        message: t('__new__.07-entities.salesOrders.notifications.exportEmpty'),
      });
      return;
    }
    try {
      exportSalesOrdersToAccountingExcel(filtered, {
        getCustomerByCode,
        employeeCodes,
        fallbackVatRate: getPricingVatRate(),
        resolveStatus,
      });
      notifications.show({
        color: 'green',
        message: t('__new__.07-entities.salesOrders.notifications.exportSuccess', {
          count: filtered.length,
        }),
      });
    } catch (err) {
      logger.error('Sales order accounting export failed:', err);
      notifications.show({
        color: 'red',
        message: t('__new__.07-entities.salesOrders.notifications.exportError'),
      });
    }
  }, [filtered, getCustomerByCode, employeeCodes, t]);

  const handleExport = useCallback(() => {
    if (filtered.length === 0) {
      notifications.show({
        color: 'yellow',
        message: t('__new__.07-entities.salesOrders.notifications.exportEmpty'),
      });
      return;
    }
    try {
      const exportable = canViewSetComponentInventory
        ? filtered
        : filtered.map((o) => ({
            ...o,
            items: (o.items ?? []).filter((it) => it.role !== 'set-component'),
          }));
      exportSalesOrdersToExcel(exportable, {
        language: i18n.language,
        resolveStatus,
        resolveDeliveryMethod,
        employeeNames,
        getCustomerByCode,
        tagOptions,
        pricingEnabled: showPrice,
        warehouseStaffEnabled: warehouseStaffAllowed,
      });
      notifications.show({
        color: 'green',
        message: t('__new__.07-entities.salesOrders.notifications.exportSuccess', {
          count: filtered.length,
        }),
      });
    } catch (err) {
      logger.error('Sales order export failed:', err);
      notifications.show({
        color: 'red',
        message: t('__new__.07-entities.salesOrders.notifications.exportError'),
      });
    }
  }, [filtered, i18n.language, employeeNames, getCustomerByCode, t]);

  const statsCells = useMemo<ListStatCell[]>(() => {
    const byCounts: Record<string, number> = {};
    for (const o of filtered) {
      const s = o.extra?.status ?? 'unknown';
      byCounts[s] = (byCounts[s] ?? 0) + 1;
    }
    const statusCells: ListStatCell[] = statusOptions
      .filter((s) => s.stage !== 'COMPLETED' && s.stage !== 'EXCEPTIONAL')
      .slice(0, 3)
      .map((s) => ({
        key: s.value,
        label: s.label,
        value: byCounts[s.value] ?? 0,
        color: s.color,
      }));
    return [
      { key: 'total', label: t('salesOrders.stats.total'), value: filtered.length },
      ...statusCells,
    ];
  }, [filtered, t]);

  const statusPlaceholder = useMemo(() => {
    if (filters.statusReadsAsAll) return t('common.filters.allButCancelledOldDate');
    if (filters.statusFilter.length === 0) return t('common.filters.all');
    if (filters.statusFilter.length === 1) return resolveStatus(filters.statusFilter[0]).label;
    return t('common.filters.statusCount', { count: filters.statusFilter.length });
  }, [filters.statusFilter, filters.statusReadsAsAll, t]);

  const presetLabels: Partial<Record<DateRangePreset, string>> = {
    today: t('common.datePreset.today'),
    ...(variant.showExtraDatePresets && {
      yesterday: t('common.datePreset.yesterday'),
      tomorrow: t('common.datePreset.tomorrow'),
    }),
    thisWeek: t('common.datePreset.thisWeek'),
    ...(variant.showExtraDatePresets && { lastWeek: t('common.datePreset.lastWeek') }),
    nextWeek: t('common.datePreset.nextWeek'),
    custom: t('salesOrders.datePreset.custom'),
  };

  const desktopFilters: (SelectFilter | MultiSelectFilter)[] = [
    {
      value: filters.statusFilter,
      onChange: filters.setStatusFilter,
      data: statusFilterData,
      placeholder: statusPlaceholder,
      visible: statusFilterData.length > 0,
      multi: true,
    },
    {
      value: filters.staffFilter,
      onChange: filters.setStaffFilter,
      data: staffFilterData,
      placeholder: t('salesOrders.filterStaff'),

      visible: canViewAll && staffFilterData.length > 0,
      searchable: true,
    },
    {
      value: filters.warehouseStaffFilter,
      onChange: filters.setWarehouseStaffFilter,
      data: warehouseStaffFilterData,
      placeholder: t('salesOrders.columns.warehouseStaff'),

      visible: warehouseStaffFilterData.length > 0 || !!filters.warehouseStaffFilter,
      searchable: true,
    },
  ];

  const mobileFilters: (MobileFilterDef | MobileMultiFilterDef)[] = [
    multiOptionFilter({
      title: t('__new__.01-common.labels.status'),
      displayValue: statusPlaceholder,
      value: filters.statusFilter,
      options: statusFilterData,
      onChange: filters.setStatusFilter,
      allLabel: t('common.filters.all'),
      visible: statusFilterData.length > 0,
    }),
  ];

  const paymentMoreFilter: MoreFilterDef[] = paymentTermsOn
    ? [
        {
          type: 'select',
          key: 'payment',
          title: t('salesOrders.finance.filterPayment'),
          placeholder: t('salesOrders.finance.filterPayment'),
          value: filters.paymentFilter ?? null,
          options: PAYMENT_FILTERS.map((value) => ({
            value,
            label: t(
              value === 'unpaid'
                ? 'salesOrders.finance.filterPaymentUnpaid'
                : value === 'overdue'
                  ? 'salesOrders.finance.filterPaymentOverdue'
                  : 'salesOrders.finance.filterPaymentPaid',
            ),
          })),
          onChange: (v: string | null) => filters.setPaymentFilter(parsePaymentFilter(v) ?? null),
        },
      ]
    : [];

  const customerMoreFilter: MoreFilterDef = {
    type: 'select',
    key: 'customer',
    title: t('common.labels.customer'),
    placeholder: t('common.labels.customer'),
    value: filters.customerFilter,
    options: customerFilterData,
    onChange: filters.setCustomerFilter,
  };

  const deliveryKindMoreFilter: MoreFilterDef[] = deliveryKindFilterEnabled
    ? [
        {
          type: 'select',
          key: 'deliveryKind',
          title: t('salesOrders.detail.deliveryMethod'),
          placeholder: t('salesOrders.detail.deliveryMethod'),
          value: filters.deliveryKind === 'all' ? null : filters.deliveryKind,
          options: [
            {
              value: 'internal',
              label: t('__new__.07-entities.salesOrders.list.filterInternalDelivery'),
            },
            {
              value: 'external',
              label: t('__new__.07-entities.salesOrders.list.filterExternalDelivery'),
            },
          ],
          onChange: (v: string | null) =>
            filters.setDeliveryKind(v === 'internal' || v === 'external' ? v : 'all'),
        },
      ]
    : [];

  const noDeliveryRequestMoreFilter: MoreFilterDef[] = deliveryEnabled
    ? [
        {
          type: 'switch',
          key: 'noDeliveryRequest',
          title: t('__new__.07-entities.salesOrders.list.filterNoDeliveryRequest'),
          value: filters.withoutDeliveryRequest,
          onChange: filters.setWithoutDeliveryRequest,
        },
      ]
    : [];

  const dateAndUrgentFilters: MoreFilterDef[] = [
    {
      type: 'dateRange',
      key: 'createdDate',
      title: t('salesOrders.columns.orderDate'),
      value: filters.createdDateRange,
      onChange: filters.setCreatedDateRange,
    },
    {
      type: 'dateRange',
      key: 'deliveryDate',
      title: t('salesOrders.columns.deliveryDate'),
      value: filters.deliveryDateRange,
      onChange: filters.setDeliveryDateRange,
    },
    ...(suggestedDateAllowed
      ? ([
          {
            type: 'dateRange',
            key: 'suggestedDate',
            title: t('salesOrders.detail.suggestedDeliveryDate'),
            value: filters.suggestedDateRange,
            onChange: filters.setSuggestedDateRange,
          },
        ] satisfies MoreFilterDef[])
      : []),
    {
      type: 'switch',
      key: 'urgent',
      title: t('salesOrders.filterUrgentOnly'),
      value: filters.urgentOnly,
      onChange: filters.setUrgentOnly,
      color: 'red',
    },
  ];

  const mobileQuickChips: QuickFilterChip[] = useMemo(() => {
    const chips: QuickFilterChip[] = [
      {
        key: 'urgent',
        label: t('salesOrders.filterUrgentOnly'),
        active: filters.urgentOnly,
        onClick: () => filters.setUrgentOnly(!filters.urgentOnly),
      },
    ];
    if (deliveryKindFilterEnabled) {
      chips.push(
        {
          key: 'internal',
          label: t('__new__.07-entities.salesOrders.list.filterInternalDelivery'),
          active: filters.deliveryKind === 'internal',
          onClick: () =>
            filters.setDeliveryKind(filters.deliveryKind === 'internal' ? 'all' : 'internal'),
        },
        {
          key: 'external',
          label: t('__new__.07-entities.salesOrders.list.filterExternalDelivery'),
          active: filters.deliveryKind === 'external',
          onClick: () =>
            filters.setDeliveryKind(filters.deliveryKind === 'external' ? 'all' : 'external'),
        },
      );
    }
    return chips;
  }, [filters, t]);

  const mobileMoreFilters: MoreFilterDef[] = [
    customerMoreFilter,
    ...paymentMoreFilter,

    ...(canViewAll
      ? ([
          {
            type: 'select',
            key: 'staff',
            title: t('salesOrders.filterStaff'),
            placeholder: t('salesOrders.filterStaff'),
            value: filters.staffFilter,
            options: staffFilterData,
            onChange: filters.setStaffFilter,
          },
        ] satisfies MoreFilterDef[])
      : []),
    ...(warehouseStaffFilterData.length > 0 || filters.warehouseStaffFilter
      ? ([
          {
            type: 'select',
            key: 'warehouseStaff',
            title: t('salesOrders.columns.warehouseStaff'),
            placeholder: t('salesOrders.columns.warehouseStaff'),
            value: filters.warehouseStaffFilter,
            options: warehouseStaffFilterData,
            onChange: filters.setWarehouseStaffFilter,
          },
        ] satisfies MoreFilterDef[])
      : []),
    ...noDeliveryRequestMoreFilter,

    ...dateAndUrgentFilters.filter((f) => f.key !== 'urgent'),
  ];

  const showStatusPills = !isMobile && !filters.statusFilterIsDefault;
  const showUrgentPill = !isMobile;

  const showDeliveryKindPill = !isMobile || !deliveryKindFilterEnabled;

  return (
    <Stack gap={isMobile ? 'md' : 'lg'}>
      <StickyListChrome>
        <ListPageHeader
          title={t('salesOrders.title')}
          cachedAt={cachedAt}
          loading={loading}
          onRefresh={() => {
            void forceRefresh();

            if (filters.withoutDeliveryRequest)
              void useDeliveryRequestStore.getState().forceRefresh();
          }}
          extraActions={
            <>
              {canBulkCreateDeliveries &&
                (variant.bulkDrMode === 'selection' ? (
                  selectionMode ? (
                    <>
                      <Button variant="default" size="sm" onClick={exitSelectionMode}>
                        {t('common.actions.cancel')}
                      </Button>
                      <Button
                        size="sm"
                        leftSection={<IconTruckDelivery size={16} />}
                        onClick={openBulkDr}
                        disabled={selectedOrders.length === 0}
                      >
                        {t('deliveryRequests.bulkCreate.createButton', {
                          count: selectedOrders.length,
                        })}
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="default"
                      size="sm"
                      leftSection={<IconTruckDelivery size={16} />}
                      onClick={enterSelectionMode}
                    >
                      {t('deliveryRequests.bulkCreate.openButton')}
                    </Button>
                  )
                ) : (
                  <Button
                    variant="default"
                    size="sm"
                    leftSection={<IconTruckDelivery size={16} />}
                    onClick={openBulkDr}
                    disabled={dataPending}
                  >
                    {t('deliveryRequests.bulkCreate.openButton')}
                  </Button>
                ))}
              {canExport && (
                <Button
                  variant="default"
                  size="sm"
                  leftSection={<IconDownload size={16} />}
                  onClick={handleExport}
                  disabled={filtered.length === 0}
                >
                  {t('common.actions.exportExcel')}
                </Button>
              )}
              {canAccountingExport && (
                <Button
                  variant="default"
                  size="sm"
                  leftSection={<IconDownload size={16} />}
                  onClick={handleAccountingExport}
                  disabled={filtered.length === 0}
                >
                  {t('__new__.01-common.actions.exportAccounting')}
                </Button>
              )}
            </>
          }
          createCta={{
            to: ROUTES.SALES_ORDERS.NEW,
            label: t('salesOrders.addItem'),
            enabled: canCreate,
          }}
        />

        {viewOptions.length > 1 && (
          <Group justify="flex-start">
            <SegmentedControl
              size="sm"
              value={viewMode}
              onChange={(v) => filters.setView(v as SalesOrderListView)}
              data={viewOptions}
            />
          </Group>
        )}

        {variant.showStatsCards && <ListStatsCards visible={initialized} cells={statsCells} />}

        {isMobile && <QuickFilterChips chips={mobileQuickChips} />}

        {/* Filter bar */}
        {isMobile ? (
          <MobileFilterBar
            recordCount={filters.allOrders.length}
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={t('__new__.07-entities.salesOrders.list.searchPlaceholder')}
            hideStatus
            filters={mobileFilters}
            moreSection={
              <MobileFilterMoreDrawer
                filters={mobileMoreFilters}
                drawerTitle={t('common.filters.more')}
                applyLabel={t('common.filters.apply')}
                presetLabels={presetLabels}
              />
            }
            hasActiveFilters={hasActiveFilters}
            onClear={clearAll}
            labelChips
          />
        ) : (
          <DesktopFilterBar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={t('__new__.07-entities.salesOrders.list.searchPlaceholder')}
            searchMinWidth={200}
            hideStatus
            filters={desktopFilters}
            moreSection={
              <DesktopFilterMorePopover
                filters={[
                  customerMoreFilter,
                  ...paymentMoreFilter,
                  ...deliveryKindMoreFilter,
                  ...noDeliveryRequestMoreFilter,
                  ...dateAndUrgentFilters,
                ]}
                presetLabels={presetLabels}
                twoColumns
              />
            }
            hasActiveFilters={hasActiveFilters}
            onClear={clearAll}
          />
        )}

        <TransactionalFilterPillsRow
          defaultRange={{
            label: t('salesOrders.columns.orderDate'),
            range: filters.createdDateRange,
            presetLabels,
          }}
        >
          {showStatusPills &&
            filters.statusFilter.map((sf) => (
              <FilterPill
                key={sf}
                onClose={() =>
                  filters.setStatusFilter(filters.statusFilter.filter((v) => v !== sf))
                }
              >
                {resolveStatus(sf).label}
              </FilterPill>
            ))}
          {filters.customerFilter && (
            <FilterPill onClose={() => filters.setCustomerFilter(null)}>
              {customerFilterData.find((c) => c.value === filters.customerFilter)?.label ??
                filters.customerFilter}
            </FilterPill>
          )}
          {canViewAll && filters.staffFilter && (
            <FilterPill onClose={() => filters.setStaffFilter(null)}>
              {staffFilterData.find((e) => e.value === filters.staffFilter)?.label ??
                employeeNames.get(filters.staffFilter) ??
                filters.staffFilter}
            </FilterPill>
          )}
          {filters.warehouseStaffFilter && (
            <FilterPill onClose={() => filters.setWarehouseStaffFilter(null)}>
              {t('salesOrders.columns.warehouseStaff')}:{' '}
              {employeeNames.get(filters.warehouseStaffFilter) ?? filters.warehouseStaffFilter}
            </FilterPill>
          )}
          {showUrgentPill && filters.urgentOnly && (
            <FilterPill color="red" onClose={() => filters.setUrgentOnly(false)}>
              {t('salesOrders.filterUrgentOnly')}
            </FilterPill>
          )}
          {showDeliveryKindPill && filters.deliveryKind !== 'all' && (
            <FilterPill onClose={() => filters.setDeliveryKind('all')}>
              {filters.deliveryKind === 'internal'
                ? t('__new__.07-entities.salesOrders.list.filterInternalDelivery')
                : t('__new__.07-entities.salesOrders.list.filterExternalDelivery')}
            </FilterPill>
          )}
          {paymentTermsOn && filters.paymentFilter && (
            <FilterPill onClose={() => filters.setPaymentFilter(null)}>
              {t('salesOrders.finance.filterPayment')}:{' '}
              {t(
                filters.paymentFilter === 'unpaid'
                  ? 'salesOrders.finance.filterPaymentUnpaid'
                  : filters.paymentFilter === 'overdue'
                    ? 'salesOrders.finance.filterPaymentOverdue'
                    : 'salesOrders.finance.filterPaymentPaid',
              )}
            </FilterPill>
          )}
          {filters.withoutDeliveryRequest && (
            <FilterPill onClose={() => filters.setWithoutDeliveryRequest(false)}>
              {t('__new__.07-entities.salesOrders.list.filterNoDeliveryRequest')}
            </FilterPill>
          )}
          {filters.deliveryDateRange.preset && (
            <FilterPill onClose={() => filters.setDeliveryDateRange(EMPTY_DATE_RANGE)}>
              {t('salesOrders.columns.deliveryDate')}:{' '}
              {formatDateRangeLabel(filters.deliveryDateRange, presetLabels)}
            </FilterPill>
          )}
          {filters.suggestedDateRange.preset && (
            <FilterPill onClose={() => filters.setSuggestedDateRange(EMPTY_DATE_RANGE)}>
              {t('salesOrders.detail.suggestedDeliveryDate')}:{' '}
              {formatDateRangeLabel(filters.suggestedDateRange, presetLabels)}
            </FilterPill>
          )}
        </TransactionalFilterPillsRow>
      </StickyListChrome>

      {isMobile ? (
        <SalesOrderCardList
          orders={paginated}
          isLoading={(loading && !initialized) || dataPending}
          resolveStatus={resolveStatus}
          resolveDeliveryMethod={resolveDeliveryMethod}
          employees={employees}
          tagOptions={tagOptions}
          showCheatMarker={isRootUser}
          vacuousCompletionIds={vacuousCompletionIds}
          view={viewMode}
          onToggleBillingExempt={canEditOrders ? handleToggleBillingExempt : undefined}
          statusBadgeVariant={variant.statusBadge}
          hasMore={hasMore}
          onLoadMore={loadMore}
          loadingMoreLabel={loadingMoreLabel}
          {...(variant.showItemsPreview && !financeMode && { onShowItems: setItemsOrder })}
        />
      ) : (
        <Box style={{ isolation: 'isolate' }}>
          <SalesOrderDataTable
            orders={paginated}
            isLoading={(loading && !initialized) || dataPending}
            viewportRef={scrollViewportRef}
            resolveStatus={resolveStatus}
            resolveDeliveryMethod={resolveDeliveryMethod}
            employees={employees}
            tagOptions={tagOptions}
            showCheatMarker={isRootUser}
            vacuousCompletionIds={vacuousCompletionIds}
            sortField={filters.sortField}
            onSortChange={filters.setSortField}
            view={viewMode}
            dateColumns={variant.dateColumns}
            showPaymentColumns={variant.showPaymentColumns}
            statusBadgeVariant={variant.statusBadge}
            getColumnFilter={columnFilters.filterFor}
            hasMore={hasMore}
            onLoadMore={loadMore}
            loadingMoreLabel={loadingMoreLabel}
            {...(variant.showItemsPreview && !financeMode && { onShowItems: setItemsOrder })}
            {...(variant.bulkDrMode === 'selection' && {
              selectable: canBulkCreateDeliveries && selectionMode,
              selectedIds,
              onToggleRow: toggleRow,
              onToggleAll: toggleAllOnPage,
              allSelected: allPageSelected,
              someSelected: somePageSelected,
              disabledIds: ordersWithDR,
              notConfirmedIds,
            })}
          />
        </Box>
      )}

      <ListPagination
        page={page}
        totalPages={totalPages}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />

      {financeMode && (
        <SalesOrderFinanceTotals summary={financeSummary} showOutstanding={paymentTermsOn} />
      )}

      {canBulkCreateDeliveries &&
        (variant.bulkDrMode === 'selection' ? (
          <NKTUBulkCreateDeliveryRequestModal
            opened={bulkDrOpened}
            onClose={closeBulkDr}
            salesOrders={selectedOrders}
            getCustomerByCode={getCustomerByCode}
            onCreated={exitSelectionMode}
            t={t}
          />
        ) : (
          <BulkCreateDeliveryRequestModal
            opened={bulkDrOpened}
            onClose={closeBulkDr}
            salesOrders={filtered}
            getCustomerByCode={getCustomerByCode}
            resolveStatus={resolveStatus}
            t={t}
          />
        ))}

      {variant.showItemsPreview && (
        <SalesOrderItemsPreviewDrawer
          order={itemsOrder}
          onClose={() => setItemsOrder(null)}
          customerName={
            itemsOrder ? resolveSalesOrderCustomerName(itemsOrder, getCustomerByCode) : undefined
          }
          linkedDRs={itemsOrderDRs}
          drsLoaded={drsReady}
          statusBadgeVariant={variant.statusBadge}
        />
      )}
    </Stack>
  );
}
