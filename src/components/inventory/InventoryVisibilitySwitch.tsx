import { Switch } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { Product } from '@/types';
import { isHiddenFromInventoryListProduct } from '@/utils/productSet';

export function InventoryVisibilitySwitch({
  product,
  name,
  pending,
  onToggle,
  showLabel,
}: {
  readonly product: Product;
  readonly name: string;
  readonly pending: boolean;
  readonly onToggle: (product: Product, hidden: boolean) => void;

  readonly showLabel?: boolean;
}) {
  const { t } = useTranslation();
  const label = t('products.form.hiddenFromInventoryListLabel');
  return (
    <Switch
      size="sm"
      checked={isHiddenFromInventoryListProduct(product)}
      disabled={pending}
      onChange={(e) => onToggle(product, e.currentTarget.checked)}
      label={showLabel ? label : undefined}
      aria-label={`${label}: ${name}`}
    />
  );
}
