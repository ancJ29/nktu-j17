import { sortByProductName } from '@/utils/productNameSort';
import type { ProductInventorySummary } from '@/types/product-inventory';

export function inventoryExportInput(filtered: ReadonlyArray<ProductInventorySummary>) {
  return {
    items: filtered.map((s) => s.product),
    rows: filtered.flatMap((s) => s.rows),
  };
}

export function inventoryExportWithHidden(args: {
  filtered: ReadonlyArray<ProductInventorySummary>;
  hidden: ReadonlyArray<ProductInventorySummary>;
  keep: (hidden: ProductInventorySummary[]) => ProductInventorySummary[];
  sort: string;
}) {
  if (args.hidden.length === 0) return undefined;
  const kept = args.keep([...args.hidden]);
  const all = sortByProductName(
    [...args.filtered, ...kept],
    args.sort || 'name_asc',
    (s) => s.product.name,
  );
  return {
    ...inventoryExportInput(all),
    hiddenCodes: new Set(args.hidden.map((s) => s.product.code)) as ReadonlySet<string>,
  };
}
