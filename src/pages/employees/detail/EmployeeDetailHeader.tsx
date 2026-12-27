import { Group, Stack, Title } from '@mantine/core';
import { CodeLabel, ColorBadge } from '@credo/base-ui/components';
import { useTranslation } from 'react-i18next';

import { ActiveBadge } from '@/components/badges';
import { EmployeeAvatar } from '@/components/EmployeeAvatar';
import { TimestampLine } from '@/components/TimestampLine';
import type { Employee } from '@/types';
import { device } from '@credo/base-ui/utils';
import { hasDepartmentForEmployees } from '@/utils/permission';

const isMobile = device.isMobile;
const hasDepartment = hasDepartmentForEmployees();

type EmployeeDetailHeaderProps = {
  readonly employee: Employee;
  readonly resolveDepartment: (value: string) => string;
};

export function EmployeeDetailHeader({ employee, resolveDepartment }: EmployeeDetailHeaderProps) {
  const { t } = useTranslation();

  const employeeIcon = (
    <EmployeeAvatar
      name={employee.name}
      size={isMobile ? 56 : 72}
      initialSize={isMobile ? '24px' : '30px'}
    />
  );

  const departmentLabel =
    hasDepartment && employee.department ? resolveDepartment(employee.department) : null;

  const badges = (
    <Group gap={6} wrap="wrap" mt={isMobile ? undefined : 2}>
      <ActiveBadge
        isActive={employee.isActive}
        activeLabel={t('__new__.01-common.labels.active')}
        inactiveLabel={t('__new__.01-common.labels.inactive')}
        size="sm"
      />
      <ColorBadge label={departmentLabel} />
    </Group>
  );

  if (isMobile) {
    return (
      <Stack gap="sm">
        <Group gap="md" wrap="nowrap" align="flex-start">
          {employeeIcon}
          <Stack gap={4} style={{ minWidth: 0, flex: 1 }}>
            <Title order={5} lh={1.2}>
              {employee.name}
            </Title>
            {employee.code && <CodeLabel code={employee.code} />}
          </Stack>
        </Group>
        {badges}
      </Stack>
    );
  }

  return (
    <Group align="flex-start" justify="space-between" wrap="nowrap" gap="lg">
      <Group gap="md" wrap="nowrap" align="flex-start" style={{ flex: 1, minWidth: 0 }}>
        {employeeIcon}
        <Stack gap={6} style={{ minWidth: 0 }}>
          <Title order={3} lh={1.2}>
            {employee.name}
          </Title>
          {employee.code && <CodeLabel code={employee.code} />}
          {badges}
        </Stack>
      </Group>
      <Stack gap="xs" align="flex-end" style={{ flexShrink: 0 }}>
        <TimestampLine updatedAt={employee.updatedAt} createdAt={employee.createdAt} />
      </Stack>
    </Group>
  );
}
