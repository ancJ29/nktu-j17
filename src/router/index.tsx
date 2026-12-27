import { ROUTES } from '@/constants/routes';
import { createBrowserRouter, Navigate } from 'react-router';
import type { RouteObject } from 'react-router';
import { IconName } from '@credo/base-ui/components';
import { appConfig } from '@/config';
import { featureFlags } from '@/utils/features';
import { getModulePermissions } from '@/utils/permissionReader';
import { isPricingManagementEnabled } from '@/utils/permission';
import { allowedPaymentsTabs } from '@/pages/payments/paymentsAccess';
import { readPaymentsAccess } from '@/pages/payments/readPaymentsAccess';
import { LookupV2PageRootGuarded } from './routeGuards';

import { AppDetailLayout, AppLayout, BaseLayout } from '@/layouts/AppLayout';
import { device } from '@credo/base-ui/utils';
import { isAdmin } from '@/config/env';
import { ForbiddenState } from '@/components/ForbiddenState';
import { RouteErrorState } from '@/components/RouteErrorState';

import { AccessViaQRCodePage, GuestLayout, LogoutPage, SignInPage } from './auth';

import {
  HomePage,
  ReportPage,
  MorePage,
  EmployeeListPage,
  EmployeeDetailPage,
  EmployeeFormPage,
  EmployeeOrgSettingsPage,
  ProductListPage,
  ProductDetailPage,
  ProductFormPage,
  QuotationListPage,
  QuotationDetailPage,
  QuotationFormPage,
  TruckAssetListPage,
  TruckAssetDetailPage,
  TruckAssetFormPage,
  OdometerLogListPage,
  CashBookPage,
  FuelReportPage,
  ProductInventoryListPage,
  CustomerListPage,
  CustomerDetailPage,
  CustomerFormPage,
  VendorListPage,
  VendorDetailPage,
  VendorFormPage,
  SalesOrderListPage,
  SalesOrderDetailPage,
  SalesOrderFormPage,
  DeliveryRequestListPage,
  DeliveryRequestDetailPage,
  DeliveryRequestFormPage,
  GoodsReceiptListPage,
  GoodsReceiptDetailPage,
  GoodsReceiptFormPage,
  PurchaseOrderListPage,
  PaymentsPage,
  PurchaseOrderDetailPage,
  PurchaseOrderFormPage,
  TransportOrderListPage,
  TransportOrderDetailPage,
  TransportOrderFormPage,
  TransportOrderMultiDropFormPage,
  TransportRouteListPage,
  TransportRouteFormPage,
  CostNormPage,
  DriverStatusPage,
  ProfilePage,
  AppConfigPage,
  DebugPage,
  ErrorPage,
  NotFoundPage,
  ForbiddenPage,
  SystemAdminPage,
  ClientConfigPage,
} from './pages';
import { byClient } from '@/config/client';

function conditionalComponent(flag: boolean, Component: React.ComponentType) {
  return flag ? <Component /> : <Navigate to={ROUTES.NOT_FOUND} replace />;
}

const showRestrictedItems = appConfig.features?.permissionManagement?.showRestrictedItems ?? false;

function gatedComponent(
  opts: { enabled?: boolean; requires?: () => boolean },
  Component: React.ComponentType,
) {
  if (opts.enabled === false) return <Navigate to={ROUTES.NOT_FOUND} replace />;
  if (opts.requires && !opts.requires()) {
    return showRestrictedItems ? <ForbiddenState /> : <Navigate to={ROUTES.FORBIDDEN} replace />;
  }
  return <Component />;
}

const gate = (module: string) => ({
  view: () => getModulePermissions(module).canView ?? false,
  create: () => getModulePermissions(module).canCreate ?? false,
  edit: () => getModulePermissions(module).canEdit ?? false,
});

const employeeGate = gate('employee');
const productGate = gate('product');
const customerGate = gate('customer');
const vendorGate = gate('vendor');
const salesOrderGate = gate('salesOrder');
const quotationGate = gate('quotation');
const deliveryRequestGate = gate('deliveryRequest');
const goodsReceiptGate = gate('goodsReceipt');
const purchaseOrderGate = gate('purchaseOrder');
const transportOrderGate = gate('transportOrder');
const transportRouteGate = gate('transportRoute');
const costNormGate = gate('costNorm');
const truckGate = gate('truck');
const oilTankGate = gate('oilTank');
const odometerLogGate = gate('odometerLog');
const cashBookGate = gate('cashBook');
const productInventoryGate = gate('productInventory');
const lookupV2Gate = gate('lookupV2');

