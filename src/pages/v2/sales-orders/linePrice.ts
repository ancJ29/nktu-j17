import type { ProductV2Row } from '@/types';

export function catalogUnitPrice(
  itemId: string,
  products: readonly ProductV2Row[],
  canSeePrice: boolean,
): number | undefined {
  if (!canSeePrice) return undefined;
  return products.find((product) => product.id === itemId)?.price;
}
