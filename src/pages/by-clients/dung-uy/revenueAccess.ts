export function canSeeRevenueHome(g: {
  transportOrdersEnabled: boolean;
  canViewOrders: boolean;
  canViewPrice: boolean;
  isReportReader: boolean;
}): boolean {
  return g.transportOrdersEnabled && g.canViewOrders && g.canViewPrice && g.isReportReader;
}
