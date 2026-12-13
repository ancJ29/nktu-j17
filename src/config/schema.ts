import { getEnvVar } from '@credo/base-ui/utils';
import type { CMngtAppConfig as AppConfig } from '@credo/kits/types';
import { CredoAppConfigSchema, type CredoAppConfig } from '@credo/base-ui/types';
import { IconName } from '@credo/base-ui/components';
import { z } from 'zod';
import { defaultNavigation } from './navigation';
import { CompanyInfoSchema } from './companyInfoSchema';

const CMngtNavigationItemSchema = z.object({
  id: z.string().min(1),
  path: z.string().optional(),
  labelKey: z.string().min(1).optional(),
  label: z.string().min(1),
  icon: z.enum(IconName),
  hidden: z.boolean().optional(),
  navbar: z.boolean().optional(),
  get subs() {
    return z.array(CMngtNavigationItemSchema).optional();
  },
});

const CMngtNavigationConfigSchema = z.object({
  pc: z.array(CMngtNavigationItemSchema),
  mobile: z.array(CMngtNavigationItemSchema),
});

const CMngtNavigationItemV2Schema = CMngtNavigationItemSchema.extend({
  hiddenForDepartments: z.array(z.string()).optional(),

  visibleForEmployeeIds: z.array(z.string()).optional(),
  get subs() {
    return z.array(CMngtNavigationItemV2Schema).optional();
  },
});

const CMngtNavigationV2Schema = z.object({
  pc: z.array(CMngtNavigationItemV2Schema),
});

const TranslatableSchema = z.record(z.string(), z.string());

const OptionSchema = z.object({
  value: z.string(),

  label: TranslatableSchema,
});

export type ConfigOption = z.infer<typeof OptionSchema>;

const PartialModulePermissionsSchema = z.object({
  canView: z.boolean().optional(),
  canCreate: z.boolean().optional(),
  canEdit: z.boolean().optional(),
  canDelete: z.boolean().optional(),
  actions: z.record(z.string(), z.boolean()).optional(),
  query: z.record(z.string(), z.boolean()).optional(),
});

const PartialPermissionsSchema = z.record(z.string(), PartialModulePermissionsSchema).optional();

const DepartmentOptionSchema = OptionSchema.extend({
  permissions: PartialPermissionsSchema,
});

export type DepartmentOption = z.infer<typeof DepartmentOptionSchema>;

const EmployeesFeaturesSchema = z
  .object({
    enabled: z.boolean().default(true),

    selfManage: z.boolean().default(false),

    v2: z.boolean().default(false),
    email: z.boolean().default(false),
    position: z.boolean().default(false),
    department: z.boolean().default(false),
    allowLogin: z.boolean().default(false),
    bulkImport: z.boolean().default(false),
    avatar: z.boolean().default(false),
    startDate: z.boolean().default(false),
    address: z.boolean().default(false),
    dateOfBirth: z.boolean().default(false),
    driverProfile: z.boolean().default(false),
    driverDepartments: z.array(z.string()).default([]),
    codePrefix: z.string().default('EMP-'),
    codePadLength: z.number().int().min(0).max(12).default(4),
    departmentOptions: z.array(DepartmentOptionSchema).default([]),
    positionOptions: z.array(OptionSchema).default([]),
  })
  .default({
    enabled: true,
    selfManage: false,
    v2: false,
    email: false,
    position: false,
    department: false,
    allowLogin: false,
    bulkImport: false,
    avatar: false,
    startDate: false,
    address: false,
    dateOfBirth: false,
    driverProfile: false,
    driverDepartments: [],
    codePrefix: 'EMP-',
    codePadLength: 4,
    positionOptions: [],
    departmentOptions: [],
  });

const PermissionManagementFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    rootUserOnly: z.boolean().default(true),
    showRestrictedItems: z.boolean().default(false),

    useServerPermissions: z.boolean().default(false),

    delegates: z.array(z.string()).default([]),
  })
  .default({
    enabled: false,
    rootUserOnly: true,
    showRestrictedItems: false,
    useServerPermissions: false,
    delegates: [],
  });

const ActivityLogFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
  })
  .default({ enabled: false });

const PricingFeaturesSchema = z
  .object({
    enabled: z.boolean().default(true),

    vatRate: z.number().min(0).default(0.08),
  })
  .default({ enabled: true, vatRate: 0.08 });

const PaymentTermsFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    defaultDays: z.number().int().min(0).max(365).default(30),
  })
  .default({ enabled: false, defaultDays: 30 });

export type PaymentTermsFeatures = z.infer<typeof PaymentTermsFeaturesSchema>;

const QuotationFeaturesSchema = z
  .object({
    priceByMinQuantity: z.boolean().default(false),
  })
  .default({ priceByMinQuantity: false });

export type QuotationFeatures = z.infer<typeof QuotationFeaturesSchema>;

const ModuleFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
  })
  .default({ enabled: false });

const MaterialInventoryFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
  })
  .default({ enabled: false });

const VendorFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    codePrefix: z.string().default('VND-'),
    codePadLength: z.number().int().min(0).max(12).default(4),
  })
  .default({
    enabled: false,
    codePrefix: 'VND-',
    codePadLength: 4,
  });

const VendorsV2FeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    simpleMode: z.boolean().default(true),
    codePrefix: z.string().default('VND-'),
    codePadLength: z.number().int().min(0).max(12).default(4),

    listColumns: z.array(z.string()).default([]),

    hiddenColumns: z.array(z.string()).default([]),
  })
  .default({
    enabled: false,
    simpleMode: true,
    codePrefix: 'VND-',
    codePadLength: 4,
    listColumns: [],
    hiddenColumns: [],
  });

const CustomersV2FeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    simpleMode: z.boolean().default(true),
    codePrefix: z.string().default('CST-'),
    codePadLength: z.number().int().min(0).max(12).default(4),

    listColumns: z.array(z.string()).default([]),
    hiddenColumns: z.array(z.string()).default([]),
  })
  .default({
    enabled: false,
    simpleMode: true,
    codePrefix: 'CST-',
    codePadLength: 4,
    listColumns: [],
    hiddenColumns: [],
  });

const ProductsV2FeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    simpleMode: z.boolean().default(true),
    codePrefix: z.string().default('PRD-'),
    codePadLength: z.number().int().min(0).max(12).default(4),
    priceManagement: z.boolean().default(false),
    productPhoto: z.boolean().default(false),

    inventory: z.boolean().default(false),

    incomingColumn: z.boolean().default(false),
    incomingReceipts: z.boolean().default(false),

    outgoingOrders: z.boolean().default(false),

    listColumns: z.array(z.string()).default([]),
    hiddenColumns: z.array(z.string()).default([]),
  })
  .default({
    enabled: false,
    simpleMode: true,
    codePrefix: 'PRD-',
    codePadLength: 4,
    priceManagement: false,
    productPhoto: false,
    inventory: false,
    incomingColumn: false,
    incomingReceipts: false,
    outgoingOrders: false,
    listColumns: [],
    hiddenColumns: [],
  });

const MaterialsV2FeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    simpleMode: z.boolean().default(true),
    codePrefix: z.string().default('MAT-'),
    codePadLength: z.number().int().min(0).max(12).default(4),
    unitCategory: z.string().default('material-unit'),

    inventory: z.boolean().default(false),

    listColumns: z.array(z.string()).default([]),
    hiddenColumns: z.array(z.string()).default([]),
  })
  .default({
    enabled: false,
    simpleMode: true,
    codePrefix: 'MAT-',
    codePadLength: 4,
    unitCategory: 'material-unit',
    inventory: false,
    listColumns: [],
    hiddenColumns: [],
  });

const GoodsReceiptsV2FeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    defaultRangeDays: z.number().int().min(1).max(92).default(14),

    codePrefix: z.string().default('GR-'),
    codePadLength: z.number().int().min(0).max(12).default(3),

    statusFlow: z.unknown().optional(),

    customFields: z.unknown().optional(),

    listColumns: z.array(z.string()).default([]),

    hiddenColumns: z.array(z.string()).default([]),

    defaultListStatuses: z.array(z.string()).default([]),
  })
  .default({
    enabled: false,
    defaultRangeDays: 14,
    codePrefix: 'GR-',
    codePadLength: 3,
    defaultListStatuses: [],
    listColumns: [],
    hiddenColumns: [],
  });

