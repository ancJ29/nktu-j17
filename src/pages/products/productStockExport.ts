import type { Product } from '@/types/product';
import type { ProductInventoryRow } from '@/types/product-inventory';
import { isHiddenFromInventoryListProduct, isNoInventoryProduct } from '@/utils/productSet';

export function productStockExportInput(
  filtered: ReadonlyArray<Product>,
  inventoryRows: ReadonlyArray<ProductInventoryRow>,
) {
  const items = filtered.filter((p) => !isNoInventoryProduct(p));
  const codes = new Set(items.map((p) => p.code));
  return {
    items,
    rows: inventoryRows.filter((r) => codes.has(r.itemCode) && !r.extra?.isDeleted),
    hiddenCodes: new Set(
      items.filter(isHiddenFromInventoryListProduct).map((p) => p.code),
    ) as ReadonlySet<string>,
  };
}
