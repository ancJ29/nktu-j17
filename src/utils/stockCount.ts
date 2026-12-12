import { getCurrentActorId } from '@/hooks';
import { useProductInventoryStore } from '@/stores/useProductInventoryStore';
import type { ProductInventoryExtra, ProductInventoryRow } from '@/types';
import { logActivity } from '@/utils/activityLogger';
import { markInventoryVerified, markStockEdited } from '@/utils/inventoryDrift';
import type { OnHandByUnit } from '@/utils/inventoryMath';

export type StockCountVerb =
  'productInventory.adjust' | 'productInventory.stockTake' | 'productInventory.repack';

export async function writeStockCount({
  row,
  productId,
  verb,
  onHandByUnit,
  onHand,
  note,
}: {
  row: ProductInventoryRow;
  productId: string;
  verb: StockCountVerb;
  onHandByUnit: OnHandByUnit;
  onHand: number;
  note: string;
}): Promise<void> {
  const at = Date.now();
  const extra: ProductInventoryExtra = markStockEdited(
    markInventoryVerified(
      {
        ...row.extra,
        onHandByUnit,
        ...(note && { lastNote: note }),
        lastUpdatedBy: getCurrentActorId(),
      },
      at,
    ),
    at,
  );

  await useProductInventoryStore.getState().revalidate();
  await useProductInventoryStore
    .getState()
    .updateSafely({ id: row.id, version: row.version, patch: { onHand, extra } });

  logActivity(verb, productId, {
    locationCode: row.locationCode,
    prevOnHand: row.onHand,
    nextOnHand: onHand,
    delta: onHand - row.onHand,
    ...(note && { note }),
  });
}