const SalesOrdersV2FeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    defaultRangeDays: z.number().int().min(1).max(92).default(14),
    codePrefix: z.string().default('SO-'),
    codePadLength: z.number().int().min(0).max(12).default(3),
    statusFlow: z.unknown().optional(),
    customFields: z.unknown().optional(),
    listColumns: z.array(z.string()).default([]),
    hiddenColumns: z.array(z.string()).default([]),
    defaultListStatuses: z.array(z.string()).default([]),

    paymentTracking: z.boolean().default(false),

    autoCompleteOnFullDelivery: z.boolean().default(false),
  })
  .default({
    enabled: false,
    defaultRangeDays: 14,
    codePrefix: 'SO-',
    codePadLength: 3,
    defaultListStatuses: [],
    listColumns: [],
    hiddenColumns: [],
    paymentTracking: false,
    autoCompleteOnFullDelivery: false,
  });

const DeliveryNotesV2FeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    defaultRangeDays: z.number().int().min(1).max(92).default(14),
    codePrefix: z.string().default('DN-'),
    codePadLength: z.number().int().min(0).max(12).default(3),
    statusFlow: z.unknown().optional(),
    customFields: z.unknown().optional(),
    listColumns: z.array(z.string()).default([]),
    hiddenColumns: z.array(z.string()).default([]),
    defaultListStatuses: z.array(z.string()).default([]),

    deliveryPhotoRequired: z.boolean().default(true),
  })
  .default({
    enabled: false,
    defaultRangeDays: 14,
    codePrefix: 'DN-',
    codePadLength: 3,
    defaultListStatuses: [],
    listColumns: [],
    hiddenColumns: [],
    deliveryPhotoRequired: true,
  });

const LookupFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    enabledCategories: z.array(z.string()).default([]),
  })
  .default({ enabled: false, enabledCategories: [] });

const ProductFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    codePrefix: z.string().default('PRD-'),
    codePadLength: z.number().int().min(0).max(12).default(4),
    priceManagement: z.boolean().default(false),
    bulkImport: z.boolean().default(false),

    technicalSpecs: z.boolean().default(true),
    barcode: z.boolean().default(true),
    images: z.boolean().default(true),

    hideFromInventoryList: z.boolean().default(false),
  })
  .default({
    enabled: false,
    codePrefix: 'PRD-',
    codePadLength: 4,
    priceManagement: false,
    bulkImport: false,
    technicalSpecs: true,
    barcode: true,
    images: true,
    hideFromInventoryList: false,
  });

export type ProductFeatures = z.infer<typeof ProductFeaturesSchema>;

const MaterialFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),

    multiUnit: z.boolean().default(false),

    unitCategory: z.enum(['unit', 'material-unit']).default('material-unit'),

    description: z.boolean().default(false),
    specification: z.boolean().default(false),
    memo: z.boolean().default(false),
    pricing: z.boolean().default(false),
    tags: z.boolean().default(false),
    attributes: z.boolean().default(false),
    images: z.boolean().default(false),

    minimumStock: z.boolean().default(false),

    bulkImport: z.boolean().default(false),
  })
  .default({
    enabled: false,
    multiUnit: false,
    unitCategory: 'material-unit',
    description: false,
    specification: false,
    memo: false,
    pricing: false,
    tags: false,
    attributes: false,
    images: false,
    minimumStock: false,
    bulkImport: false,
  });

const LocationFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    codePrefix: z.string().default('LOC-'),
    codePadLength: z.number().int().min(0).max(12).default(4),
  })
  .default({
    enabled: false,
    codePrefix: 'LOC-',
    codePadLength: 4,
  });

const CustomerFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    codePrefix: z.string().default('CST-'),
    codePadLength: z.number().int().min(0).max(12).default(4),

    shippingAddress: z.boolean().default(true),
    customerTypeOptions: z.array(OptionSchema).default([]),
  })
  .default({
    enabled: false,
    codePrefix: 'CST-',
    codePadLength: 4,
    shippingAddress: true,
    customerTypeOptions: [],
  });

const StatusCapabilityBindingSchema = z.object({
  id: z.string(),
  config: z.unknown().optional(),
});

const SalesOrderStageSchema = z.enum(['DRAFT', 'NEW', 'IN_PROGRESS', 'COMPLETED', 'EXCEPTIONAL']);
const DeliveryRequestStageSchema = z.enum(['NEW', 'IN_PROGRESS', 'COMPLETED', 'EXCEPTIONAL']);

