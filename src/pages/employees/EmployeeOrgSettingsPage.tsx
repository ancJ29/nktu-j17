import type { ConfigOption, DepartmentOption } from '@credo/kits/types';
import { Alert, Button, Group, MultiSelect, Paper, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconInfoCircle } from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { cMngtConnector } from '@credo/connectors/connector';
import { device } from '@credo/base-ui/utils';
import { appConfig } from '@/config';
import { ROUTES } from '@/constants/routes';
import { ConfigOptionEditor } from '@/pages/config/AppConfigPage/editors/ConfigOptionEditor';
import {
  DeptPermissionsSection,
  type DeptPermissionsLabels,
} from '@/pages/config/AppConfigPage/sections/DeptPermissionsSection';
import { useIsRoot } from '@/hooks/useIsRoot';
import { usePermissionManagerRight } from '@/hooks/usePermissionManagerRight';
import { useEmployeeStore } from '@/stores/useEmployeeStore';
import { deepMergePermissions } from '@/utils/permission';
import { BASE_PERMISSIONS } from '@/types/permissions';
import { clampDelegateDepartments, MODULES_HIDDEN_FROM_NON_ROOT } from '@/utils/permissionDelegate';
import { cacheSet } from '@/utils/appCache';
import { scheduleReload } from '@/utils/scheduleReload';
import { GuardedDepartmentEditor } from './GuardedDepartmentEditor';
import { collectDepartmentConfigRefs, countEmployeesByDepartment } from './orgReferences';

const isMobile = device.isMobile;

const RELOAD_DELAY_MS = 3000;

