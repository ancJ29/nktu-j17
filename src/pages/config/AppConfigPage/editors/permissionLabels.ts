export const PERM_MODULE_LABELS: Record<string, string> = {
  crop: 'Crop',
  cropDiary: 'Crop Diary',
  cropDiaryTemplate: 'Crop Diary Template',
  costNorm: 'Cost Norm',
  customer: 'Customer',
  deliveryRequest: 'Delivery Request',
  employee: 'Employee',
  goodsReceipt: 'Goods Receipt',
  greenhouse: 'Greenhouse',
  location: 'Location',

  lookup: 'Lookup (v1 — retired, no effect)',
  lookupV2: 'Lookup (v2)',
  material: 'Material',
  materialInventory: 'Material Inventory',
  oilTank: 'Oil Tank',
  permissionManagement: 'Permission Management',
  product: 'Product',
  productInventory: 'Product Inventory',
  report: 'Report',
  quotation: 'Quotation',
  odometerLog: 'Odometer Log',
  cashBook: 'Cash Book',
  productStockLog: 'Product Stock Log',
  purchaseOrder: 'Purchase Order',
  salesOrder: 'Sales Order',
  transportOrder: 'Transport Order',
  transportRoute: 'Transport Route',
  truck: 'Truck',
  vendor: 'Vendor',
  warehouseReceipt: 'Warehouse Receipt',
  warehouseDeliveryNote: 'Warehouse Delivery Note',
};

export const PERM_LABELS: Record<string, string> = {
  canCreate: 'Add',
  canDelete: 'Del',
  canEdit: 'Edit',
  canView: 'View',
  actionsGroup: 'Actions',
  queryGroup: 'Query',
  enableAll: 'Enable all',
  disableAll: 'Disable all',
};

export const PERM_FLAG_LABELS: Record<string, string> = {
  canCancel: 'Cancel',
  canConfirmDelivered: 'Confirm Delivered',
  canConfirmReceived: 'Confirm Received',
  canExport: 'Export to Excel',
  canIssueMagicLink: 'Issue Magic Link',
  canManualRelease: 'Manual Release',
  canModify: 'Modify Permissions',
  canSetPassword: 'Set Password',
  canToggleStatus: 'Toggle Status',
  canTransitionStatus: 'Change Status',
  canViewAll: 'View all records',
  canViewPrice: 'View Prices',
  canViewSelf: 'View own records',
  canReorder: 'Re-order deliveries',
  canManagePhotos: 'Manage Photos',
  canManageInventory: 'Manage Inventory',
  canViewActivityLog: 'View Activity Log',
  canBulkImport: 'Bulk Import',
  canResetNegative: 'Set negative stock to 0',
  canViewSetComponentInventory: 'View component inventory of sets',
  canManagePrice: 'Manage Prices',
  canTakePhoto: 'Take Photos',
  canUploadPhoto: 'Upload Photos',
  canEditDeliveryPackageSize: 'Edit Delivery Package Size',
  canEditItemWarehouseFields: 'Edit Warehouse Line Fields',
  canManagePayment: 'Record Payments',
  canMarkPaid: 'Mark paid and set deadline',
  canMarkReceived: 'Mark received',
  canAssignWarehouseStaff: 'Assign Warehouse Staff',
  canViewAllAsWarehouse: 'View all records (warehouse)',
};

export type PermissionEditorLabels = {
  module: (key: string) => string;
  flag: (key: string) => string;
  crud: (key: string) => string;
  actions: string;
  query: string;
  enable: string;
  disable: string;
  enableAll: string;
  disableAll: string;
  noClientPermissions: string;
};

export const EN_PERMISSION_EDITOR_LABELS: PermissionEditorLabels = {
  module: (key) => PERM_MODULE_LABELS[key] ?? key,
  flag: (key) => PERM_FLAG_LABELS[key] ?? key,
  crud: (key) => PERM_LABELS[key] ?? key,
  actions: 'Actions',
  query: 'Query',
  enable: 'Enable',
  disable: 'Disable',
  enableAll: 'Enable all',
  disableAll: 'Disable all',
  noClientPermissions:
    'Client has no permissions to restrict. Grant client-level access in the Client Permissions section first.',
};
