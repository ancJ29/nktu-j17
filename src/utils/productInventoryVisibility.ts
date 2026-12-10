import { notifications } from '@mantine/notifications';
import type { TFunction } from 'i18next';
import { EntityConflictError } from '@/stores/createEntityStore';
import { useProductStore } from '@/stores/useProductStore';
import type { Product } from '@/types';
import { logActivity } from '@/utils/activityLogger';
import { deepDiff } from '@/utils/deepDiff';

export type HiddenFlagWrite =
  | { readonly saved: true; readonly product: Product }
  | { readonly saved: false; readonly latest: Product | undefined };

export async function writeProductHiddenFromInventoryList(
  product: Product,
  hidden: boolean,
): Promise<HiddenFlagWrite> {
  const patch = { extra: { ...product.extra, hiddenFromInventoryList: hidden || undefined } };
  try {
    const updated = await useProductStore
      .getState()
      .updateSafely({ id: product.id, version: product.version, patch });
    logActivity(
      'product.toggleInventoryVisibility',
      product.id,
      deepDiff({ extra: product.extra }, patch),
    );
    return { saved: true, product: updated };
  } catch (err) {
    if (err instanceof EntityConflictError) {
      return { saved: false, latest: err.latest as Product | undefined };
    }
    throw err;
  }
}

export async function toggleProductHiddenFromInventoryList(
  product: Product,
  hidden: boolean,
  t: TFunction,
): Promise<Product | undefined> {
  try {
    const result = await writeProductHiddenFromInventoryList(product, hidden);
    if (result.saved) return result.product;
    notifications.show({
      color: 'yellow',
      title: t('common.conflict.title'),
      message: t('common.conflict.message'),
      autoClose: 8000,
    });
    return result.latest;
  } catch (err) {
    notifications.show({ color: 'red', message: t('products.notifications.updateError') });
    throw err;
  }
}