const employeeDetailNav = {
  detailNav: (t: (key: string) => string) => [
    {
      icon: IconName.Users,
      label: t('__new__.07-entities.employees.title'),
      path: ROUTES.EMPLOYEES.LIST,
    },
  ],
};

const productDetailNav = {
  detailNav: (t: (key: string) => string) => [
    { icon: IconName.Package, label: t('common.labels.product'), path: ROUTES.PRODUCTS.LIST },
  ],
};

const truckAssetDetailNav = {
  detailNav: (t: (key: string) => string) => [
    {
      icon: IconName.Truck,
      label: t('assets.truck.title'),
      path: ROUTES.ASSETS.TRUCKS.LIST,
    },
  ],
};

const customerDetailNav = {
  detailNav: (t: (key: string) => string) => [
    {
      icon: IconName.ShoppingCart,
      label: t('common.labels.customer'),
      path: ROUTES.CUSTOMERS.LIST,
    },
  ],
};

const vendorDetailNav = {
  detailNav: (t: (key: string) => string) => [
    { icon: IconName.Truck, label: t('common.labels.vendor'), path: ROUTES.VENDORS.LIST },
  ],
};

const salesOrderDetailNav = {
  detailNav: (t: (key: string) => string) => [
    { icon: IconName.FileText, label: t('salesOrders.title'), path: ROUTES.SALES_ORDERS.LIST },
  ],
};

const deliveryRequestDetailNav = {
  detailNav: (t: (key: string) => string) => [
    {
      icon: IconName.TruckDelivery,
      label: t('deliveryRequests.title'),
      path: ROUTES.DELIVERY.LIST,
    },
  ],
};

const goodsReceiptDetailNav = {
  detailNav: (t: (key: string) => string) => [
    {
      icon: IconName.PackageImport,
      label: t('goodsReceipts.title'),
      path: ROUTES.GOODS_RECEIPTS.LIST,
    },
  ],
};

const purchaseOrderDetailNav = {
  detailNav: (t: (key: string) => string) => [
    {
      icon: IconName.FileText,
      label: t('purchaseOrders.title'),
      path: ROUTES.PURCHASE_ORDERS.LIST,
    },
  ],
};

const transportOrderDetailNav = {
  detailNav: (t: (key: string) => string) => [
    {
      icon: IconName.Truck,
      label: t('transportOrders.title'),
      path: ROUTES.TRANSPORT_ORDERS.LIST,
    },
  ],
};

const transportRouteDetailNav = {
  detailNav: (t: (key: string) => string) => [
    {
      icon: IconName.Route,
      label: t('transportRoutes.title'),
      path: ROUTES.TRANSPORT_ROUTES.LIST,
    },
  ],
};

const employeesEnabled = featureFlags.employees.enabled;

const employeeSelfManageEnabled = employeesEnabled && (featureFlags.employees.selfManage ?? false);
const permissionManagementEnabled = appConfig.features?.permissionManagement?.enabled ?? false;

const hasPermissionDelegates =
  (appConfig.features?.permissionManagement?.delegates?.length ?? 0) > 0;
const employeeOrgGate = {
  view: () =>
    permissionManagementEnabled &&
    (hasPermissionDelegates || (getModulePermissions('permissionManagement').canView ?? false)),
};
const productsEnabled = featureFlags.products.enabled;
const trucksEnabled = featureFlags.trucks.enabled;
const oilTanksEnabled = featureFlags.oilTanks.enabled;
const odometerLogEnabled = featureFlags.nktuOdometerLog.enabled;
const cashBookEnabled = featureFlags.nktuCashBook.enabled;
const productInventoryEnabled = featureFlags.productInventory.enabled;
const customersEnabled = featureFlags.customers.enabled;
const vendorsEnabled = featureFlags.vendors.enabled;
const salesOrdersEnabled = featureFlags.salesOrders.enabled;
const deliveryRequestsEnabled = featureFlags.deliveryRequests.enabled;
const goodsReceiptsEnabled = featureFlags.goodsReceipts.enabled;
const purchaseOrdersEnabled = featureFlags.purchaseOrders.enabled;
const transportOrdersEnabled = featureFlags.transportOrders.enabled;
const lookupV2Enabled = featureFlags.lookupV2.enabled;

