import { useMemo, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { useInventoryVisibilityToggle } from '@/hooks/useInventoryVisibilityToggle';
import { useTranslation } from 'react-i18next';
import { useProductStore } from '@/stores/useProductStore';
import type { GoodsReceiptItem, Product } from '@/types';
import { indexProductsByCode } from '@/utils/productByCode';
import { writeProductHiddenFromInventoryList } from '@/utils/productInventoryVisibility';
import { isHiddenFromInventoryListProduct, isNoInventoryProduct } from '@/utils/productSet';

export type InventoryVisibility = {
  readonly productByCode: ReadonlyMap<string, Product>;
  readonly canEdit: boolean;
  readonly pendingIds: ReadonlySet<string>;
  readonly onToggle: (product: Product, hidden: boolean) => void;
};

export function visibilityProductOf(
  productByCode: ReadonlyMap<string, Product>,
  itemCode: string,
): Product | undefined {
  const product = productByCode.get(itemCode);
  if (!product || product.extra?.isDeleted || isNoInventoryProduct(product)) return undefined;
  return product;
}

export function useInventoryVisibility({
  items,
  products,
  enabled,
  canEdit,
}: {
  readonly items: readonly GoodsReceiptItem[];
  readonly products: readonly Product[];
  readonly enabled: boolean;
  readonly canEdit: boolean;
}) {
  const { t } = useTranslation();
  const { pendingIds, setPending, onToggle } = useInventoryVisibilityToggle();

  const [confirmCount, setConfirmCount] = useState<number | null>(null);
  const [showingAll, setShowingAll] = useState(false);

  const productByCode = useMemo(() => indexProductsByCode(products), [products]);
  const hidden = useMemo(() => {
    const byId = new Map<string, Product>();
    for (const item of items) {
      const product = visibilityProductOf(productByCode, item.itemCode);
      if (product && isHiddenFromInventoryListProduct(product)) byId.set(product.id, product);
    }
    return [...byId.values()];
  }, [items, productByCode]);

  const showAll = async () => {
    const targets = hidden;
    const ids = targets.map((p) => p.id);
    setShowingAll(true);
    setPending(ids, true);
    let shown = 0;
    let failed = 0;

    for (const target of targets) {
      const current = useProductStore.getState().getById(target.id) ?? target;
      try {
        const result = await writeProductHiddenFromInventoryList(current, false);
        if (result.saved) shown += 1;
        else failed += 1;
      } catch {
        failed += 1;
      }
    }
    setPending(ids, false);
    setShowingAll(false);
    setConfirmCount(null);
    notifications.show(
      failed
        ? {
            color: 'yellow',
            message: t('goodsReceipts.detail.inventoryVisibility.partial', { shown, failed }),
            autoClose: 8000,
          }
        : {
            color: 'green',
            message: t('goodsReceipts.detail.inventoryVisibility.done', { count: shown }),
          },
    );
  };

  const visibility: InventoryVisibility | undefined = enabled
    ? { productByCode, canEdit, pendingIds, onToggle: (p, next) => void onToggle(p, next) }
    : undefined;

  return {
    visibility,
    canShowAll: enabled && canEdit && hidden.length > 0,
    showingAll,
    confirmCount,
    openConfirm: () => setConfirmCount(hidden.length),
    closeConfirm: () => {
      if (!showingAll) setConfirmCount(null);
    },
    showAll: () => void showAll(),
  };
}
