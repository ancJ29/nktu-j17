/**
 * What "Tạo đơn hàng" on a purchase order hands the Sales Order form: the customer and the
 * lines, and the link back to the order, in the form's `copyFrom` envelope (the quotation's route to the same form). The
 * vendor, the purchase prices and the PO's notes never cross; see
 * docs/memo/modules/purchase-orders.md.
 */
import type { Product, PurchaseOrder, SalesOrder } from '@/types';
import { getProductDefaultUnitPrice } from '@/utils/productPricing';
import { poCustomer, poItems, poStatus } from './purchaseOrderModel';

export type PurchaseOrderSalesOrderSeed = {
  purchaseOrderLink: { id: string; code: string };
  customerCode: string;
  customerName: string;
  /** A "Khách lẻ" order's sales order opens as one too. */
  isIndividualCustomer?: boolean;
  items: {
    productCode: string;
    productName: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    fromLocationCode?: string;
  }[];
};

/** What the order's page knows of its linked sales order; an unfinished or failed read is never "none". */
export type LinkedSalesOrder =
  | { readonly kind: 'none' }
  | { readonly kind: 'pending' }
  | { readonly kind: 'unreadable' }
  | { readonly kind: 'ok'; readonly order: SalesOrder };

/** Live = neither cancelled nor deleted. */
function salesOrderLive(order: SalesOrder): boolean {
  return !order.extra?.isDeleted && order.extra?.cancellation == null;
}

/**
 * Offered on the desktop to a person who may create sales orders, on every status but cancelled,
 * while the order has no live sales order: one at a time (Hau, 12-03).
 */
export function salesOrderOffered(args: {
  order: PurchaseOrder | null | undefined;
  isMobile: boolean;
  moduleEnabled: boolean;
  canCreateSalesOrder: boolean;
  linked: LinkedSalesOrder;
}): boolean {
  const free =
    args.linked.kind === 'none' ||
    (args.linked.kind === 'ok' && !salesOrderLive(args.linked.order));
  return (
    free &&
    !!args.order &&
    poStatus(args.order) !== 'cancelled' &&
    !args.isMobile &&
    args.moduleEnabled &&
    args.canCreateSalesOrder
  );
}

/**
 * `offeredLocationCodes` is the warehouses the Sales Order form's picker offers (empty when it
 * offers none): the PO's warehouse crosses only when it is among them. The price is the product's
 * selling price, never the line's `unitPrice` (a purchase price); an unknown product gets 0.
 */
export function salesOrderSeedFromPurchaseOrder(
  order: PurchaseOrder,
  products: readonly Product[],
  offeredLocationCodes: ReadonlySet<string>,
): PurchaseOrderSalesOrderSeed {
  const customer = poCustomer(order);
  const byCode = new Map(products.map((p) => [p.code, p]));
  const where = typeof order.locationCode === 'string' ? order.locationCode : '';
  const fromLocationCode = where && offeredLocationCodes.has(where) ? where : undefined;
  return {
    purchaseOrderLink: { id: order.id, code: order.orderNumber },
    customerCode: customer?.code ?? '',
    customerName: customer?.name ?? '',
    ...(order.isIndividualCustomer === true ? { isIndividualCustomer: true } : {}),
    // A material line has no selling product: only product lines cross.
    items: poItems(order)
      .filter((line) => line.itemType === 'product')
      .map((line) => {
        const product = byCode.get(line.itemCode);
        return {
          productCode: line.itemCode,
          productName: line.itemName,
          quantity: line.quantity,
          unit: line.unit ?? '',
          unitPrice: product ? getProductDefaultUnitPrice(product) : 0,
          ...(fromLocationCode ? { fromLocationCode } : {}),
        };
      }),
  };
}