export function EmployeeOrgSettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const permRight = usePermissionManagerRight();
  const delegate = permRight.delegate;
  const isRoot = useIsRoot();
  const locked = !permRight.canView;

  useEffect(() => {
    if (isMobile || locked) {
      navigate(ROUTES.EMPLOYEES.LIST, { replace: true });
    }
  }, [navigate, locked]);

  const employees = appConfig.features.employees;
  const languages = appConfig.languages;
  const clientPermissions = appConfig.permissions ?? {};

  const canModify = permRight.canModify;

  const [departmentOptions, setDepartmentOptions] = useState<DepartmentOption[]>(
    employees.departmentOptions ?? [],
  );
  const [positionOptions, setPositionOptions] = useState<ConfigOption[]>(
    employees.positionOptions ?? [],
  );
  const [driverDepartments, setDriverDepartments] = useState<string[]>(
    employees.driverDepartments ?? [],
  );
  const [saving, setSaving] = useState(false);

  const { items: employeeItems, initialized: employeesLoaded, loadAll } = useEmployeeStore();
  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const [lockedValues] = useState<ReadonlySet<string>>(
    () => new Set((employees.departmentOptions ?? []).map((d) => d.value)),
  );

  const employeeCounts = useMemo(() => countEmployeesByDepartment(employeeItems), [employeeItems]);

  const configRefs = useMemo(
    () =>
      collectDepartmentConfigRefs(appConfig, {
        salesOrderPic: t('employees.org.refSalesOrderPic'),
        goodsReceiptPic: t('employees.org.refGoodsReceiptPic'),
        salesOrderStatus: (status) => t('employees.org.refSalesOrderStatus', { status }),
        transportOrderStatus: (status) => t('employees.org.refTransportOrderStatus', { status }),
      }),
    [t],
  );

  const getRemovalBlockers = useCallback(
    (value: string): string[] => {
      const reasons: string[] = [];
      if (!employeesLoaded) {
        reasons.push(t('employees.org.refCheckingEmployees'));
      } else if ((employeeCounts[value] ?? 0) > 0) {
        reasons.push(t('employees.org.refAssignedEmployees', { count: employeeCounts[value] }));
      }
      if (driverDepartments.includes(value)) reasons.push(t('employees.org.refDriverDepartment'));
      reasons.push(...(configRefs[value] ?? []));
      return reasons;
    },
    [employeesLoaded, employeeCounts, driverDepartments, configRefs, t],
  );

  const departmentMultiSelectData = useMemo(
    () =>
      departmentOptions.map((d) => {
        const labels = d.label ?? {};
        const label = labels.en || labels.vi || Object.values(labels)[0] || d.value;
        return { value: d.value, label: label || d.value };
      }),
    [departmentOptions],
  );

  const permissionLabels = useMemo<DeptPermissionsLabels>(
    () => ({
      selectDepartment: t('employees.org.selectDepartment'),
      selectPlaceholder: t('employees.org.selectDepartmentPlaceholder'),
      restrictHint: t('employees.org.restrictHint'),
      noDepartments: t('employees.org.noDepartmentsForPermissions'),
      editor: {
        module: (key) => t(`profile.perm.modules.${key}`, key),
        flag: (key) => t(`profile.perm.flags.${key}`, key),
        crud: (key) => t(`profile.perm.${key}`, key),
        actions: t('profile.perm.actionsGroup'),
        query: t('profile.perm.queryGroup'),
        enable: t('employees.org.enableModule'),
        disable: t('employees.org.disableModule'),
        enableAll: t('employees.org.enableAll'),
        disableAll: t('employees.org.disableAll'),
        noClientPermissions: t('employees.org.noClientPermissions'),
      },
    }),
    [t],
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await cMngtConnector.setEmployeeConfig(
        delegate
          ? {
              employees: {
                departmentOptions: clampDelegateDepartments(
                  departmentOptions,
                  employees.departmentOptions ?? [],
                  delegate,
                  deepMergePermissions(BASE_PERMISSIONS, clientPermissions),
                ),
              },
            }
          : { employees: { departmentOptions, positionOptions, driverDepartments } },
      );
      if (res.success) {
        notifications.show({
          color: 'green',
          message: t('employees.org.saved', { seconds: RELOAD_DELAY_MS / 1000 }),
        });

        cacheSet('cfg', res.config);
        scheduleReload('employee org config saved', RELOAD_DELAY_MS);

        await new Promise((resolve) => setTimeout(resolve, RELOAD_DELAY_MS + 1000));
      } else {
        notifications.show({ color: 'red', message: t('employees.org.saveFailed') });
      }
    } catch {
      notifications.show({ color: 'red', message: t('employees.org.saveFailed') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack gap="md" inert={saving}>
      <Group justify="space-between" align="flex-start">
        <Stack gap={2}>
          <Title order={3}>
            {delegate ? t('employees.org.permissionOverlays') : t('employees.org.title')}
          </Title>
          {!delegate && (
            <Text c="dimmed" fz="sm">
              {t('employees.org.description')}
            </Text>
          )}
        </Stack>
        {canModify && (
          <Button onClick={handleSave} loading={saving}>
            {t('common.actions.save')}
          </Button>
        )}
      </Group>

      {!canModify && (
        <Alert icon={<IconInfoCircle size={16} />} color="gray">
          {t('employees.org.readOnly')}
        </Alert>
      )}

      {!delegate && (
        <>
          <Paper withBorder p="md">
            <GuardedDepartmentEditor
              options={departmentOptions}
              onChange={setDepartmentOptions}
              languages={languages}
              label={t('employees.org.departments')}
              lockedValues={lockedValues}
              getRemovalBlockers={getRemovalBlockers}
            />
          </Paper>

          <Paper withBorder p="md">
            <ConfigOptionEditor
              options={positionOptions}
              onChange={setPositionOptions}
              languages={languages}
              label={t('employees.org.positions')}
            />
          </Paper>

          {employees.driverProfile && (
            <Paper withBorder p="md">
              <Text fz="sm" fw={600} mb={4}>
                {t('employees.org.driverDepartments')}
              </Text>
              <Text fz="xs" c="dimmed" mb="xs">
                {t('employees.org.driverDepartmentsHint')}
              </Text>
              <MultiSelect
                data={departmentMultiSelectData}
                value={driverDepartments}
                onChange={setDriverDepartments}
                placeholder={t('employees.org.driverDepartmentsPlaceholder')}
                nothingFoundMessage={t('employees.org.noDepartments')}
                searchable
                clearable
                size="sm"
              />
            </Paper>
          )}
        </>
      )}

      <Paper withBorder p="md">
        {!delegate && (
          <Text fz="sm" fw={600} mb="xs">
            {t('employees.org.permissionOverlays')}
          </Text>
        )}
        <DeptPermissionsSection
          departmentOptions={departmentOptions}
          clientPermissions={clientPermissions}
          onDepartmentOptionsChange={setDepartmentOptions}
          languages={languages}
          lockedDepartment={delegate?.department}
          lockedDepartmentNote={t('employees.org.ownDepartmentLocked')}
          hiddenModules={isRoot ? undefined : MODULES_HIDDEN_FROM_NON_ROOT}
          labels={permissionLabels}
        />
      </Paper>
    </Stack>
  );
}