const employeeRoutes: RouteObject[] = [
  {
    path: ROUTES.EMPLOYEES.LIST,
    element: gatedComponent(
      { enabled: employeesEnabled, requires: employeeGate.view },
      EmployeeListPage,
    ),
  },
  {
    path: ROUTES.EMPLOYEES.ORG_SETTINGS,
    element: gatedComponent(
      { enabled: employeeSelfManageEnabled, requires: employeeOrgGate.view },
      EmployeeOrgSettingsPage,
    ),
  },
];

const employeeDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.EMPLOYEES.NEW,
    element: gatedComponent(
      { enabled: employeesEnabled, requires: employeeGate.create },
      EmployeeFormPage,
    ),
    handle: employeeDetailNav,
  },
  {
    path: ROUTES.EMPLOYEES.DETAIL,
    element: gatedComponent(
      { enabled: employeesEnabled, requires: employeeGate.view },
      EmployeeDetailPage,
    ),
    handle: employeeDetailNav,
  },
  {
    path: ROUTES.EMPLOYEES.EDIT,
    element: gatedComponent(
      { enabled: employeesEnabled, requires: employeeGate.edit },
      EmployeeFormPage,
    ),
    handle: employeeDetailNav,
  },
];

const productRoutes: RouteObject[] = [
  {
    path: ROUTES.PRODUCTS.LIST,
    element: gatedComponent(
      { enabled: productsEnabled, requires: productGate.view },
      ProductListPage,
    ),
  },
];

const productDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.PRODUCTS.NEW,
    element: gatedComponent(
      { enabled: productsEnabled, requires: productGate.create },
      ProductFormPage,
    ),
    handle: productDetailNav,
  },
  {
    path: ROUTES.PRODUCTS.DETAIL,
    element: gatedComponent(
      { enabled: productsEnabled, requires: productGate.view },
      ProductDetailPage,
    ),
    handle: productDetailNav,
  },
  {
    path: ROUTES.PRODUCTS.EDIT,
    element: gatedComponent(
      { enabled: productsEnabled, requires: productGate.edit },
      ProductFormPage,
    ),
    handle: productDetailNav,
  },
];

const quotationRoutes: RouteObject[] = [
  {
    path: ROUTES.QUOTATIONS.LIST,
    element: gatedComponent({ requires: quotationGate.view }, QuotationListPage),
  },
];

const quotationDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.QUOTATIONS.NEW,
    element: gatedComponent({ requires: quotationGate.create }, QuotationFormPage),
  },
  {
    path: ROUTES.QUOTATIONS.DETAIL,
    element: gatedComponent({ requires: quotationGate.view }, QuotationDetailPage),
  },
  {
    path: ROUTES.QUOTATIONS.EDIT,
    element: gatedComponent({ requires: quotationGate.edit }, QuotationFormPage),
  },
];

const truckAssetRoutes: RouteObject[] = [
  {
    path: ROUTES.ASSETS.TRUCKS.LIST,
    element: gatedComponent(
      { enabled: trucksEnabled, requires: truckGate.view },
      TruckAssetListPage,
    ),
  },
];

const truckAssetDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.ASSETS.TRUCKS.NEW,
    element: gatedComponent(
      { enabled: trucksEnabled, requires: truckGate.create },
      TruckAssetFormPage,
    ),
    handle: truckAssetDetailNav,
  },
  {
    path: ROUTES.ASSETS.TRUCKS.DETAIL,
    element: gatedComponent(
      { enabled: trucksEnabled, requires: truckGate.view },
      TruckAssetDetailPage,
    ),
    handle: truckAssetDetailNav,
  },
  {
    path: ROUTES.ASSETS.TRUCKS.EDIT,
    element: gatedComponent(
      { enabled: trucksEnabled, requires: truckGate.edit },
      TruckAssetFormPage,
    ),
    handle: truckAssetDetailNav,
  },
];

const odometerLogRoutes: RouteObject[] = [
  {
    path: ROUTES.ODOMETER_LOGS.LIST,

    element: gatedComponent(
      { enabled: odometerLogEnabled, requires: odometerLogGate.view },
      OdometerLogListPage,
    ),
  },
];

const cashBookRoutes: RouteObject[] = [
  {
    path: ROUTES.CASH_BOOK.LIST,
    element: gatedComponent(
      { enabled: cashBookEnabled, requires: cashBookGate.view },
      CashBookPage,
    ),
  },
];

