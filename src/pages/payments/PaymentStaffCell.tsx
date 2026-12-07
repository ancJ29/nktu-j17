import { Text } from '@mantine/core';
import type { Employee } from '@/types';
import { employeeDisplayName } from '@/utils/employeeDisplayName';

export function PaymentStaffCell({ employee }: { readonly employee: Employee | undefined }) {
  return (
    <Text fz="sm" title={employee?.name}>
      {employeeDisplayName(employee, 'shortName') || '—'}
    </Text>
  );
}
