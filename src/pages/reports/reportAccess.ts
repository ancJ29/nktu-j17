import { useMyEmployee } from '@/hooks/useMyEmployee';
import { byClient } from '@/config/client';
import { useIsRoot } from '@/hooks/useIsRoot';
import { perms } from '@/utils/permission';
import { isReportReader } from './reportReader';

export const REPORTS_AVAILABLE = byClient({ nktu: true, acme: true }, false);

const canViewReport = perms.report.canView();

export function useIsReportReader(): boolean {
  const isRootUser = useIsRoot();
  const currentEmployee = useMyEmployee();
  return isReportReader({
    isRoot: isRootUser,
    canViewReport,
    department: currentEmployee?.department,
  });
}

export function useCanAccessReports(): boolean {
  const reader = useIsReportReader();
  return REPORTS_AVAILABLE && reader;
}
