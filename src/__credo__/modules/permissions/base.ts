import type { Permissions } from './types.js';

export const BASE_PERMISSIONS: Permissions = {
  employee: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canSetPassword: false,
      canIssueMagicLink: false,
      canToggleStatus: false,
      canViewActivityLog: false,
    },
  },
  product: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canViewPrice: false,
      canManagePrice: false,
      canUploadPhoto: false,
      canManageInventory: false,
    },
  },
  material: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canManageInventory: false,
    },
  },
  customer: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canExport: false,
    },
  },
  vendor: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  salesOrder: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canTransitionStatus: false,
      canCancel: false,
      canManualRelease: false,
      canExport: false,

      canViewPrice: false,

      canViewSetComponentInventory: false,

      canTakePhoto: false,

      canEditDeliveryPackageSize: false,

      canEditItemWarehouseFields: false,

      canManagePayment: false,

      canAssignWarehouseStaff: false,
    },
    query: {
      canViewAll: false,
      canViewSelf: false,

      canViewAllAsWarehouse: false,
    },
  },
  deliveryRequest: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canManagePhotos: false,
      canReorder: false,

      canConfirmDelivered: false,
      canCancel: false,

      canAssignWarehouseStaff: false,
    },
    query: {
      canViewAll: false,
      canViewSelf: false,

      canViewAllAsWarehouse: false,
    },
  },
  goodsReceipt: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canConfirmReceived: false,
      canCancel: false,
    },
  },
  warehouseReceipt: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  warehouseDeliveryNote: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  transportOrder: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canTransitionStatus: false,
      canCancel: false,
      canViewPrice: false,
      canExport: false,
    },
  },
  location: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  productInventory: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canBulkImport: false,

      canResetNegative: false,
    },
  },
  materialInventory: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  permissionManagement: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canModify: false,
    },
  },
  lookupV2: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  truck: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canExport: false,
    },
    query: {
      canViewAll: false,
      canViewSelf: false,
    },
  },

  oilTank: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  greenhouse: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  crop: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  cropDiaryTemplate: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  cropDiary: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },

  transportRoute: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },

  costNorm: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },

  report: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },

  quotation: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    query: {
      canViewAll: false,
      canViewSelf: false,
    },
  },

  odometerLog: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canManagePayment: false,
    },
    query: {
      canViewAll: false,
      canViewSelf: false,
    },
  },

  purchaseOrder: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canViewPrice: false,
      canMarkPaid: false,

      canTakePhoto: false,

      canMarkReceived: false,
    },
    query: {
      canViewAll: false,
      canViewSelf: false,
    },
  },

  cashBook: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    actions: {
      canExport: false,
    },
  },

  productStockLog: {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
};
