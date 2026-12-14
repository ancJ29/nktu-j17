import type { ModulePermissions, PartialPermissions, Permissions } from '@/types/permissions';

export const MODULES_HIDDEN_FROM_NON_ROOT: ReadonlySet<string> = new Set([
  'permissionManagement',
  'lookupV2',
]);

export type PermissionDelegate = { id: string; department?: string };

export type PermissionManagerRightInput = {
  enabled: boolean;
  rootUserOnly: boolean;
  isRoot: boolean;

  moduleCanView: boolean;

  moduleCanModify: boolean;
  delegates: readonly string[];

  me?: { id: string; department?: string };
};

export type PermissionManagerRight = {
  canView: boolean;
  canModify: boolean;

  delegate: PermissionDelegate | null;
};

export function permissionManagerRight(i: PermissionManagerRightInput): PermissionManagerRight {
  const byRule = !i.rootUserOnly || i.isRoot;
  const canView = i.enabled && i.moduleCanView && byRule;
  const canModify = canView && i.moduleCanModify;
  if (canModify || !i.enabled || i.isRoot || !i.me || !i.delegates.includes(i.me.id)) {
    return { canView, canModify, delegate: null };
  }
  return {
    canView: true,
    canModify: true,
    delegate: { id: i.me.id, department: i.me.department },
  };
}

export function mayEditEmployee(
  delegate: PermissionDelegate | null,
  employeeId: string | undefined,
  delegates: readonly string[],
): boolean {
  if (!delegate) return true;
  if (!employeeId) return false;
  return employeeId !== delegate.id && !delegates.includes(employeeId);
}

export function moduleHasAnyGrant(mod: ModulePermissions | undefined): boolean {
  if (!mod) return false;
  if (mod.canView || mod.canCreate || mod.canEdit || mod.canDelete) return true;
  if (mod.actions && Object.values(mod.actions).some(Boolean)) return true;
  if (mod.query && Object.values(mod.query).some(Boolean)) return true;
  return false;
}

export function mayToggleModule(moduleKey: string, clientResolved: Permissions): boolean {
  return (
    !MODULES_HIDDEN_FROM_NON_ROOT.has(moduleKey) && moduleHasAnyGrant(clientResolved[moduleKey])
  );
}

export function clampDelegateOverlay(
  draft: PartialPermissions,
  stored: PartialPermissions | undefined,
  clientResolved: Permissions,
): PartialPermissions {
  const result: PartialPermissions = {};
  const keys = new Set([...Object.keys(draft), ...Object.keys(stored ?? {})]);
  for (const key of keys) {
    const value = mayToggleModule(key, clientResolved) ? draft[key] : stored?.[key];
    if (value !== undefined) result[key] = value;
  }
  return result;
}

export function clampDelegateDepartments<
  D extends { value: string; permissions?: PartialPermissions },
>(
  edited: readonly D[],
  loaded: readonly D[],
  delegate: PermissionDelegate,
  clientResolved: Permissions,
): D[] {
  return loaded.map((dept) => {
    if (dept.value === delegate.department) return dept;
    const draft = edited.find((e) => e.value === dept.value)?.permissions ?? {};
    const permissions = clampDelegateOverlay(draft, dept.permissions, clientResolved);
    const { permissions: _loaded, ...rest } = dept;
    return (Object.keys(permissions).length > 0 ? { ...rest, permissions } : rest) as D;
  });
}
