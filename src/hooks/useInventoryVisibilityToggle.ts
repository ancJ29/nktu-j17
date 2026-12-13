import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Product } from '@/types';
import { toggleProductHiddenFromInventoryList } from '@/utils/productInventoryVisibility';

export function useInventoryVisibilityToggle() {
  const { t } = useTranslation();
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());

  const setPending = useCallback((ids: readonly string[], pending: boolean) => {
    setPendingIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (pending) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);

  const onToggle = useCallback(
    async (product: Product, next: boolean) => {
      setPending([product.id], true);
      try {
        await toggleProductHiddenFromInventoryList(product, next, t);
      } catch {
        // Already said in a toast; the switch snaps back to the stored value.
      } finally {
        setPending([product.id], false);
      }
    },
    [setPending, t],
  );

  return { pendingIds, setPending, onToggle };
}