const SalesOrderStatusOptionSchema = OptionSchema.extend({
  color: z.string(),
  actionLabel: TranslatableSchema.optional(),
  icon: z.string().optional(),
  stage: SalesOrderStageSchema,
  capabilities: z.array(StatusCapabilityBindingSchema).default([]),

  allowedDepartments: z.array(z.string()).default([]),
});

const DeliveryRequestStatusOptionSchema = OptionSchema.extend({
  color: z.string(),
  actionLabel: TranslatableSchema.optional(),
  icon: z.string().optional(),
  stage: DeliveryRequestStageSchema,
  capabilities: z.array(StatusCapabilityBindingSchema).default([]),
});

const TagOptionSchema = OptionSchema.extend({
  color: z.string(),
});

export type SalesOrderStatusOption = z.infer<typeof SalesOrderStatusOptionSchema>;
export type DeliveryRequestStatusOption = z.infer<typeof DeliveryRequestStatusOptionSchema>;
export type TagOption = z.infer<typeof TagOptionSchema>;
export type TransportOrderStatusOptionConfig = z.infer<typeof TransportOrderStatusOptionSchema>;

const SalesOrderFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    codePrefix: z.string().default('SO-'),
    codePadLength: z.number().int().min(0).max(12).default(4),
    statusOptions: z.array(SalesOrderStatusOptionSchema).default([]),

    statusTransitions: z.record(z.string(), z.array(z.string())).default({}),
    deliveryMethodOptions: z.array(OptionSchema).default([]),
    tagOptions: z.array(TagOptionSchema).default([]),

    deliveryPackageSizeOptions: z.array(z.string()).default([]),

    defaultListStatuses: z.array(z.string()).default([]),

    picDepartments: z.array(z.string()).default([]),

    allowWarehouseStaff: z.boolean().default(false),

    warehouseStaffDepartments: z.array(z.string()).default([]),

    allowSuggestedDeliveryDate: z.boolean().default(false),

    allowInternalDelivery: z.boolean().default(true),

    allowAdditionalDR: z.boolean().default(true),

    allowSkipInitialStage: z.boolean().default(false),

    shortagePolicy: z.enum(['block', 'allow']).default('allow'),

    completionEvidence: z.enum(['quantities', 'closedDeliveries']).default('quantities'),

    allowExtraDeliveryQuantity: z.boolean().default(false),
  })
  .default({
    enabled: false,
    codePrefix: 'SO-',
    codePadLength: 4,
    statusOptions: [],
    statusTransitions: {},
    deliveryMethodOptions: [],
    tagOptions: [],
    deliveryPackageSizeOptions: [],
    defaultListStatuses: [],
    picDepartments: [],
    allowSuggestedDeliveryDate: false,
    allowWarehouseStaff: false,
    warehouseStaffDepartments: [],
    allowInternalDelivery: true,
    allowAdditionalDR: true,
    allowSkipInitialStage: false,
    shortagePolicy: 'allow',
    completionEvidence: 'quantities',
    allowExtraDeliveryQuantity: false,
  });

const DeliveryRequestFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    codePrefix: z.string().default('DR-'),
    codePadLength: z.number().int().min(0).max(12).default(4),
    statusOptions: z.array(DeliveryRequestStatusOptionSchema).default([]),

    statusTransitions: z.record(z.string(), z.array(z.string())).default({}),

    defaultListStatuses: z.array(z.string()).default([]),

    driverDepartments: z.array(z.string()).default([]),

    allowWarehouseStaff: z.boolean().default(false),

    warehouseStaffDepartments: z.array(z.string()).default([]),

    returnShipment: z
      .object({
        enabled: z.boolean().default(false),
        autoRestockOnComplete: z.boolean().default(false),
      })
      .default({ enabled: false, autoRestockOnComplete: false }),
  })
  .default({
    enabled: false,
    codePrefix: 'DR-',
    codePadLength: 4,
    statusOptions: [],
    statusTransitions: {},
    defaultListStatuses: [],
    driverDepartments: [],
    allowWarehouseStaff: false,
    warehouseStaffDepartments: [],
    returnShipment: { enabled: false, autoRestockOnComplete: false },
  });

const GoodsReceiptFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    codePrefix: z.string().default('PNK-'),
    codePadLength: z.number().int().min(0).max(12).default(4),

    picDepartments: z.array(z.string()).default([]),

    allowNoInventoryProducts: z.boolean().default(false),

    defaultListStatuses: z.array(z.string()).default([]),

    printNote: z.boolean().default(false),
  })
  .default({
    enabled: false,
    codePrefix: 'PNK-',
    codePadLength: 4,
    picDepartments: [],
    allowNoInventoryProducts: false,
    defaultListStatuses: [],
    printNote: false,
  });

export type GoodsReceiptFeatures = z.infer<typeof GoodsReceiptFeaturesSchema>;

const LeadTimeSchema = z
  .object({
    minDays: z.number().int().min(0).max(365),
    maxDays: z.number().int().min(0).max(365),
  })
  .refine((l) => l.minDays <= l.maxDays);

export const DEFAULT_PURCHASE_ORDER_LEAD_TIMES = [
  { minDays: 1, maxDays: 2 },
  { minDays: 3, maxDays: 5 },
  { minDays: 5, maxDays: 7 },
  { minDays: 7, maxDays: 14 },
  { minDays: 15, maxDays: 25 },
  { minDays: 30, maxDays: 35 },
];

const PurchaseOrderFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    codePrefix: z.string().default('DDH-'),
    picDepartments: z.array(z.string()).default([]),

    picEmployeeIds: z.array(z.string()).default([]),

    leadTimes: z
      .array(LeadTimeSchema)
      .default(DEFAULT_PURCHASE_ORDER_LEAD_TIMES)
      .catch(DEFAULT_PURCHASE_ORDER_LEAD_TIMES),
  })
  .default({
    enabled: false,
    codePrefix: 'DDH-',
    picDepartments: [],
    picEmployeeIds: [],
    leadTimes: DEFAULT_PURCHASE_ORDER_LEAD_TIMES,
  });

export type PurchaseOrderFeatures = z.infer<typeof PurchaseOrderFeaturesSchema>;

const warehouseDocFeatures = (codePrefix: string) =>
  z
    .object({
      enabled: z.boolean().default(false),
      codePrefix: z.string().default(codePrefix),
      codePadLength: z.number().int().min(0).max(12).default(3),
      postInventory: z.boolean().default(false),
    })
    .default({ enabled: false, codePrefix, codePadLength: 3, postInventory: false });

const WarehouseReceiptFeaturesSchema = warehouseDocFeatures('WR-');
const WarehouseDeliveryNoteFeaturesSchema = warehouseDocFeatures('DN-');

const TransportOrderStatusOptionSchema = OptionSchema.extend({
  color: z.string().default('gray'),
  actionLabel: TranslatableSchema.optional(),
  icon: z.string().optional(),
  isInitial: z.boolean().optional(),
  terminal: z.boolean().optional(),
  locked: z.boolean().optional(),

  allowedDepartments: z.array(z.string()).default([]),
});

const TransportOrderFeaturesSchema = z
  .object({
    enabled: z.boolean().default(false),
    codePrefix: z.string().default('VC-'),
    codePadLength: z.number().int().min(0).max(12).default(3),

    routeCodePrefix: z.string().default('TUYEN-'),

    orderTruckTypes: z.array(z.string()).default([]),

    multiDropTruckTypes: z.array(z.string()).default([]),

    statusOptions: z.array(TransportOrderStatusOptionSchema).default([]),

    statusTransitions: z.record(z.string(), z.array(z.string())).default({}),

    driverDepartments: z.array(z.string()).default([]),

    defaultListStatuses: z.array(z.string()).default([]),

    customerReportTypes: z.record(z.string(), z.number().int().positive()).default({}),
  })
  .default({
    enabled: false,
    codePrefix: 'VC-',
    codePadLength: 3,
    routeCodePrefix: 'TUYEN-',
    orderTruckTypes: [],
    multiDropTruckTypes: [],
    statusOptions: [],
    statusTransitions: {},
    driverDepartments: [],
    defaultListStatuses: [],
    customerReportTypes: {},
  });

