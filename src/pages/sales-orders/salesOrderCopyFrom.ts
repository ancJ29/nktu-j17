import type { SalesOrder } from '@/types';

export function salesOrderCopyFrom(order: SalesOrder) {
  const e = order.extra ?? {};
  return {
    customerCode: e.customerCode,

    customerName: order.customerName,
    isIndividualCustomer: e.isIndividualCustomer,
    isInternalDelivery: e.isInternalDelivery,
    deliveryAddress: e.deliveryAddress,
    googleMapUrl: e.googleMapUrl,
    deliveryMethod: e.deliveryMethod,
    assignedStaff: e.assignedStaff,
    isUrgent: e.isUrgent,
    tags: e.tags,
    notes: order.notes,
    items: order.items,
  };
}
