export const ROUTES = {
  APP: {
    MAIN: '/',
  },
  EMPLOYEES: {
    LIST: '/employees',
    NEW: '/employees/new',

    ORG_SETTINGS: '/employees/organization',
    DETAIL: '/employees/:id',
    EDIT: '/employees/:id/edit',
  },
  PROFILE: '/profile',
  MORE: '/more',
  REPORTS: '/reports',

  AUTH: {
    LOGIN: '/login',
    LOGOUT: '/logout',
    LOGIN_VIA_QR_CODE: '/login-via-qr-code',
  },
  DELIVERY: {
    LIST: '/delivery',
    NEW: '/delivery/new',
    DETAIL: '/delivery/:id',
    EDIT: '/delivery/:id/edit',
  },
  SALES_ORDERS: {
    LIST: '/sales-orders',
    NEW: '/sales-orders/new',
    DETAIL: '/sales-orders/:id',
    EDIT: '/sales-orders/:id/edit',
  },
  GOODS_RECEIPTS: {
    LIST: '/goods-receipts',
    NEW: '/goods-receipts/new',
    DETAIL: '/goods-receipts/:id',
    EDIT: '/goods-receipts/:id/edit',
  },
  PURCHASE_ORDERS: {
    LIST: '/purchase-orders',
    NEW: '/purchase-orders/new',
    DETAIL: '/purchase-orders/:id',
    EDIT: '/purchase-orders/:id/edit',
  },

  PAYMENTS: {
    LIST: '/payments',
  },
  TRANSPORT_ORDERS: {
    LIST: '/transport-orders',
    NEW: '/transport-orders/new',
    DETAIL: '/transport-orders/:id',
    EDIT: '/transport-orders/:id/edit',

    NEW_MULTI_DROP: '/transport-orders/new-multi-drop',
    EDIT_MULTI_DROP: '/transport-orders/:id/edit-multi-drop',
  },

  TRANSPORT_ROUTES: {
    LIST: '/transport-routes',
    NEW: '/transport-routes/new',
    EDIT: '/transport-routes/:id/edit',
  },

  COST_NORMS: {
    LIST: '/cost-norms',
  },

  DRIVER_STATUS: {
    LIST: '/driver-status',
  },
  INVENTORY: {
    PRODUCTS: '/inventory/products',
  },

  QUOTATIONS: {
    LIST: '/quotations',
    NEW: '/quotations/new',
    DETAIL: '/quotations/:id',
    EDIT: '/quotations/:id/edit',
  },
  ASSETS: {
    TRUCKS: {
      LIST: '/assets/trucks',
      NEW: '/assets/trucks/new',
      DETAIL: '/assets/trucks/:id',
      EDIT: '/assets/trucks/:id/edit',
    },
  },
  ODOMETER_LOGS: {
    LIST: '/odometer-logs',
  },
  CASH_BOOK: {
    LIST: '/cash-book',
  },
  OIL_TANKS: {
    LIST: '/oil-tanks',
  },
  PRODUCTS: {
    LIST: '/products',
    NEW: '/products/new',
    DETAIL: '/products/:id',
    EDIT: '/products/:id/edit',
  },
  CUSTOMERS: {
    LIST: '/customers',
    NEW: '/customers/new',
    DETAIL: '/customers/:id',
    EDIT: '/customers/:id/edit',
  },
  VENDORS: {
    LIST: '/vendors',
    NEW: '/vendors/new',
    DETAIL: '/vendors/:id',
    EDIT: '/vendors/:id/edit',
  },
  LOOKUPS_V2: {
    LIST: '/lookups-v2',
  },
  CONFIGURATION: {
    APP_CONFIG: '/app-config',
    DEBUG: '/debug',
  },
  NOT_FOUND: '/404-not-found',
  FORBIDDEN: '/403-forbidden',
  ERROR: '/error',
  SYSTEM_ADMIN: '/8dc52354/system-admin',

  CREDO_SME: {
    CLIENT_CONFIG: '/5fdb0520ef6/client-config',
  },
} as const;
