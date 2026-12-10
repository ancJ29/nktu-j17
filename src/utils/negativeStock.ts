import { EntityConflictError } from '@/stores/createEntityStore';
import { useProductInventoryStore } from '@/stores/useProductInventoryStore';
import type { Product, ProductInventoryRow } from '@/types';
import { writeStockCount } from '@/utils/stockCount';

export type NegativeRow = { product: Product; row: ProductInventoryRow };

export function findNegativeRows(
  products: readonly Product[],
  rows: readonly ProductInventoryRow[],
): NegativeRow[] {
  const byCode = new Map(products.filter((p) => !p.extra?.isDeleted).map((p) => [p.code, p]));
  return rows.flatMap((row) => {
    const product = byCode.get(row.itemCode);
    return product && !row.extra?.isDeleted && row.onHand < 0 ? [{ product, row }] : [];
  });
}

export const countProducts = (targets: readonly NegativeRow[]): number =>
  new Set(targets.map((t) => t.product.id)).size;

export async function resetNegativeRows(
  targets: readonly NegativeRow[],
  note: string,
): Promise<{ done: number; failed: number }> {
  const done = new Set<string>();
  const failed = new Set<string>();

  for (const { product, row: listed } of targets) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const row = useProductInventoryStore.getState().mapById.get(listed.id);
      if (!row || row.extra?.isDeleted || row.onHand >= 0) break;
      try {
        await writeStockCount({
          row,
          productId: product.id,
          verb: 'productInventory.stockTake',
          onHandByUnit: {},
          onHand: 0,
          note,
        });
        done.add(product.id);
        break;
      } catch (err) {
        if (attempt === 2 || !(err instanceof EntityConflictError)) {
          failed.add(product.id);
          break;
        }
      }
    }
  }

  for (const id of failed) done.delete(id);
  return { done: done.size, failed: failed.size };
}
