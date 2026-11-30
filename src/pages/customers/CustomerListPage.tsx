import { Button, Stack } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '@/constants/routes';
import { useCustomerStore } from '@/stores/useCustomerStore';
import { ListPagination } from '@/components/custom/ListPagination';
import { device } from '@credo/base-ui/utils';
import { useCachedListFilters } from '@/hooks/useCachedListFilters';
import { useListFilter } from '@/hooks/useListFilter';
import { DesktopFilterBar } from '@/components/DesktopFilterBar';
import { ListPageHeader } from '@/components/ListPageHeader';
import { StickyListChrome } from '@/components/StickyListChrome';
import { MobileFilterBar } from '@/components/MobileFilterBar';
import { perms } from '@/utils/permission';
import { logActivity } from '@/utils/activityLogger';
import { exportCustomersToExcel } from '@/utils/customerExcel';

import { useListScrollRestoration } from '@/hooks';
import { CustomerCardList } from './CustomerCardList';
import { CustomerDataTable } from './CustomerDataTable';

const isMobile = device.isMobile;
const canCreate = perms.customer.canCreate();

const canExport = perms.customer.canExport();

type FilterStatus = 'all' | 'active' | 'inactive';

type CustomerFilters = {
  status: FilterStatus;
  search: string;
  page: number;
};
const FILTER_DEFAULTS: CustomerFilters = { status: 'all', search: '', page: 1 };

export function CustomerListPage() {
  const { t, i18n } = useTranslation();
  const scrollViewportRef = useListScrollRestoration(ROUTES.CUSTOMERS.LIST);
  const {
    items: allCustomers,
    loading,
    initialized,
    error,
    cachedAt,
    loadAll,
    forceRefresh,
  } = useCustomerStore();

  const {
    state: filterState,
    updateState,
    clearFilters,
  } = useCachedListFilters('cmngt:customer-list-filters', FILTER_DEFAULTS);
  const filter = filterState.status;
  const setFilter = useCallback((v: FilterStatus) => updateState({ status: v }), [updateState]);
  const onSearchChange = useCallback((v: string) => updateState({ search: v }), [updateState]);

  const onPageChange = useCallback((p: number) => updateState({ page: p }), [updateState]);

  const showAddress = useMemo(
    () => allCustomers.some((c) => !!(c.address || c.extra?.addressGoogleMapUrl)),
    [allCustomers],
  );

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
  } = useListFilter(allCustomers, {
    filters: { status: filter },
    filterFn: (item, f) => {
      if (item.extra?.isDeleted) return false;
      if (f.status === 'active' && !item.isActive) return false;
      if (f.status === 'inactive' && item.isActive) return false;
      return true;
    },
    searchFields: (item) => [
      item.name,
      item.code,
      item.extra?.shortName,
      item.phone,
      item.contactPerson,
      item.address,
    ],
    search: filterState.search,
    onSearchChange,
    page: filterState.page,
    onPageChange,
  });

  const [isExporting, setIsExporting] = useState(false);
  const handleExport = useCallback(() => {
    setIsExporting(true);
    try {
      const count = exportCustomersToExcel(filtered, { language: i18n.language });
      logActivity('customer.export', undefined, { count });
    } catch {
      notifications.show({
        color: 'red',
        message: t('customers.notifications.exportError'),
      });
    } finally {
      setIsExporting(false);
    }
  }, [filtered, i18n.language, t]);

  useEffect(() => {
    if (!initialized && !error) loadAll();
  }, [initialized, error, loadAll]);

  useEffect(() => {
    if (error)
      notifications.show({
        color: 'red',
        title: t('customers.notifications.fetchError'),
        message: '',
      });
  }, [error, t]);

  return (
    <Stack gap={isMobile ? 'md' : 'lg'}>
      <StickyListChrome>
        <ListPageHeader
          title={t('common.labels.customer')}
          cachedAt={cachedAt}
          loading={loading}
          onRefresh={forceRefresh}
          extraActions={
            canExport ? (
              <Button
                variant="default"
                size="sm"
                leftSection={<IconDownload size={16} />}
                onClick={handleExport}
                loading={isExporting}
                disabled={filtered.length === 0}
              >
                {t('common.actions.exportExcel')}
              </Button>
            ) : undefined
          }
          createCta={{
            to: ROUTES.CUSTOMERS.NEW,
            label: t('customers.addItem'),
            enabled: canCreate,
            // No mobile create CTA — the form page redirects mobile users
            // (mobile-workflow.md), so any mobile affordance is a dead tap.
          }}
        />

        {isMobile ? (
          <MobileFilterBar
            recordCount={allCustomers.length}
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={t('__new__.07-entities.customers.list.searchPlaceholder')}
            status={filter}
            onStatusChange={setFilter}
            statusTitle={t('__new__.01-common.labels.status')}
            statusLabels={{
              all: t('common.filters.all'),
              active: t('__new__.01-common.labels.active'),
              inactive: t('__new__.01-common.labels.inactive'),
            }}
            onClear={clearFilters}
            labelChips
          />
        ) : (
          <DesktopFilterBar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={t('__new__.07-entities.customers.list.searchPlaceholder')}
            status={filter}
            onStatusChange={setFilter}
            statusLabels={{
              all: t('common.filters.all'),
              active: t('__new__.01-common.labels.active'),
              inactive: t('__new__.01-common.labels.inactive'),
            }}
            onClear={clearFilters}
          />
        )}
      </StickyListChrome>

      {isMobile ? (
        <CustomerCardList customers={paginated} isLoading={loading && !initialized} />
      ) : (
        <CustomerDataTable
          customers={paginated}
          showAddress={showAddress}
          isLoading={loading && !initialized}
          viewportRef={scrollViewportRef}
        />
      )}

      <ListPagination
        page={page}
        totalPages={totalPages}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </Stack>
  );
}
