export type ProductListVariant = {
  showColumnHeaderFilters: boolean;

  stockExport: { stockUpdatedColumn: boolean } | null;
};

export const DEFAULT_PRODUCT_LIST_VARIANT: ProductListVariant = {
  showColumnHeaderFilters: false,
  stockExport: null,
};

export const NKTU_PRODUCT_LIST_VARIANT: ProductListVariant = {
  showColumnHeaderFilters: true,
  stockExport: { stockUpdatedColumn: true },
};
