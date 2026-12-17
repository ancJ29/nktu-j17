export const MANAGER_DEPARTMENT_CODE = 'manager';

export function isReportReader(who: {
  isRoot: boolean;
  canViewReport: boolean;
  department: string | undefined;
}): boolean {
  return who.isRoot || who.canViewReport || who.department === MANAGER_DEPARTMENT_CODE;
}
