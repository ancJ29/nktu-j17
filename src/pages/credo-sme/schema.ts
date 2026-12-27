import z from 'zod';
import type { CredoSmeAppConfig } from '@credo/connectors/types';

const OptionSchema = z.looseObject({
  value: z.string(),
  label: z.record(z.string(), z.string()),
});

const ModuleOverlaySchema = z
  .looseObject({
    canView: z.boolean().optional(),
    canCreate: z.boolean().optional(),
    canEdit: z.boolean().optional(),
    canDelete: z.boolean().optional(),
    actions: z.looseObject({}).optional(),
  })
  .optional();

const OptionWithPermissionsSchema = OptionSchema.extend({
  permissions: z.looseObject({}).optional(),
});

export const CredoAppConfigSchema = z.looseObject({
  date: z.coerce.date().optional().describe('The date and time the config was updated'),
  version: z.string().describe('The version of the config'),

  schemaVersion: z.number().optional().describe('The schema version of the config'),
  features: z
    .looseObject({
      employees: z
        .looseObject({
          enabled: z.boolean().optional(),
          selfManage: z.boolean().optional(),
          department: z.boolean().optional(),
          allowLogin: z.boolean().optional(),
          bulkImport: z.boolean().optional(),
          startDate: z.boolean().optional(),
          address: z.boolean().optional(),
          dateOfBirth: z.boolean().optional(),
          driverProfile: z.boolean().optional(),
          codePrefix: z.string().optional(),
          codePadLength: z.number().int().min(0).max(12).optional(),

          departmentOptions: z.array(OptionWithPermissionsSchema).optional(),
        })
        .optional(),

      activityLog: z.looseObject({ enabled: z.boolean().optional() }).optional(),
      lookupV2: z
        .looseObject({
          enabled: z.boolean().optional().describe('Show the Meta-data manager'),
          enabledCategories: z
            .array(z.string())
            .optional()
            .describe('The category subset — see `lookupFields.ts`'),
        })
        .optional(),
      permissionManagement: z
        .looseObject({
          useServerPermissions: z
            .boolean()
            .optional()
            .describe("Gate on credo-sme's permission build instead of the browser's"),
        })
        .optional(),
    })
    .optional(),

  permissions: z
    .looseObject({
      employee: ModuleOverlaySchema,
      vendor: ModuleOverlaySchema,
      lookupV2: ModuleOverlaySchema,
    })
    .optional(),
  app: z.looseObject({
    name: z.string().describe('The name of the app'),

    nameHtml: z.string().optional().describe('The name of the app, as inline HTML'),
    description: z.string().optional().describe('The description of the app'),
    logoUrl: z.string().optional().describe('The URL of the logo'),
    logoDarkBgUrl: z.string().optional().describe('The URL of the logo for dark background'),
    faviconUrl: z.string().optional().describe('The URL of the favicon'),
    pwaIcon192Url: z.string().optional().describe('The URL of the PWA icon 192x192'),
    pwaIcon512Url: z.string().optional().describe('The URL of the PWA icon 512x512'),
    pwaIconMaskableUrl: z.string().optional().describe('The URL of the PWA icon maskable 512x512'),
  }),

  themeConfig: z
    .looseObject({
      mainColor: z.string().optional(),
      customPalette: z.array(z.string()).optional(),
    })
    .optional(),

  layout: z
    .looseObject({
      navbar: z
        .looseObject({
          width: z.number().optional(),
          displayIconWhenCollapsed: z.boolean().optional(),
          variant: z.string().optional(),
        })
        .optional(),
      header: z.looseObject({ variant: z.string().optional() }).optional(),
    })
    .optional(),
  // will add more fields here later
});

export type CredoAppConfig = z.infer<typeof CredoAppConfigSchema>;

const _parsedIsSendable: CredoSmeAppConfig = {} as CredoAppConfig;

const _wireIsParsable: z.input<typeof CredoAppConfigSchema> = {} as CredoSmeAppConfig;
void _parsedIsSendable;
void _wireIsParsable;