const oilTankRoutes: RouteObject[] = [
  {
    path: ROUTES.OIL_TANKS.LIST,
    element: gatedComponent(
      { enabled: oilTanksEnabled, requires: oilTankGate.view },
      FuelReportPage,
    ),
  },
];

const customerRoutes: RouteObject[] = [
  {
    path: ROUTES.CUSTOMERS.LIST,
    element: gatedComponent(
      { enabled: customersEnabled, requires: customerGate.view },
      CustomerListPage,
    ),
  },
];

const customerDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.CUSTOMERS.NEW,
    element: gatedComponent(
      { enabled: customersEnabled, requires: customerGate.create },
      CustomerFormPage,
    ),
    handle: customerDetailNav,
  },
  {
    path: ROUTES.CUSTOMERS.DETAIL,
    element: gatedComponent(
      { enabled: customersEnabled, requires: customerGate.view },
      CustomerDetailPage,
    ),
    handle: customerDetailNav,
  },
  {
    path: ROUTES.CUSTOMERS.EDIT,
    element: gatedComponent(
      { enabled: customersEnabled, requires: customerGate.edit },
      CustomerFormPage,
    ),
    handle: customerDetailNav,
  },
];

const vendorRoutes: RouteObject[] = [
  {
    path: ROUTES.VENDORS.LIST,
    element: gatedComponent({ enabled: vendorsEnabled, requires: vendorGate.view }, VendorListPage),
  },
];

const vendorDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.VENDORS.NEW,
    element: gatedComponent(
      { enabled: vendorsEnabled, requires: vendorGate.create },
      VendorFormPage,
    ),
    handle: vendorDetailNav,
  },
  {
    path: ROUTES.VENDORS.DETAIL,
    element: gatedComponent(
      { enabled: vendorsEnabled, requires: vendorGate.view },
      VendorDetailPage,
    ),
    handle: vendorDetailNav,
  },
  {
    path: ROUTES.VENDORS.EDIT,
    element: gatedComponent({ enabled: vendorsEnabled, requires: vendorGate.edit }, VendorFormPage),
    handle: vendorDetailNav,
  },
];

const salesOrderRoutes: RouteObject[] = [
  {
    path: ROUTES.SALES_ORDERS.LIST,
    element: gatedComponent(
      { enabled: salesOrdersEnabled, requires: salesOrderGate.view },
      SalesOrderListPage,
    ),
  },
];

const salesOrderDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.SALES_ORDERS.NEW,
    element: gatedComponent(
      { enabled: salesOrdersEnabled, requires: salesOrderGate.create },
      SalesOrderFormPage,
    ),
    handle: salesOrderDetailNav,
  },
  {
    path: ROUTES.SALES_ORDERS.DETAIL,
    element: gatedComponent(
      { enabled: salesOrdersEnabled, requires: salesOrderGate.view },
      SalesOrderDetailPage,
    ),
    handle: salesOrderDetailNav,
  },
  {
    path: ROUTES.SALES_ORDERS.EDIT,
    element: gatedComponent(
      { enabled: salesOrdersEnabled, requires: salesOrderGate.edit },
      SalesOrderFormPage,
    ),
    handle: salesOrderDetailNav,
  },
];

const deliveryRequestRoutes: RouteObject[] = [
  {
    path: ROUTES.DELIVERY.LIST,
    element: gatedComponent(
      { enabled: deliveryRequestsEnabled, requires: deliveryRequestGate.view },
      DeliveryRequestListPage,
    ),
  },
];

const deliveryRequestDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.DELIVERY.NEW,
    element: gatedComponent(
      { enabled: deliveryRequestsEnabled, requires: deliveryRequestGate.create },
      DeliveryRequestFormPage,
    ),
    handle: deliveryRequestDetailNav,
  },
  {
    path: ROUTES.DELIVERY.DETAIL,
    element: gatedComponent(
      {
        enabled: deliveryRequestsEnabled,

        requires: byClient({ nktu: () => true }, deliveryRequestGate.view),
      },
      DeliveryRequestDetailPage,
    ),
    handle: deliveryRequestDetailNav,
  },
  {
    path: ROUTES.DELIVERY.EDIT,
    element: gatedComponent(
      { enabled: deliveryRequestsEnabled, requires: deliveryRequestGate.edit },
      DeliveryRequestFormPage,
    ),
    handle: deliveryRequestDetailNav,
  },
];

