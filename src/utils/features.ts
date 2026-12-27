import { appConfig } from '@/config';

const features = appConfig?.features;

export const featureFlags = {
  employees: {
    enabled: features?.employees?.enabled ?? true,
    selfManage: features?.employees?.selfManage ?? false,
  },
  products: {
    enabled: features?.products?.enabled ?? false,
  },
  customers: {
    enabled: features?.customers?.enabled ?? false,
  },
  vendors: {
    enabled: features?.vendors?.enabled ?? false,
  },
  salesOrders: {
    enabled: features?.salesOrders?.enabled ?? false,
  },
  deliveryRequests: {
    enabled: features?.deliveryRequests?.enabled ?? false,
  },
  goodsReceipts: {
    enabled: features?.goodsReceipts?.enabled ?? false,
  },
  purchaseOrders: {
    enabled: features?.purchaseOrders?.enabled ?? false,
  },
  paymentTerms: {
    enabled: features?.paymentTerms?.enabled ?? false,
    defaultDays: features?.paymentTerms?.defaultDays ?? 30,
  },
  transportOrders: {
    enabled: features?.transportOrders?.enabled ?? false,
  },
  productInventory: {
    enabled: features?.productInventory?.enabled ?? false,
  },
  lookupV2: {
    enabled: features?.lookupV2?.enabled ?? false,
  },
  trucks: {
    enabled: features?.trucks?.enabled ?? false,
  },
  oilTanks: {
    enabled: features?.oilTanks?.enabled ?? false,
  },

  nktuOdometerLog: {
    enabled: features?.nktuOdometerLog?.enabled ?? false,
  },

  nktuCashBook: {
    enabled: features?.nktuCashBook?.enabled ?? false,
  },
};
