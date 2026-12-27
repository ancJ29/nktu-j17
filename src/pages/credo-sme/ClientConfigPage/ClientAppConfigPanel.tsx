import {
  ActionIcon,
  Alert,
  Button,
  Code,
  CopyButton,
  Group,
  Loader,
  Stack,
  Tooltip,
} from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconArrowLeft,
  IconBraces,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconCopy,
  IconDeviceFloppy,
  IconLock,
  IconLayoutSidebar,
  IconPalette,
  IconPhoto,
  IconRefresh,
  IconSettings,
  IconShieldLock,
  IconUsers,
  IconCategory2,
  IconBuilding,
  IconHistory,
  IconSignature,
} from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { credoSmeConnector } from '@credo/connectors/connector';
import type { CredoSmeClientConfig } from '@credo/connectors/types';
import { CredoAppConfigSchema, type CredoAppConfig } from '../schema';
import { BrandingSection } from './BrandingSection';
import { CarriedThroughSection } from './CarriedThroughSection';
import { CollapsibleSection } from './CollapsibleSection';
import { applyEmployees, readEmployees, type EmployeeForm } from './employeeFields';
import { EmployeeSection } from './EmployeeSection';
import { applyActivityLog, readActivityLog } from './activityLogFields';
import { ActivityLogSection } from './ActivityLogSection';
import {
  applyOptions,
  readDepartmentOptions,
  readLanguageCodes,
  type DepartmentOption,
} from './optionFields';
import { DepartmentsSection } from './DepartmentsSection';
import {
  applyPermissions,
  clampDepartmentOverlays,
  readPermissions,
  type PermissionForm,
} from './permissionFields';
import {
  applyPermissionMode,
  readPermissionMode,
  type PermissionModeForm,
} from './permissionModeFields';
import { PermissionsSection } from './PermissionsSection';
import { ConfigJsonSection } from './ConfigJsonSection';
import { applyLogos, emptyLogos, readLogos, type LogoField } from './logoFields';
import {
  applyAppIdentity,
  appIdentityIssues,
  readAppIdentity,
  type AppIdentityForm,
} from './appIdentityFields';
import { AppIdentitySection } from './AppIdentitySection';
import { applyTheme, readTheme, resolvePalette, type ThemeForm } from './themeFields';
import { applyLayout, readLayout, type LayoutForm } from './layoutFields';
import { LayoutSection } from './LayoutSection';
import { ThemeSection } from './ThemeSection';
import { PanelHeader } from './PanelHeader';
import { applyLookupV2, readLookupV2, type LookupsV2Form } from './lookupFields';
import { LookupsSection } from './LookupsSection';

const SECTION_KEYS = [
  'identity',
  'branding',
  'theme',
  'layout',
  'employees',
  'departments',
  'lookups',
  'activityLog',
  'permissions',
  'carried',
  'json',
] as const;
type SectionKey = (typeof SECTION_KEYS)[number];

