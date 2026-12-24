import type { CMngtAppConfig } from '@credo/kits/types';

export type AppInfo = CMngtAppConfig['app'];

export type SectionKey =
  | 'appInfo'
  | 'auth'
  | 'employees'
  | 'permissionManagement'
  | 'activityLog'
  | 'pricing'
  | 'paymentTerms'
  | 'products'
  | 'productInventory'
  | 'trucks'
  | 'oilTanks'
  | 'nktuOdometerLog'
  | 'nktuCashBook'
  | 'customers'
  | 'vendors'
  | 'salesOrders'
  | 'quotations'
  | 'deliveryRequests'
  | 'goodsReceipts'
  | 'purchaseOrders'
  | 'transportOrders'
  | 'lookupV2'
  | 'permissions'
  | 'deptPermissions'
  | 'displaySettings'
  | 'companyInfo'
  | 'theme'
  | 'layout'
  | 'languages'
  | 'navigation'
  | 'translations';

export const ALL_SECTIONS: SectionKey[] = [
  'appInfo',
  'auth',
  'employees',
  'permissionManagement',
  'activityLog',
  'pricing',
  'paymentTerms',
  'products',
  'productInventory',
  'trucks',
  'oilTanks',
  'nktuOdometerLog',
  'nktuCashBook',
  'customers',
  'vendors',
  'salesOrders',
  'quotations',
  'deliveryRequests',
  'goodsReceipts',
  'purchaseOrders',
  'transportOrders',
  'lookupV2',
  'permissions',
  'deptPermissions',
  'displaySettings',
  'companyInfo',
  'theme',
  'layout',
  'languages',
  'navigation',
  'translations',
];

export const ACCESS_KEY_STORAGE = '__c_mngt_admin_key__';
