import { lazy, Suspense } from 'react';
import { useIsReportReader } from '@/pages/reports/reportAccess';
import { featureFlags } from '@/utils/features';
import { perms } from '@/utils/permission';
import DefaultHomePage from '../default/HomePage';
import { canSeeRevenueHome } from './revenueAccess';

const moneyGate = {
  transportOrdersEnabled: featureFlags.transportOrders.enabled,
  canViewOrders: perms.transportOrder.canView(),
  canViewPrice: perms.transportOrder.canViewPrice(),
};

const RevenueHome = lazy(() => import('./RevenueHome'));

export default function HomePage() {
  const isReportReader = useIsReportReader();
  if (!canSeeRevenueHome({ ...moneyGate, isReportReader })) return <DefaultHomePage />;
  return (
    <Suspense fallback={null}>
      <RevenueHome />
    </Suspense>
  );
}
