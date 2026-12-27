import React, { useMemo } from 'react';

import { useNavigate } from 'react-router';

import { Group, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';

import { ROUTES } from '@/constants/routes';
import { ActiveBadge } from '@/components/badges';
import type { Employee } from '@/types';

import { DataTable, PhoneNumber } from '@credo/base-ui/components';
import { hasDepartmentForEmployees } from '@/utils/permission';
import { useColumnWidths } from '@/hooks/useColumnWidths';

const hasDepartment = hasDepartmentForEmployees();

type EmployeeDataTableProps = {
  readonly employees: Employee[];
  readonly isLoading?: boolean;
  readonly resolveDepartment?: (value: string | undefined | null) => string;

  readonly viewportRef?: React.Ref<HTMLDivElement>;
  readonly hasMore?: boolean;
  readonly onLoadMore?: () => void;
  readonly loadingMoreLabel?: string;
};

export function EmployeeDataTable({
  employees,
  isLoading,
  resolveDepartment,
  viewportRef,
  hasMore,
  onLoadMore,
  loadingMoreLabel,
}: EmployeeDataTableProps) {
  const { t } = useTranslation();
  const resizableColumns = useColumnWidths('employees');
  const navigate = useNavigate();

  const columns = useMemo(
    () =>
      [
        {
          key: 'name',
          header: t('employees.columns.name'),
          width: '250px',
          render: (emp: Employee) => (
            <Group gap="xs" wrap="nowrap" align="center">
              <Text fz="md" fw={500} lh={1.25}>
                {emp.name}
              </Text>
            </Group>
          ),
        },
        ...(hasDepartment
          ? [
              {
                key: 'department',
                header: t('common.labels.department'),
                render: resolveDepartment
                  ? (emp: Employee) => <Text size="sm">{resolveDepartment(emp.department)}</Text>
                  : undefined,
                accessor: resolveDepartment ? undefined : ('department' as keyof Employee),
              },
            ]
          : []),
        {
          key: 'phone',
          header: t('common.labels.phone'),
          render: (emp: Employee) => {
            const work = emp.phone?.trim() || '';
            const personal = emp.extra?.personalPhoneNumber?.trim() || '';
            if (!work && !personal) return <Text size="sm">-</Text>;

            const showLabels = !!work && !!personal;
            return (
              <Stack gap={2}>
                {work && (
                  <Group gap={6} wrap="nowrap" align="baseline">
                    {showLabels && (
                      <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
                        {t('employees.columns.phoneLabelWork')}
                      </Text>
                    )}
                    <PhoneNumber
                      value={work}
                      size="sm"
                      c="dimmed"
                      copyTooltip={t('common.actions.copy')}
                      copiedTooltip={t('common.labels.copied')}
                    />
                  </Group>
                )}
                {personal && (
                  <Group gap={6} wrap="nowrap" align="baseline">
                    {showLabels && (
                      <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
                        {t('employees.columns.phoneLabelPersonal')}
                      </Text>
                    )}
                    <PhoneNumber
                      value={personal}
                      size="sm"
                      c="dimmed"
                      copyTooltip={t('common.actions.copy')}
                      copiedTooltip={t('common.labels.copied')}
                    />
                  </Group>
                )}
              </Stack>
            );
          },
        },
        {
          key: 'status',
          header: t('__new__.01-common.labels.status'),
          ta: 'center',
          width: '160px',
          render: (emp: Employee) => (
            <Group justify="center" wrap="nowrap">
              <ActiveBadge
                isActive={emp.isActive}
                activeLabel={t('__new__.01-common.labels.active')}
                inactiveLabel={t('__new__.01-common.labels.inactive')}
                size="sm"
              />
            </Group>
          ),
        },
      ] as {
        key: string;
        header: string;
        render: (emp: Employee) => React.ReactNode;
        ta?: 'left' | 'center' | 'right';
      }[],
    [t, resolveDepartment],
  );

  const handleRowClick = (emp: Employee) => {
    navigate(ROUTES.EMPLOYEES.DETAIL.replace(':id', emp.id));
  };

  return (
    <DataTable
      resizableColumns={resizableColumns}
      withIndex
      noActions
      maxHeight="calc(100vh - 250px)"
      data={employees as (Employee & Record<string, unknown>)[]}
      columns={columns}
      isLoading={isLoading}
      emptyMessage={t('employees.noEmployees')}
      onRowClick={handleRowClick}
      viewportRef={viewportRef}
      hasMore={hasMore}
      onLoadMore={onLoadMore}
      loadingMoreLabel={loadingMoreLabel}
    />
  );
}
