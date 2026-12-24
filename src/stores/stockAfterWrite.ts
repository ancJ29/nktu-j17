import { useProductInventoryV2Store } from './useProductInventoryV2Store';

export function revalidateStockFor(record: {
  readonly items: ReadonlyArray<{ readonly itemType: 'product' }>;
}): void {
  if (record.items.length === 0) return;
  const state = useProductInventoryV2Store.getState();
  if (state.initialized) void state.revalidate();
}
