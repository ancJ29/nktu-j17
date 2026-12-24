import { useEffect, useMemo } from 'react';
import { useProductInventoryStore } from '@/stores/useProductInventoryStore';
import { useProductStore } from '@/stores/useProductStore';
import type { PurchaseOrderItem } from '@/types';
import { indexInventoryByProduct } from '@/utils/inventoryCommitment';
import { purchaseOrderLineStock, type LineStock } from './purchaseOrderLineStock';

export function usePurchaseOrderLineStock(): (item: PurchaseOrderItem) => LineStock {
  const products = useProductStore((s) => s.items);
  const productsInitialized = useProductStore((s) => s.initialized);
  const productsError = useProductStore((s) => s.error);
  const rows = useProductInventoryStore((s) => s.items);
  const initialized = useProductInventoryStore((s) => s.initialized);
  const error = useProductInventoryStore((s) => s.error);
  const loadInventory = useProductInventoryStore((s) => s.loadAll);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  const productByCode = useMemo(() => new Map(products.map((p) => [p.code, p])), [products]);
  const inventoryByProduct = useMemo(() => indexInventoryByProduct(rows), [rows]);

  return (item) =>
    purchaseOrderLineStock(item, {
      products: { initialized: productsInitialized, error: productsError },
      inventory: { initialized, error },
      productByCode,
      inventoryByProduct,
    });
}
