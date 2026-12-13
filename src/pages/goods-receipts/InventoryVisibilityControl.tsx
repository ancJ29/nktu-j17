import { Badge } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { InventoryVisibilitySwitch } from '@/components/inventory/InventoryVisibilitySwitch';
import { isHiddenFromInventoryListProduct } from '@/utils/productSet';
import { visibilityProductOf, type InventoryVisibility } from './useInventoryVisibility';

export function InventoryVisibilityControl({
  visibility,
  itemCode,
  itemName,
  showLabel,
}: {
  readonly visibility: InventoryVisibility;
  readonly itemCode: string;
  readonly itemName: string;

  readonly showLabel?: boolean;
}) {
  const { t } = useTranslation();
  const product = visibilityProductOf(visibility.productByCode, itemCode);
  if (!product) return null;
  const hidden = isHiddenFromInventoryListProduct(product);

  if (!visibility.canEdit) {
    return hidden ? (
      <Badge color="gray" variant="light" size="sm" radius="sm" w="fit-content">
        {t('goodsReceipts.detail.inventoryVisibility.hiddenBadge')}
      </Badge>
    ) : null;
  }

  return (
    <InventoryVisibilitySwitch
      product={product}
      name={itemName}
      pending={visibility.pendingIds.has(product.id)}
      onToggle={visibility.onToggle}
      showLabel={showLabel}
    />
  );
}
