import {
  getSalesOrderStatusStage,
  statusHasCapability,
} from '@/pages/sales-orders/transitionEngine';
import type { SalesOrder } from '@/types';
import type { DeliveryRequestVariant } from './deliveryRequestVariant';

type OrderLike = { readonly extra?: Pick<SalesOrder['extra'], 'status' | 'cancellation'> | null };

export function orderTakesDelivery(
  order: OrderLike,
  variant: Pick<DeliveryRequestVariant, 'requireConfirmedOrder'>,
): boolean {
  if (!variant.requireConfirmedOrder) return true;
  if (order.extra?.cancellation != null) return false;
  const status = order.extra?.status;
  if (!status) return false;
  return (
    statusHasCapability(status, 'canCreateDR') || getSalesOrderStatusStage(status) === 'COMPLETED'
  );
}

export function notConfirmedOrderIds(
  orders: readonly (OrderLike & { readonly id: string })[],
  variant: Pick<DeliveryRequestVariant, 'requireConfirmedOrder'>,
): Set<string> {
  const ids = new Set<string>();
  for (const o of orders) if (!orderTakesDelivery(o, variant)) ids.add(o.id);
  return ids;
}

export function eligibleOutboundOrders<
  T extends OrderLike & {
    readonly id: string;
    readonly orderNumber: string;
    readonly isClosed?: boolean;
  } & { readonly extra?: { readonly isDeleted?: boolean } | null },
>(
  orders: readonly T[],
  ordersWithDR: ReadonlySet<string>,
  variant: Pick<DeliveryRequestVariant, 'requireConfirmedOrder'>,
): T[] {
  return orders
    .filter(
      (so) =>
        !so.isClosed &&
        !so.extra?.isDeleted &&
        !ordersWithDR.has(so.id) &&
        orderTakesDelivery(so, variant),
    )
    .sort((a, b) => b.orderNumber.localeCompare(a.orderNumber));
}
