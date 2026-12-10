import { getCurrentActorId } from '@/hooks/useCurrentEmployee';
import { useProductInventoryStore } from '@/stores/useProductInventoryStore';
import type {
  InventoryLinkageSnapshotEntry,
  Product,
  ProductInventoryExtra,
  ProductInventoryRow,
  SalesOrderItem,
} from '@/types';
import { DEFAULT_LOCATION_CODE, isDefaultLocation } from '@/types/location';
import { isProductInventoryEnabled } from '@/utils/permission';
import { logActivity } from './activityLogger';
import { markInventoryVerified } from './inventoryDrift';
import { expandSetReservationItems } from './inventoryReservation';
import { isNoInventoryProduct } from './productSet';
import { getItemBaseUnit } from './unitConversion';

type Missing = { product: Product; locationCode: string };

const isAt = (row: ProductInventoryRow, locationCode: string): boolean =>
  row.locationCode === locationCode ||
  (isDefaultLocation(row.locationCode) && isDefaultLocation(locationCode));

const findStored = ({ product, locationCode }: Missing): ProductInventoryRow | undefined =>
  useProductInventoryStore
    .getState()
    .items.find((r) => r.itemCode === product.code && !r.extra?.isDeleted && isAt(r, locationCode));

async function seedRow(missing: Missing): Promise<ProductInventoryRow> {
  const existing = findStored(missing);
  if (existing) return existing;
  const { product, locationCode } = missing;
  const extra: ProductInventoryExtra = markInventoryVerified({
    lastUpdatedBy: getCurrentActorId(),
    unit: getItemBaseUnit(product),
    onHandByUnit: {},
  });
  try {
    const row = await useProductInventoryStore
      .getState()
      .createSafely({ patch: { itemCode: product.code, locationCode, onHand: 0, extra } });
    logActivity('productInventory.create', product.id, { locationCode, onHand: 0, seeded: true });
    return row;
  } catch (err) {
    await useProductInventoryStore.getState().forceRefresh();
    const theirs = findStored(missing);
    if (theirs) return theirs;
    throw err;
  }
}

export async function ensureStockRows(inputs: {
  readonly items: readonly SalesOrderItem[];
  readonly productsByCode: Map<string, Product>;
  readonly inventoryByProduct: Map<string, ProductInventoryRow[]>;

  readonly ownReservedSnapshot?: readonly InventoryLinkageSnapshotEntry[];
}): Promise<Map<string, ProductInventoryRow[]>> {
  const { items, productsByCode, inventoryByProduct, ownReservedSnapshot } = inputs;
  const missing = new Map<string, Missing>();
  const lines = expandSetReservationItems(
    items,
    productsByCode,
    inventoryByProduct,
    ownReservedSnapshot,
  );
  for (const line of lines) {
    if (!line.productCode || line.quantity <= 0 || line.role === 'set-component') continue;
    const product = productsByCode.get(line.productCode);
    if (!product || isNoInventoryProduct(product)) continue;
    const locationCode = line.fromLocationCode || DEFAULT_LOCATION_CODE;
    const rows = inventoryByProduct.get(product.code) ?? [];
    if (rows.some((r) => isAt(r, locationCode))) continue;
    const key = `${product.code}@${isDefaultLocation(locationCode) ? DEFAULT_LOCATION_CODE : locationCode}`;
    missing.set(key, { product, locationCode });
  }
  if (missing.size === 0 || !isProductInventoryEnabled()) return inventoryByProduct;

  await useProductInventoryStore.getState().loadAll();
  if (!useProductInventoryStore.getState().initialized) {
    throw new Error('product-inventory list unavailable');
  }

  const out = new Map(inventoryByProduct);
  for (const m of missing.values()) {
    const row = await seedRow(m);
    out.set(row.itemCode, [...(out.get(row.itemCode) ?? []), row]);
  }
  return out;
}
