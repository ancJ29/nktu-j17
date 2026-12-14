import { device } from '@credo/base-ui/utils';
import { usePermissionManagerRight } from '@/hooks/usePermissionManagerRight';
import { featureFlags } from '@/utils/features';

export function useCanOpenDepartmentPermissions(): boolean {
  const { canView } = usePermissionManagerRight();
  const { enabled, selfManage } = featureFlags.employees;
  return canView && enabled && selfManage && !device.isMobile;
}
