import { DEFAULT_LOCATION_CODE } from '@/types/location';
import type { Product, ProductInventoryRow, PurchaseOrderItem } from '@/types';
import { getProductLocationAvailability } from '@/utils/inventoryCommitment';
import { isNoInventoryProduct } from '@/utils/productSet';
import { convertUnit, getItemBaseUnit } from '@/utils/unitConversion';

export type LineStock =
  | { readonly kind: 'loading' }
  | { readonly kind: 'unreadable' }
  /** Kept out of inventory, or not a product the register knows. */
  | { readonly kind: 'none' }
  | { readonly kind: 'onHand'; readonly qty: number; readonly unit: string };

export type ReadState = { readonly initialized: boolean; readonly error: Error | null };

const unread = (...reads: ReadState[]): LineStock | null => {
  if (reads.some((r) => !r.initialized && r.error)) return { kind: 'unreadable' };
  return reads.every((r) => r.initialized) ? null : { kind: 'loading' };
};

export function purchaseOrderLineStock(
  item: Pick<PurchaseOrderItem, 'itemCode' | 'unit'>,
  {
    products,
    inventory,
    productByCode,
    inventoryByProduct,
  }: {
    readonly products: ReadState;
    readonly inventory: ReadState;
    readonly productByCode: ReadonlyMap<string, Product>;
    readonly inventoryByProduct: Map<string, ProductInventoryRow[]>;
  },
): LineStock {
  const noProducts = unread(products);
  if (noProducts) return noProducts;
  const product = productByCode.get(item.itemCode);
  if (!product || isNoInventoryProduct(product)) return { kind: 'none' };
  const noInventory = unread(inventory);
  if (noInventory) return noInventory;
  const { onHand } = getProductLocationAvailability(
    product,
    DEFAULT_LOCATION_CODE,
    inventoryByProduct,
  );
  const base = getItemBaseUnit(product);
  const unit = item.unit || base;
  const qty = convertUnit(onHand, base, unit, product.extra?.unitConversions ?? []);
  return qty === null ? { kind: 'onHand', qty: onHand, unit: base } : { kind: 'onHand', qty, unit };
}