const DisplaySettingsSchema = z
  .object({
    dateFormat: z
      .enum(['DD/MM/YYYY', 'YYYY/MM/DD', 'YYYY-MM-DD', 'DD-MM-YYYY'])
      .default('DD/MM/YYYY'),
    dateTimeFormat: z
      .enum([
        'HH:mm DD/MM/YYYY',
        'DD/MM/YYYY HH:mm',
        'HH:mm YYYY/MM/DD',
        'YYYY/MM/DD HH:mm',
        'HH:mm DD-MM-YYYY',
        'DD-MM-YYYY HH:mm',
        'HH:mm YYYY-MM-DD',
        'YYYY-MM-DD HH:mm',
      ])
      .default('HH:mm DD/MM/YYYY'),
  })
  .default({
    dateFormat: 'DD/MM/YYYY',
    dateTimeFormat: 'HH:mm DD/MM/YYYY',
  });

const COMMON_FEATURE_DEFAULTS = {
  darkMode: false,
  languageSwitcher: true,
  enablePdfSharing: false,
  enableStats: false,
  notifyNewVersion: false,
  tableDensity: 'comfortable',
} as const;

const FeaturesSchema = z
  .object({
    common: z
      .object({
        darkMode: z.boolean().default(false),
        languageSwitcher: z.boolean().default(true),

        enablePdfSharing: z.boolean().default(false),

        enableStats: z.boolean().default(false),

        notifyNewVersion: z.boolean().default(false),

        tableDensity: z.enum(['comfortable', 'compact']).default('comfortable'),
      })
      /**
       * **Its own default, like every sibling block has.** The object-level
       * `.default()` at the bottom of this schema only fires when `features` is
       * absent entirely — a config that names ONE module and leaves the rest to
       * the schema went through the field defaults instead, and this was the
       * only field without one. A partial `features` therefore failed to parse,
       * and `loadConfig` drops an invalid config on the floor: the client boots
       * on bundled defaults with every per-client flag silently wrong. Pinned
       * by `seedConfig.test.ts`.
       */
      .default(COMMON_FEATURE_DEFAULTS),
    employees: EmployeesFeaturesSchema,
    permissionManagement: PermissionManagementFeaturesSchema,
    activityLog: ActivityLogFeaturesSchema,
    pricing: PricingFeaturesSchema,
    paymentTerms: PaymentTermsFeaturesSchema,
    products: ProductFeaturesSchema,
    materials: MaterialFeaturesSchema,
    customers: CustomerFeaturesSchema,
    vendors: VendorFeaturesSchema,
    vendorsV2: VendorsV2FeaturesSchema,
    customersV2: CustomersV2FeaturesSchema,
    productsV2: ProductsV2FeaturesSchema,
    materialsV2: MaterialsV2FeaturesSchema,
    goodsReceiptsV2: GoodsReceiptsV2FeaturesSchema,
    salesOrdersV2: SalesOrdersV2FeaturesSchema,
    deliveryNotesV2: DeliveryNotesV2FeaturesSchema,
    salesOrders: SalesOrderFeaturesSchema,
    quotations: QuotationFeaturesSchema,
    deliveryRequests: DeliveryRequestFeaturesSchema,
    goodsReceipts: GoodsReceiptFeaturesSchema,
    purchaseOrders: PurchaseOrderFeaturesSchema,
    warehouseReceipts: WarehouseReceiptFeaturesSchema,
    warehouseDeliveryNotes: WarehouseDeliveryNoteFeaturesSchema,
    transportOrders: TransportOrderFeaturesSchema,
    locations: LocationFeaturesSchema,
    productInventory: ModuleFeaturesSchema,
    materialInventory: MaterialInventoryFeaturesSchema,
    lookupV2: LookupFeaturesSchema,

    trucks: ModuleFeaturesSchema,

    oilTanks: ModuleFeaturesSchema,

    nktuOdometerLog: ModuleFeaturesSchema,

    nktuCashBook: ModuleFeaturesSchema,
  })
  .default({
    common: COMMON_FEATURE_DEFAULTS,
    employees: EmployeesFeaturesSchema.parse({}),
    permissionManagement: PermissionManagementFeaturesSchema.parse({}),
    activityLog: ActivityLogFeaturesSchema.parse({}),
    pricing: PricingFeaturesSchema.parse({}),
    paymentTerms: PaymentTermsFeaturesSchema.parse({}),
    products: ProductFeaturesSchema.parse({}),
    materials: MaterialFeaturesSchema.parse({}),
    locations: LocationFeaturesSchema.parse({}),
    productInventory: ModuleFeaturesSchema.parse({}),
    materialInventory: MaterialInventoryFeaturesSchema.parse({}),
    lookupV2: LookupFeaturesSchema.parse({}),
    trucks: ModuleFeaturesSchema.parse({}),
    oilTanks: ModuleFeaturesSchema.parse({}),
    customers: CustomerFeaturesSchema.parse({}),
    vendors: VendorFeaturesSchema.parse({}),
    vendorsV2: VendorsV2FeaturesSchema.parse({}),
    customersV2: CustomersV2FeaturesSchema.parse({}),
    productsV2: ProductsV2FeaturesSchema.parse({}),
    materialsV2: MaterialsV2FeaturesSchema.parse({}),
    goodsReceiptsV2: GoodsReceiptsV2FeaturesSchema.parse({}),
    salesOrdersV2: SalesOrdersV2FeaturesSchema.parse({}),
    deliveryNotesV2: DeliveryNotesV2FeaturesSchema.parse({}),
    salesOrders: SalesOrderFeaturesSchema.parse({}),
    quotations: QuotationFeaturesSchema.parse({}),
    deliveryRequests: DeliveryRequestFeaturesSchema.parse({}),
    goodsReceipts: GoodsReceiptFeaturesSchema.parse({}),
    purchaseOrders: PurchaseOrderFeaturesSchema.parse({}),
    warehouseReceipts: WarehouseReceiptFeaturesSchema.parse({}),
    warehouseDeliveryNotes: WarehouseDeliveryNoteFeaturesSchema.parse({}),
    transportOrders: TransportOrderFeaturesSchema.parse({}),
    nktuOdometerLog: ModuleFeaturesSchema.parse({}),
    nktuCashBook: ModuleFeaturesSchema.parse({}),
  });

