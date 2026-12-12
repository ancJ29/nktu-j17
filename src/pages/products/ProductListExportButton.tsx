import { Button, Menu } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

type Props = {
  readonly stockChoice: boolean;

  readonly stockLoaded: boolean;
  readonly loading: boolean;
  readonly disabled: boolean;
  readonly onExportProducts: () => void;
  readonly onExportStock: () => void;
};

export function ProductListExportButton({
  stockChoice,
  stockLoaded,
  loading,
  disabled,
  onExportProducts,
  onExportStock,
}: Props) {
  const { t } = useTranslation();
  const button = (
    <Button
      variant="default"
      size="sm"
      leftSection={<IconDownload size={16} />}
      onClick={stockChoice ? undefined : onExportProducts}
      loading={loading}
      disabled={disabled}
    >
      {t('common.actions.exportExcel')}
    </Button>
  );
  if (!stockChoice) return button;
  return (
    <Menu position="bottom-start" disabled={disabled}>
      <Menu.Target>{button}</Menu.Target>
      <Menu.Dropdown>
        <Menu.Item onClick={onExportProducts}>{t('products.exportChoice.products')}</Menu.Item>
        <Menu.Item disabled={!stockLoaded} onClick={onExportStock}>
          {t('products.exportChoice.stock')}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
