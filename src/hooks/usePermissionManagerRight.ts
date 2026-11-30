import { useMemo } from 'react';
import { useIsRoot } from '@/hooks/useIsRoot';
import { useMyEmployee } from '@/hooks/useMyEmployee';
import {
  getPermissionDelegates,
  isPermissionManagementEnabled,
  isPermissionManagementRootUserOnly,
  perms,
} from '@/utils/permission';
import { permissionManagerRight, type PermissionManagerRight } from '@/utils/permissionDelegate';

export function usePermissionManagerRight(): PermissionManagerRight {
  const isRoot = useIsRoot();
  const me = useMyEmployee();
  const myId = me?.id;
  const myDepartment = me?.department;

  return useMemo(
    () =>
      permissionManagerRight({
        enabled: isPermissionManagementEnabled(),
        rootUserOnly: isPermissionManagementRootUserOnly(),
        isRoot,
        moduleCanView: perms.permissionManagement.canView(),
        moduleCanModify: perms.permissionManagement.canModify(),
        delegates: getPermissionDelegates(),
        me: myId ? { id: myId, department: myDepartment } : undefined,
      }),
    [isRoot, myId, myDepartment],
  );
}