const NavbarSchema = z
  .object({
    width: z.number().default(250),
    displayIconWhenCollapsed: z.boolean().default(false),
    variant: z.enum(['dark', 'light']).default('dark'),
  })
  .optional()
  .default({
    width: 250,
    displayIconWhenCollapsed: false,
    variant: 'dark',
  });

const HeaderSchema = z
  .object({
    variant: z.enum(['dark', 'light']).default('dark'),
  })
  .optional()
  .default({
    variant: 'dark',
  });

const LayoutSchema = z
  .object({
    navbar: NavbarSchema,
    header: HeaderSchema,
  })
  .optional()
  .default({
    navbar: NavbarSchema.parse({}),
    header: HeaderSchema.parse({}),
  });

const TranslationsSchema = z.record(z.string(), z.record(z.string(), z.unknown())).optional();

export type { CompanyInfoConfig } from './companyInfoSchema';

export const CMngtAppConfigSchema = CredoAppConfigSchema.extend({
  schemaVersion: z.number().int().optional(),

  companyInfo: CompanyInfoSchema,
  features: FeaturesSchema,
  layout: LayoutSchema,
  displaySettings: DisplaySettingsSchema,
  translations: TranslationsSchema,

  permissions: PartialPermissionsSchema,

  navigation: CMngtNavigationConfigSchema,
  navigationV2: CMngtNavigationV2Schema.optional(),
});

export const defaultAppConfig = CMngtAppConfigSchema.parse({
  version: '1.0.0',
  schemaVersion: 2,
  app: {
    name: getEnvVar('VITE_APP_NAME'),
    description: getEnvVar('VITE_APP_DESCRIPTION'),
    logoUrl: getEnvVar('VITE_APP_LOGO_URL'),
  },
  auth: {
    loginViaQRCode: true,
    keepIPadSignedIn: false,
  },

  themeConfig: { mainColor: 'terracotta' },

  languages: [
    { code: 'vi', label: 'Tiếng Việt', flag: '🇻🇳' },
    { code: 'en', label: 'English', flag: '🇺🇸' },
  ],

  defaultLanguage: 'vi',

  navigation: defaultNavigation,
}) satisfies Omit<AppConfig, 'env' | 'companyInfo' | 'navigation' | 'translations'>;

export type CMngtAppConfig = z.infer<typeof CMngtAppConfigSchema> & CredoAppConfig;
