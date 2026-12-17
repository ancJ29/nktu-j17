import type { DeliveryRequest, SalesOrder } from '@/types';
import {
  hasWarehouseStaffMember,
  readWarehouseStaff,
} from '@/pages/sales-orders/salesOrderWarehouseStaff';

const WAREHOUSE_DEPARTMENT_CODE = 'warehouse';

export const READY_STATUS = 'ready';

export type WarehouseScope =
  { readonly seeAll: true } | { readonly seeAll: false; readonly me: string };

export function resolveWarehouseScope(
  viewer: { me: string | null; department: string | null | undefined },
  module: { warehouseStaffOn: boolean; canViewAllAsWarehouse: boolean },
): WarehouseScope | null {
  if (!viewer.me || viewer.department !== WAREHOUSE_DEPARTMENT_CODE) return null;
  if (!module.warehouseStaffOn) return null;
  return module.canViewAllAsWarehouse ? { seeAll: true } : { seeAll: false, me: viewer.me };
}

export function scopeWarehouseOrders(orders: SalesOrder[], scope: WarehouseScope): SalesOrder[] {
  if (scope.seeAll) return orders;
  return orders.filter(
    (o) =>
      hasWarehouseStaffMember(o, scope.me) ||
      (o.extra?.status === READY_STATUS && readWarehouseStaff(o.extra).length === 0),
  );
}

export function scopeWarehouseRequests(
  requests: DeliveryRequest[],
  scope: WarehouseScope,
): DeliveryRequest[] {
  if (scope.seeAll) return requests;
  return requests.filter((d) => {
    const staff = readWarehouseStaff(d.extra);
    return staff.length === 0 || staff.includes(scope.me);
  });
}