const goodsReceiptRoutes: RouteObject[] = [
  {
    path: ROUTES.GOODS_RECEIPTS.LIST,
    element: gatedComponent(
      { enabled: goodsReceiptsEnabled, requires: goodsReceiptGate.view },
      GoodsReceiptListPage,
    ),
  },
];

const goodsReceiptDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.GOODS_RECEIPTS.NEW,
    element: gatedComponent(
      { enabled: goodsReceiptsEnabled, requires: goodsReceiptGate.create },
      GoodsReceiptFormPage,
    ),
    handle: goodsReceiptDetailNav,
  },
  {
    path: ROUTES.GOODS_RECEIPTS.DETAIL,
    element: gatedComponent(
      { enabled: goodsReceiptsEnabled, requires: goodsReceiptGate.view },
      GoodsReceiptDetailPage,
    ),
    handle: goodsReceiptDetailNav,
  },
  {
    path: ROUTES.GOODS_RECEIPTS.EDIT,
    element: gatedComponent(
      { enabled: goodsReceiptsEnabled, requires: goodsReceiptGate.edit },
      GoodsReceiptFormPage,
    ),
    handle: goodsReceiptDetailNav,
  },
];

const purchaseOrderRoutes: RouteObject[] = [
  {
    path: ROUTES.PURCHASE_ORDERS.LIST,
    element: gatedComponent(
      { enabled: purchaseOrdersEnabled, requires: purchaseOrderGate.view },
      PurchaseOrderListPage,
    ),
  },
];

const paymentsRoutes: RouteObject[] = [
  {
    path: ROUTES.PAYMENTS.LIST,
    element: gatedComponent(
      {
        enabled: featureFlags.paymentTerms.enabled && isPricingManagementEnabled(),
        requires: () => allowedPaymentsTabs(readPaymentsAccess()).length > 0,
      },
      PaymentsPage,
    ),
  },
];

const purchaseOrderDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.PURCHASE_ORDERS.NEW,
    element: gatedComponent(
      { enabled: purchaseOrdersEnabled, requires: purchaseOrderGate.create },
      PurchaseOrderFormPage,
    ),
    handle: purchaseOrderDetailNav,
  },
  {
    path: ROUTES.PURCHASE_ORDERS.DETAIL,
    element: gatedComponent(
      { enabled: purchaseOrdersEnabled, requires: purchaseOrderGate.view },
      PurchaseOrderDetailPage,
    ),
    handle: purchaseOrderDetailNav,
  },
  {
    path: ROUTES.PURCHASE_ORDERS.EDIT,
    element: gatedComponent(
      { enabled: purchaseOrdersEnabled, requires: purchaseOrderGate.edit },
      PurchaseOrderFormPage,
    ),
    handle: purchaseOrderDetailNav,
  },
];

const transportOrderRoutes: RouteObject[] = [
  {
    path: ROUTES.TRANSPORT_ORDERS.LIST,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: transportOrderGate.view },
      TransportOrderListPage,
    ),
  },
];

const transportRouteDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.TRANSPORT_ROUTES.NEW,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: transportRouteGate.create },
      TransportRouteFormPage,
    ),
    handle: transportRouteDetailNav,
  },
  {
    path: ROUTES.TRANSPORT_ROUTES.EDIT,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: transportRouteGate.edit },
      TransportRouteFormPage,
    ),
    handle: transportRouteDetailNav,
  },
];

const transportRouteRoutes: RouteObject[] = [
  {
    path: ROUTES.TRANSPORT_ROUTES.LIST,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: transportRouteGate.view },
      TransportRouteListPage,
    ),
  },
];

const costNormRoutes: RouteObject[] = [
  {
    path: ROUTES.COST_NORMS.LIST,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: costNormGate.view },
      CostNormPage,
    ),
  },
];

const driverStatusRoutes: RouteObject[] = [
  {
    path: ROUTES.DRIVER_STATUS.LIST,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: transportOrderGate.view },
      DriverStatusPage,
    ),
  },
];