export function ClientAppConfigPanel({
  client,
  onBack,
}: {
  client: CredoSmeClientConfig;
  onBack: () => void;
}) {
  const code = client.clientServiceCode;

  const [stored, setStored] = useState<CredoAppConfig | null>(null);

  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [logos, setLogos] = useState<Record<LogoField, string>>(() => emptyLogos());
  const [identity, setIdentity] = useState<AppIdentityForm>(() => readAppIdentity(null));
  const [theme, setTheme] = useState<ThemeForm>(() => readTheme(null));
  const [layout, setLayout] = useState<LayoutForm>(() => readLayout(null));
  const [lookupV2, setLookupV2] = useState<LookupsV2Form>(() => readLookupV2(null));
  const [employees, setEmployees] = useState<EmployeeForm>(() => readEmployees(null));
  const [permissions, setPermissions] = useState<PermissionForm>(() => readPermissions(null));
  const [permissionMode, setPermissionMode] = useState<PermissionModeForm>(() =>
    readPermissionMode(null),
  );
  const [departmentOptions, setDepartmentOptions] = useState<DepartmentOption[]>([]);

  const [langCodes, setLangCodes] = useState<string[]>(() => readLanguageCodes(null));
  const [activityLog, setActivityLog] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await credoSmeConnector.getAppConfigAdmin({ clientServiceCode: code });
      if (!res.success) {
        throw new Error((res as { message?: string }).message ?? 'getAppConfigAdmin failed');
      }

      const parsed = res.config === null ? null : CredoAppConfigSchema.safeParse(res.config);
      if (parsed && !parsed.success) {
        throw new Error(
          `Stored config does not match this editor's schema — ${parsed.error.issues
            .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
            .join('; ')}`,
        );
      }

      const config = parsed?.data ?? null;
      setStored(config);
      setLogos(readLogos(config));
      setIdentity(readAppIdentity(config));
      setTheme(readTheme(config));
      setLayout(readLayout(config));
      setLookupV2(readLookupV2(config));
      setEmployees(readEmployees(config));
      setPermissions(readPermissions(config));
      setPermissionMode(readPermissionMode(config));
      setDepartmentOptions(readDepartmentOptions(config));
      setLangCodes(readLanguageCodes(config));
      setActivityLog(readActivityLog(config));
      setLoaded(true);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void load();
  }, [load]);

  const pending = useMemo<CredoAppConfig | null>(
    () =>
      loaded
        ? {
            ...(stored ?? {}),
            version: stored?.version ?? '',

            app: applyAppIdentity(applyLogos(stored?.app, logos, client.clientName), identity),
            themeConfig: applyTheme(stored?.themeConfig, theme),
            layout: applyLayout(stored?.layout, layout),

            features: applyPermissionMode(
              applyActivityLog(
                applyOptions(
                  applyEmployees(applyLookupV2(stored?.features, lookupV2), employees),
                  departmentOptions,
                ),
                activityLog,
              ),
              permissionMode,
            ),
            permissions: applyPermissions(stored?.permissions, permissions),
          }
        : null,
    [
      loaded,
      stored,
      logos,
      identity,
      theme,
      layout,
      lookupV2,
      employees,
      permissions,
      permissionMode,
      departmentOptions,
      activityLog,
      client.clientName,
    ],
  );

  const [openSections, setOpenSections] = useState<Set<SectionKey>>(() => new Set());

  const showDepartments = employees.flags.department || departmentOptions.length > 0;

  const visibleKeys = useMemo(
    () => SECTION_KEYS.filter((key) => key !== 'departments' || showDepartments),
    [showDepartments],
  );
  const allOpen = visibleKeys.every((key) => openSections.has(key));

  const toggleSection = useCallback((key: SectionKey) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setOpenSections((prev) =>
      visibleKeys.every((key) => prev.has(key)) ? new Set() : new Set(visibleKeys),
    );
  }, [visibleKeys]);

  const handleApplyJson = useCallback((next: CredoAppConfig) => {
    setStored(next);
    setLogos(readLogos(next));
    setIdentity(readAppIdentity(next));
    setTheme(readTheme(next));
    setLayout(readLayout(next));
    setLookupV2(readLookupV2(next));
    setEmployees(readEmployees(next));
    setPermissions(readPermissions(next));
    setPermissionMode(readPermissionMode(next));
    setDepartmentOptions(readDepartmentOptions(next));
    setLangCodes(readLanguageCodes(next));
    setActivityLog(readActivityLog(next));
    notifications.show({
      color: 'blue',
      title: 'Applied to the editor',
      message: 'Nothing is saved yet — review the fields, then Save config.',
    });
  }, []);

  const handleSave = useCallback(async () => {
    if (!pending) return;

    const identityErrors = appIdentityIssues(identity);
    if (identityErrors.length > 0) {
      notifications.show({
        color: 'red',
        title: 'App identity is incomplete',
        message: identityErrors.join('; '),
      });
      return;
    }

    const clamped = clampDepartmentOverlays(pending.features?.employees?.departmentOptions ?? []);
    const safe: CredoAppConfig =
      clamped.dropped.length > 0
        ? {
            ...pending,
            features: {
              ...pending.features,
              employees: {
                ...pending.features?.employees,
                departmentOptions: clamped.options,
              },
            },
          }
        : pending;

    if (clamped.dropped.length > 0) {
      notifications.show({
        color: 'yellow',
        title: 'Department grants removed',
        message: `A department can restrict, never widen — dropped ${clamped.dropped
          .map((d) => `${d.department}.${d.path}`)
          .join(', ')}.`,
        autoClose: false,
      });
    }

    const config: CredoAppConfig = { ...safe, version: `1.0.${Date.now().toString(36)}` };

    setSaving(true);
    try {
      const res = await credoSmeConnector.setAppConfig({
        clientServiceCode: code,
        config,
      });
      if (!res.success) {
        throw new Error((res as { message?: string }).message ?? 'setAppConfig failed');
      }
      setStored(config);
      notifications.show({
        color: 'green',
        title: 'Config saved',
        message: `${code} now serves version ${config.version}.`,
      });
    } catch (err) {
      notifications.show({
        color: 'red',
        title: 'Save failed',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSaving(false);
    }
  }, [pending, code, identity]);

  useHotkeys([['mod+S', () => void handleSave()]]);

  return (
    <Stack gap="lg">
      <PanelHeader
        icon={<IconSettings size={22} style={{ opacity: 0.6 }} />}
        title={client.clientName}
        subtitle={
          <>
            App config for <Code>{code}</Code>, read and written through credo-sme.
          </>
        }
        actions={
          <Group gap="xs" wrap="nowrap">
            <Tooltip label="Reload from server" withArrow>
              <ActionIcon variant="subtle" onClick={() => void load()} loading={loading}>
                <IconRefresh size={16} />
              </ActionIcon>
            </Tooltip>
            <Button
              size="compact-sm"
              variant="default"
              leftSection={<IconArrowLeft size={14} />}
              onClick={onBack}
            >
              Back to clients
            </Button>
            <Button
              size="compact-sm"
              variant="default"
              leftSection={allOpen ? <IconChevronRight size={12} /> : <IconChevronDown size={12} />}
              onClick={toggleAll}
            >
              {allOpen ? 'Collapse all' : 'Expand all'}
            </Button>
            {/* Primary, so not inside the JSON section — that starts collapsed. */}
            <CopyButton value={pending ? JSON.stringify(pending, null, 2) : ''}>
              {({ copied, copy }) => (
                <Button
                  size="compact-sm"
                  variant="default"
                  color={copied ? 'green' : undefined}
                  leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                  onClick={copy}
                  disabled={!pending}
                >
                  {copied ? 'Copied' : 'Copy JSON'}
                </Button>
              )}
            </CopyButton>
            <Button
              size="compact-sm"
              variant="default"
              onClick={() => void handleSave()}
              loading={saving}
              disabled={!pending}
              leftSection={<IconDeviceFloppy size={16} />}
            >
              Save config
            </Button>
          </Group>
        }
      />

      {loading && !loaded && (
        <Group justify="center" py="lg">
          <Loader size="sm" />
        </Group>
      )}

      {loadError && (
        <Alert color="red" variant="light" title="Could not read the config">
          {loadError}
          {!loaded && ' — saving is disabled until a read succeeds.'}
        </Alert>
      )}

      {loaded && !stored && (
        <Alert color="yellow" variant="light">
          This client has no stored config. Saving will create one from the fields below — every
          other section falls back to the app&apos;s own schema defaults.
        </Alert>
      )}

      {loaded && (
        <>
          <CollapsibleSection
            icon={<IconBraces size={18} />}
            title="JSON"
            description="The whole blob as this editor would save it — read it, or replace it with one you paste."
            opened={openSections.has('json')}
            onToggle={() => toggleSection('json')}
          >
            <ConfigJsonSection config={pending} stored={stored} onApply={handleApplyJson} />
          </CollapsibleSection>

          <CollapsibleSection
            icon={<IconSignature size={18} />}
            title="App identity"
            description="The client's name as the browser tab, the home-screen app and the header show it."
            opened={openSections.has('identity')}
            onToggle={() => toggleSection('identity')}
          >
            <AppIdentitySection
              value={identity}
              palette={resolvePalette(theme)}
              onChange={setIdentity}
            />
          </CollapsibleSection>

          <CollapsibleSection
            icon={<IconPhoto size={18} />}
            title="Branding assets"
            description="Logo, favicon and PWA icons. An empty field falls back to the built-in asset."
            opened={openSections.has('branding')}
            onToggle={() => toggleSection('branding')}
          >
            <BrandingSection logos={logos} onChange={setLogos} />
          </CollapsibleSection>

          <CollapsibleSection
            icon={<IconPalette size={18} />}
            title="Theme"
            description="The brand palette this client's app resolves every shade against."
            opened={openSections.has('theme')}
            onToggle={() => toggleSection('theme')}
          >
            <ThemeSection value={theme} onChange={setTheme} />
          </CollapsibleSection>

          <CollapsibleSection
            icon={<IconLayoutSidebar size={18} />}
            title="Layout"
            description="Navbar width and the two chrome styles. Anything left at the app's own answer is not stored."
            opened={openSections.has('layout')}
            onToggle={() => toggleSection('layout')}
          >
            <LayoutSection value={layout} onChange={setLayout} />
          </CollapsibleSection>

          <CollapsibleSection
            icon={<IconLock size={18} />}
            title="Permissions"
            description="The CLIENT layer for the modules listed here. The same grid sets each department's restrictions, further down."
            opened={openSections.has('permissions')}
            onToggle={() => toggleSection('permissions')}
          >
            <PermissionsSection
              value={permissions}
              onChange={setPermissions}
              mode={permissionMode}
              onModeChange={setPermissionMode}
            />
          </CollapsibleSection>

          <CollapsibleSection
            icon={<IconUsers size={18} />}
            title="Employees"
            description="Module flags and the auto-code format. Departments stay on the c-mngt page."
            opened={openSections.has('employees')}
            onToggle={() => toggleSection('employees')}
          >
            <EmployeeSection value={employees} onChange={setEmployees} />
          </CollapsibleSection>

          {showDepartments && (
            <CollapsibleSection
              icon={<IconBuilding size={18} />}
              title="Departments"
              description="Values, labels, and the restriction each department applies over the client layer."
              opened={openSections.has('departments')}
              onToggle={() => toggleSection('departments')}
            >
              <DepartmentsSection
                options={departmentOptions}
                langCodes={langCodes}
                orphaned={!employees.flags.department}
                clientPermissions={permissions}
                onChange={setDepartmentOptions}
              />
            </CollapsibleSection>
          )}

          <CollapsibleSection
            icon={<IconCategory2 size={18} />}
            title="Lookups (v2)"
            description="Whether this client gets the Meta-data manager, and over what."
            opened={openSections.has('lookups')}
            onToggle={() => toggleSection('lookups')}
          >
            <LookupsSection value={lookupV2} onChange={setLookupV2} />
          </CollapsibleSection>

          <CollapsibleSection
            icon={<IconHistory size={18} />}
            title="Activity log"
            description="Whether the app records who changed what, per record."
            opened={openSections.has('activityLog')}
            onToggle={() => toggleSection('activityLog')}
          >
            <ActivityLogSection enabled={activityLog} onChange={setActivityLog} />
          </CollapsibleSection>

          <CollapsibleSection
            icon={<IconShieldLock size={18} />}
            title="Not modelled here — carried through unchanged"
            description="The sections this editor does not render, sent back exactly as they were read."
            opened={openSections.has('carried')}
            onToggle={() => toggleSection('carried')}
          >
            <CarriedThroughSection config={pending} />
          </CollapsibleSection>
        </>
      )}
    </Stack>
  );
}
