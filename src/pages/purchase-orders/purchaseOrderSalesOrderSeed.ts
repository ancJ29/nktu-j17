/**
 * What "Tạo đơn hàng" on a purchase order hands the Sales Order form: the customer and the
 * lines, in the form's `copyFrom` envelope (the quotation's route to the same form). The
 * vendor, the purchase prices and the PO's notes never cross; see
 * docs/memo/modules/purchase-orders.md.
 */
import type { Product, PurchaseOrder } from '@/types';
import { getProductDefaultUnitPrice } from '@/utils/productPricing';
import { poCustomer, poItems, poStatus } from './purchaseOrderModel';

export type PurchaseOrderSalesOrderSeed = {
  customerCode: string;
  customerName: string;
  items: {
    productCode: string;
    productName: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    fromLocationCode?: string;
  }[];
};

/** Offered on the desktop to a person who may create sales orders, on every status but cancelled. */
export function salesOrderOffered(args: {
  order: PurchaseOrder | null | undefined;
  isMobile: boolean;
  moduleEnabled: boolean;
  canCreateSalesOrder: boolean;
}): boolean {
  return (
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
    customerCode: customer?.code ?? '',
    customerName: customer?.name ?? '',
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