const transportOrderDetailRoutes: RouteObject[] = [
  {
    path: ROUTES.TRANSPORT_ORDERS.NEW,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: transportOrderGate.create },
      TransportOrderFormPage,
    ),
    handle: transportOrderDetailNav,
  },
  {
    path: ROUTES.TRANSPORT_ORDERS.DETAIL,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: transportOrderGate.view },
      TransportOrderDetailPage,
    ),
    handle: transportOrderDetailNav,
  },
  {
    path: ROUTES.TRANSPORT_ORDERS.EDIT,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: transportOrderGate.edit },
      TransportOrderFormPage,
    ),
    handle: transportOrderDetailNav,
  },
  {
    path: ROUTES.TRANSPORT_ORDERS.NEW_MULTI_DROP,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: transportOrderGate.create },
      TransportOrderMultiDropFormPage,
    ),
    handle: transportOrderDetailNav,
  },
  {
    path: ROUTES.TRANSPORT_ORDERS.EDIT_MULTI_DROP,
    element: gatedComponent(
      { enabled: transportOrdersEnabled, requires: transportOrderGate.edit },
      TransportOrderMultiDropFormPage,
    ),
    handle: transportOrderDetailNav,
  },
];

const router = createBrowserRouter([
  {
    element: <BaseLayout />,

    errorElement: <RouteErrorState />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: ROUTES.APP.MAIN, element: <HomePage /> },
          { path: ROUTES.REPORTS, element: <ReportPage /> },
          ...employeeRoutes,
          ...deliveryRequestRoutes,
          ...salesOrderRoutes,
          ...goodsReceiptRoutes,
          ...purchaseOrderRoutes,
          ...paymentsRoutes,
          ...transportOrderRoutes,
          ...transportRouteRoutes,
          ...costNormRoutes,
          ...driverStatusRoutes,
          {
            path: ROUTES.LOOKUPS_V2.LIST,
            element: gatedComponent(
              { enabled: lookupV2Enabled, requires: lookupV2Gate.view },
              LookupV2PageRootGuarded,
            ),
          },
          ...productRoutes,
          ...quotationRoutes,
          ...truckAssetRoutes,
          ...odometerLogRoutes,
          ...cashBookRoutes,
          ...oilTankRoutes,
          {
            path: ROUTES.INVENTORY.PRODUCTS,
            element: gatedComponent(
              { enabled: productInventoryEnabled, requires: productInventoryGate.view },
              ProductInventoryListPage,
            ),
          },
          ...customerRoutes,
          ...vendorRoutes,
          { path: ROUTES.MORE, element: conditionalComponent(device.isMobile, MorePage) },
          { path: ROUTES.PROFILE, element: <ProfilePage /> },
          {
            path: ROUTES.CONFIGURATION.APP_CONFIG,
            element: gatedComponent({ enabled: isAdmin }, AppConfigPage),
          },
          {
            path: ROUTES.CONFIGURATION.DEBUG,
            element: gatedComponent({ enabled: isAdmin }, DebugPage),
          },
        ],
      },

      {
        element: <AppDetailLayout />,
        children: [
          ...employeeDetailRoutes,
          ...productDetailRoutes,
          ...quotationDetailRoutes,
          ...truckAssetDetailRoutes,
          ...customerDetailRoutes,
          ...vendorDetailRoutes,
          ...salesOrderDetailRoutes,
          ...transportOrderDetailRoutes,
          ...transportRouteDetailRoutes,
          ...deliveryRequestDetailRoutes,
          ...goodsReceiptDetailRoutes,
          ...purchaseOrderDetailRoutes,
        ],
      },

      { path: ROUTES.AUTH.LOGOUT, element: <LogoutPage /> },
      {
        element: <GuestLayout />,
        children: [
          { path: ROUTES.AUTH.LOGIN, element: <SignInPage /> },
          ...(appConfig.auth.loginViaQRCode
            ? [{ path: ROUTES.AUTH.LOGIN_VIA_QR_CODE, element: <AccessViaQRCodePage /> }]
            : []),
        ],
      },
    ],
  },

  { path: ROUTES.SYSTEM_ADMIN, element: <SystemAdminPage /> },

  { path: ROUTES.CREDO_SME.CLIENT_CONFIG, element: <ClientConfigPage /> },

  { path: ROUTES.ERROR, element: <ErrorPage /> },
  { path: ROUTES.FORBIDDEN, element: <ForbiddenPage /> },
  { path: ROUTES.NOT_FOUND, element: <NotFoundPage /> },
  { path: '*', element: <Navigate to={ROUTES.NOT_FOUND} replace /> },
]);

export default router;
