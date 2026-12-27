import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Card,
  Code,
  Container,
  Group,
  Loader,
  PasswordInput,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { AppBrandName } from '@credo/base-ui/components';
import { notifications } from '@mantine/notifications';
import {
  IconAdjustments,
  IconClipboardList,
  IconKey,
  IconLogout,
  IconRefresh,
  IconShieldLock,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ConfirmModal } from '@/components/ConfirmModal';
import { SectionCard } from '@/components/SectionCard';
import { appBrand, appConfig, themeConfig } from '@/config';
import { CMngtAppConfigSchema } from '@/config/schema';
import { ConfigEditor } from '@/pages/config/AppConfigPage';
import { cMngtConnector } from '@credo/connectors/connector';
import { isInternal } from '@/config/env';

type ClientConfig = Awaited<ReturnType<typeof cMngtConnector.listClients>>['clients'][number];

const STORAGE_KEYS = {
  cMngtAdminAccessKey: '__c_mngt_admin_key__',
  ssoAdminAccessKey: '__gen_client_sso_admin_key__',
} as const;

type SecretField = keyof typeof STORAGE_KEYS;

const SECRET_FIELDS: SecretField[] = ['cMngtAdminAccessKey', 'ssoAdminAccessKey'];

const GATE_FIELD: SecretField = 'cMngtAdminAccessKey';

const SECRET_LABELS: Record<SecretField, string> = {
  cMngtAdminAccessKey: 'C_MNGT_ADMIN_ACCESS_KEY',
  ssoAdminAccessKey: 'CREDO_SSO_ADMIN_ACCESS_KEY',
};

function readSecret(field: SecretField): string {
  try {
    if (isInternal) {
      const value = localStorage.getItem(STORAGE_KEYS[field]) ?? '';
      if (value) return value;
    }
    return sessionStorage.getItem(STORAGE_KEYS[field]) ?? '';
  } catch {
    return '';
  }
}

function clearSecrets() {
  for (const field of SECRET_FIELDS) {
    const key = STORAGE_KEYS[field];
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  }
}

function writeSecret(field: SecretField, value: string) {
  const key = STORAGE_KEYS[field];
  const trimmed = value.trim();
  if (trimmed) {
    sessionStorage.setItem(key, trimmed);
    if (isInternal) localStorage.setItem(key, trimmed);
  } else {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  }
}

function hasGateSecret(): boolean {
  return readSecret(GATE_FIELD).trim().length > 0;
}

export function SystemAdminPage() {
  const [authed, setAuthed] = useState<boolean>(hasGateSecret);

  useEffect(() => {
    if (authed) {
      cMngtConnector.setAccessKey(readSecret(GATE_FIELD));
    }
  }, [authed]);

  const handleAuthed = useCallback((cMngtAdminAccessKey: string) => {
    writeSecret(GATE_FIELD, cMngtAdminAccessKey);
    cMngtConnector.setAccessKey(cMngtAdminAccessKey.trim());
    setAuthed(true);
  }, []);

  const handleSignOut = useCallback(() => {
    clearSecrets();
    cMngtConnector.setAccessKey('');
    setAuthed(false);
    notifications.show({ color: 'gray', message: 'Signed out — keys cleared.' });
  }, []);

  return (
    <BrandedShell authed={authed} onSignOut={handleSignOut}>
      {authed ? <AdminTabs /> : <AuthGate onAuthed={handleAuthed} />}
    </BrandedShell>
  );
}

type TabValue = 'clients' | 'app-config' | 'validate';

const TAB_VALUES: readonly TabValue[] = ['clients', 'app-config', 'validate'];

function isTabValue(v: string | null): v is TabValue {
  return v !== null && (TAB_VALUES as readonly string[]).includes(v);
}

function AdminTabs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<TabValue>(() => {
    const fromUrl = searchParams.get('tab');
    return isTabValue(fromUrl) ? fromUrl : 'clients';
  });

  const [selectedClient, setSelectedClient] = useState<string | null>(
    () => searchParams.get('client-code') || null,
  );

  useEffect(() => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (tab === 'clients') next.delete('tab');
        else next.set('tab', tab);
        if (selectedClient) next.set('client-code', selectedClient);
        else next.delete('client-code');
        return next;
      },
      { replace: true },
    );
  }, [tab, selectedClient, setSearchParams]);

  const [refreshSignal, setRefreshSignal] = useState(0);
  const bumpRefresh = useCallback(() => setRefreshSignal((n) => n + 1), []);

  const handleConfigureClient = useCallback((clientServiceCode: string) => {
    setSelectedClient(clientServiceCode);
    setTab('app-config');
  }, []);

  return (
    <Tabs value={tab} onChange={(v) => v && setTab(v as TabValue)} keepMounted={false} mt="md">
      <Tabs.List>
        <Tabs.Tab value="clients" leftSection={<IconUsers size={14} />}>
          Clients
        </Tabs.Tab>
        <Tabs.Tab value="app-config" leftSection={<IconAdjustments size={14} />}>
          Configure
        </Tabs.Tab>
        <Tabs.Tab value="validate" leftSection={<IconClipboardList size={14} />}>
          Validate
        </Tabs.Tab>
      </Tabs.List>

      <Tabs.Panel value="clients" pt="lg">
        <ClientsPanel
          refreshSignal={refreshSignal}
          onMutate={bumpRefresh}
          onConfigureClient={handleConfigureClient}
        />
      </Tabs.Panel>

      <Tabs.Panel value="app-config" pt="lg">
        <ConfigPanel
          refreshSignal={refreshSignal}
          selectedClient={selectedClient}
          onSelectClient={setSelectedClient}
        />
      </Tabs.Panel>

      <Tabs.Panel value="validate" pt="lg">
        <ValidatePanel refreshSignal={refreshSignal} />
      </Tabs.Panel>
    </Tabs>
  );
}

function BrandedShell({
  authed,
  onSignOut,
  children,
}: {
  authed: boolean;
  onSignOut: () => void;
  children: React.ReactNode;
}) {
  const mainColor = themeConfig.mainColor;
  const headerBg = `var(--mantine-color-${mainColor}-9)`;
  const logoUrl = appConfig.app.logoDarkBgUrl || appConfig.app.logoUrl || '/logo-white.svg';

  return (
    <Box mih="100vh" bg="var(--mantine-color-gray-0)">
      <Box bg={headerBg} c="white" h={56}>
        {/* `xl`, not the app's usual `md`: this page is dense operator tooling —
            config toggle rows, client tables, seed-data grids — not reading
            copy, so the wider measure earns its keep. Header and body must
            carry the SAME size or the brand bar stops aligning with content. */}
        <Container size="xl" h="100%">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Group gap="sm" wrap="nowrap">
              <Box
                component="img"
                src={logoUrl}
                alt=""
                h={28}
                w={28}
                style={{ objectFit: 'contain' }}
              />
              <AppBrandName {...appBrand} fw={700} size="lg" />
              <Badge size="sm" color="orange" variant="filled" tt="uppercase">
                System Admin
              </Badge>
            </Group>
            {authed ? (
              <Button
                size="compact-sm"
                variant="white"
                color={mainColor}
                leftSection={<IconLogout size={14} />}
                onClick={onSignOut}
              >
                Sign out
              </Button>
            ) : (
              <Anchor href="/" c="white" size="sm" underline="hover">
                Exit
              </Anchor>
            )}
          </Group>
        </Container>
      </Box>

      <Container size="xl" py="xl">
        {children}
      </Container>
    </Box>
  );
}

function AuthGate({ onAuthed }: { onAuthed: (cMngtAdminAccessKey: string) => void }) {
  const [value, setValue] = useState<string>(() => readSecret(GATE_FIELD));
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = !validating && value.trim().length > 0;

  const handleChange = (next: string) => {
    setValue(next);
    if (error) setError(null);
  };

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    setValidating(true);
    setError(null);

    const trimmed = value.trim();

    cMngtConnector.setAccessKey(trimmed);
    try {
      const res = await cMngtConnector.listClients();
      if (!res.success) {
        const message = (res as { message?: string }).message ?? 'Invalid admin key';
        throw new Error(message);
      }
      onAuthed(trimmed);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Validation failed. Check the key and try again.';
      setError(message);
      cMngtConnector.setAccessKey('');
    } finally {
      setValidating(false);
    }
  }, [canSubmit, value, onAuthed]);

  return (
    <Stack gap="lg" align="center" mt="xl">
      <Group gap="xs" wrap="nowrap">
        <IconShieldLock size={22} style={{ opacity: 0.6 }} />
        <div>
          <Title order={3} lh={1.2}>
            Admin authentication
          </Title>
          <Text size="sm" c="dimmed">
            Enter the C-Mngt admin access key to continue. Kept in sessionStorage and wiped on tab
            close. The SSO admin key is asked for when you delete a client.
          </Text>
        </div>
      </Group>

      <Card withBorder padding="lg" w="100%" maw={520}>
        <Stack gap="sm">
          <PasswordInput
            label={SECRET_LABELS[GATE_FIELD]}
            value={value}
            onChange={(e) => handleChange(e.currentTarget.value)}
            autoComplete="off"
            spellCheck={false}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter' && canSubmit) handleSubmit();
            }}
          />

          {error && (
            <Alert color="red" variant="light" mt="xs">
              {error}
            </Alert>
          )}

          <Group justify="flex-end" mt="md">
            <Button
              onClick={handleSubmit}
              disabled={!canSubmit}
              loading={validating}
              leftSection={<IconKey size={16} />}
            >
              Validate &amp; continue
            </Button>
          </Group>
        </Stack>
      </Card>
    </Stack>
  );
}

function SsoAdminKeyField({
  value,
  onChange,
  action,
}: {
  value: string;
  onChange: (v: string) => void;
  action: string;
}) {
  return (
    <PasswordInput
      label={SECRET_LABELS.ssoAdminAccessKey}
      description={`Sent to the BFF for this ${action} only. It is not stored on the server.`}
      value={value}
      onChange={(e) => {
        onChange(e.currentTarget.value);
        writeSecret('ssoAdminAccessKey', e.currentTarget.value);
      }}
      autoComplete="off"
      spellCheck={false}
      size="sm"
    />
  );
}

const ssoServiceCodeFor = (clientServiceCode: string) => `c-mngt-${clientServiceCode}`;

function ClientsPanel({
  refreshSignal,
  onMutate,
  onConfigureClient,
}: {
  refreshSignal: number;
  onMutate: () => void;
  onConfigureClient: (clientServiceCode: string) => void;
}) {
  const [clients, setClients] = useState<ClientConfig[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ClientConfig | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [ssoAdminKey, setSsoAdminKey] = useState<string>(() => readSecret('ssoAdminAccessKey'));

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await cMngtConnector.listClients();
      if (!res.success) {
        const message = (res as { message?: string }).message ?? 'listClients failed';
        throw new Error(message);
      }
      setClients(res.clients);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshSignal]);

  const handleDelete = useCallback(async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    const { clientServiceCode, version } = pendingDelete;
    const issues: string[] = [];

    try {
      const res = await cMngtConnector.removeClient({
        clientServiceCode,
        version,
        ssoAdminAccessKey: ssoAdminKey.trim(),
      });
      if (!res.success) {
        issues.push(`c-mngt removeClient: ${(res as { message?: string }).message ?? 'failed'}`);
      }

      if (res.ssoIssues?.length) issues.push(...res.ssoIssues);
    } catch (err) {
      issues.push(`c-mngt removeClient: ${err instanceof Error ? err.message : String(err)}`);
    }

    setDeleting(false);
    setPendingDelete(null);

    if (issues.length === 0) {
      notifications.show({
        color: 'green',
        title: 'Client deleted',
        message: `${clientServiceCode} removed from c-mngt and c-sso.`,
      });
    } else {
      notifications.show({
        color: 'yellow',
        title: 'Partial deletion',
        message: issues.join(' · '),
      });
    }
    onMutate();
  }, [pendingDelete, onMutate, ssoAdminKey]);

  return (
    <Stack gap="lg">
      <Group gap="xs" wrap="nowrap">
        <IconUsers size={22} style={{ opacity: 0.6 }} />
        <div>
          <Title order={3} lh={1.2}>
            Clients
          </Title>
          <Text size="xs" c="dimmed">
            All registered c-mngt clients. Deleting also removes the matching c-sso service.
          </Text>
        </div>
      </Group>

      <SectionCard
        icon={<IconUsers size={14} />}
        title="Registered clients"
        padding="md"
        actions={
          <Tooltip label="Refresh" withArrow>
            <ActionIcon variant="subtle" onClick={() => void load()} loading={loading}>
              <IconRefresh size={16} />
            </ActionIcon>
          </Tooltip>
        }
      >
        {loading && !clients && (
          <Group justify="center" py="lg">
            <Loader size="sm" />
          </Group>
        )}

        {loadError && (
          <Alert color="red" variant="light">
            {loadError}
          </Alert>
        )}

        {clients && clients.length === 0 && !loadError && (
          <Text size="sm" c="dimmed" ta="center" py="md">
            No clients yet.
          </Text>
        )}

        {clients && clients.length > 0 && (
          <Table.ScrollContainer minWidth={600}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Code</Table.Th>
                  <Table.Th>Name</Table.Th>
                  <Table.Th>Domains</Table.Th>
                  <Table.Th>Active</Table.Th>
                  <Table.Th>Created</Table.Th>
                  <Table.Th style={{ textAlign: 'right' }}>Actions</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {clients.map((c) => (
                  <Table.Tr key={c.clientServiceCode}>
                    <Table.Td>
                      <Code>{c.clientServiceCode}</Code>
                    </Table.Td>
                    <Table.Td>{c.clientName}</Table.Td>
                    <Table.Td>
                      {c.domains.length > 0 ? (
                        <Stack gap="xs">
                          {c.domains.map((d, idx) => {
                            return (
                              <Anchor
                                href={`https://${d}`}
                                target="_blank"
                                key={idx}
                                size="xs"
                                c="dimmed"
                                style={{ wordBreak: 'break-all' }}
                              >
                                {`https://${d}`}
                              </Anchor>
                            );
                          })}
                        </Stack>
                      ) : (
                        <Text size="xs" c="dimmed">
                          -
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td>
                      <Badge
                        size="sm"
                        color={c.isActive ? 'green' : 'gray'}
                        variant={c.isActive ? 'light' : 'outline'}
                      >
                        {c.isActive ? 'active' : 'disabled'}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs" c="dimmed">
                        {c.createdAt ? new Date(c.createdAt).toISOString().slice(0, 10) : '—'}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Group gap="xs" justify="flex-end" wrap="nowrap">
                        <Button
                          size="compact-xs"
                          variant="subtle"
                          leftSection={<IconAdjustments size={12} />}
                          onClick={() => onConfigureClient(c.clientServiceCode)}
                        >
                          Configure
                        </Button>
                        <Button
                          size="compact-xs"
                          variant="subtle"
                          color="red"
                          leftSection={<IconTrash size={12} />}
                          onClick={() => setPendingDelete(c)}
                        >
                          Delete
                        </Button>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </SectionCard>

      <ConfirmModal
        opened={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleDelete}
        title="Delete client?"
        message={
          pendingDelete
            ? `This will remove client "${pendingDelete.clientServiceCode}" and all its per-client data from c-mngt, plus the matching c-sso service "${ssoServiceCodeFor(pendingDelete.clientServiceCode)}". Cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        confirmColor="red"
        loading={deleting}
        confirmDisabled={!ssoAdminKey.trim()}
      >
        <SsoAdminKeyField value={ssoAdminKey} onChange={setSsoAdminKey} action="deletion" />
      </ConfirmModal>
    </Stack>
  );
}

function ConfigPanel({
  refreshSignal,
  selectedClient,
  onSelectClient,
}: {
  refreshSignal: number;
  selectedClient: string | null;
  onSelectClient: (clientServiceCode: string | null) => void;
}) {
  const [clients, setClients] = useState<ClientConfig[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    cMngtConnector
      .listClients()
      .then((res) => {
        if (cancelled) return;
        if (res.success) {
          setClients(res.clients);
          setListError(null);
        } else {
          setListError((res as { message?: string }).message ?? 'listClients failed');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setListError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  const selectData = useMemo(
    () =>
      (clients ?? []).map((c) => ({
        value: c.clientServiceCode,
        label: `${c.clientServiceCode} — ${c.clientName}`,
      })),
    [clients],
  );

  const cMngtAdminAccessKey = readSecret('cMngtAdminAccessKey');

  return (
    <Stack gap="lg">
      <Group gap="xs" wrap="nowrap">
        <IconAdjustments size={22} style={{ opacity: 0.6 }} />
        <div>
          <Title order={3} lh={1.2}>
            Configure client
          </Title>
          <Text size="xs" c="dimmed">
            Reuses the structured editor from <Code>AppConfigPage</Code> against the picked client.
            Save here writes to that client&apos;s remote config; it does NOT touch the running
            app&apos;s local cache.
          </Text>
        </div>
      </Group>

      {listError && (
        <Alert color="red" variant="light">
          {listError}
        </Alert>
      )}

      <SectionCard icon={<IconAdjustments size={14} />} title="Pick client" padding="md">
        <Select
          label="Client"
          placeholder={clients ? 'Pick a client' : 'Loading…'}
          data={selectData}
          value={selectedClient}
          onChange={onSelectClient}
          searchable
          clearable
          disabled={!clients}
        />
      </SectionCard>

      {selectedClient && cMngtAdminAccessKey && (
        <ConfigEditor
          key={selectedClient}
          accessKey={cMngtAdminAccessKey}
          clientServiceCode={selectedClient}
        />
      )}
    </Stack>
  );
}

type ConfigIssue = { path: readonly PropertyKey[]; message: string };

type ValidationResult =
  | { status: 'pending' }
  | { status: 'valid' }
  | { status: 'invalid'; issues: readonly ConfigIssue[] }
  | { status: 'error'; message: string };

function ValidatePanel({ refreshSignal }: { refreshSignal: number }) {
  const [clients, setClients] = useState<ClientConfig[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [results, setResults] = useState<Map<string, ValidationResult>>(new Map());
  const [running, setRunning] = useState(false);

  useEffect(() => {
    let cancelled = false;
    cMngtConnector
      .listClients()
      .then((res) => {
        if (cancelled) return;
        if (res.success) {
          setClients(res.clients);
          setListError(null);
        } else {
          setListError((res as { message?: string }).message ?? 'listClients failed');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setListError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  const handleRun = useCallback(async () => {
    if (!clients) return;
    setRunning(true);

    setResults(
      new Map(clients.map((c) => [c.clientServiceCode, { status: 'pending' } as ValidationResult])),
    );

    await Promise.all(
      clients.map(async (client) => {
        let next: ValidationResult;
        try {
          const res = await cMngtConnector.getAppConfigAdmin({
            clientServiceCode: client.clientServiceCode,
          });
          if (!res.success || !res.config) {
            next = {
              status: 'error',
              message: (res as { message?: string }).message ?? 'No config returned',
            };
          } else {
            const parsed = CMngtAppConfigSchema.safeParse(res.config);
            next = parsed.success
              ? { status: 'valid' }
              : { status: 'invalid', issues: parsed.error.issues as readonly ConfigIssue[] };
          }
        } catch (err) {
          next = { status: 'error', message: err instanceof Error ? err.message : String(err) };
        }
        setResults((prev) => {
          const map = new Map(prev);
          map.set(client.clientServiceCode, next);
          return map;
        });
      }),
    );

    setRunning(false);
  }, [clients]);

  const summary = useMemo(() => {
    let valid = 0;
    let invalid = 0;
    let errored = 0;
    for (const r of results.values()) {
      if (r.status === 'valid') valid++;
      else if (r.status === 'invalid') invalid++;
      else if (r.status === 'error') errored++;
    }
    return { valid, invalid, errored, total: results.size };
  }, [results]);

  return (
    <Stack gap="lg">
      <Group gap="xs" wrap="nowrap" justify="space-between">
        <Group gap="xs" wrap="nowrap">
          <IconClipboardList size={22} style={{ opacity: 0.6 }} />
          <div>
            <Title order={3} lh={1.2}>
              Validate configs
            </Title>
            <Text size="xs" c="dimmed">
              Parses each client&apos;s stored app-config with the current{' '}
              <Code>CMngtAppConfigSchema</Code>. Run this after a schema change to find configs that
              no longer match.
            </Text>
          </div>
        </Group>
        <Button
          leftSection={<IconRefresh size={14} />}
          onClick={handleRun}
          disabled={!clients || clients.length === 0 || running}
          loading={running}
        >
          {summary.total > 0 ? 'Re-run' : 'Validate all'}
        </Button>
      </Group>

      {listError && (
        <Alert color="red" variant="light">
          {listError}
        </Alert>
      )}

      {summary.total > 0 && (
        <Group gap="xs">
          <Badge color="teal" variant="light">
            {summary.valid} valid
          </Badge>
          <Badge color="red" variant="light">
            {summary.invalid} invalid
          </Badge>
          {summary.errored > 0 && (
            <Badge color="yellow" variant="light">
              {summary.errored} errored
            </Badge>
          )}
        </Group>
      )}

      {clients && clients.length === 0 && (
        <Text size="sm" c="dimmed">
          No clients yet.
        </Text>
      )}

      {clients && clients.length > 0 && (
        <Table striped withTableBorder verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Client</Table.Th>
              <Table.Th w={120}>Status</Table.Th>
              <Table.Th>Issues</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {clients.map((c) => {
              const result = results.get(c.clientServiceCode);
              return (
                <Table.Tr key={c.clientServiceCode}>
                  <Table.Td>
                    <Stack gap={2}>
                      <Text size="sm" fw={500}>
                        {c.clientName}
                      </Text>
                      <Text size="xs" c="dimmed" ff="monospace">
                        {c.clientServiceCode}
                      </Text>
                    </Stack>
                  </Table.Td>
                  <Table.Td>
                    <ValidationStatusBadge result={result} />
                  </Table.Td>
                  <Table.Td>
                    <ValidationIssuesCell result={result} />
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}

function ValidationStatusBadge({ result }: { result: ValidationResult | undefined }) {
  if (!result)
    return (
      <Text size="xs" c="dimmed">
        —
      </Text>
    );
  if (result.status === 'pending')
    return (
      <Badge color="gray" variant="light">
        Checking…
      </Badge>
    );
  if (result.status === 'valid')
    return (
      <Badge color="teal" variant="light">
        Valid
      </Badge>
    );
  if (result.status === 'invalid')
    return (
      <Badge color="red" variant="light">
        Invalid
      </Badge>
    );
  return (
    <Badge color="yellow" variant="light">
      Error
    </Badge>
  );
}

function ValidationIssuesCell({ result }: { result: ValidationResult | undefined }) {
  if (!result || result.status === 'pending' || result.status === 'valid') {
    return (
      <Text size="xs" c="dimmed">
        —
      </Text>
    );
  }
  if (result.status === 'error') {
    return (
      <Text size="xs" c="orange">
        {result.message}
      </Text>
    );
  }

  const shown = result.issues.slice(0, 20);
  const hidden = result.issues.length - shown.length;
  return (
    <Stack gap={2}>
      {shown.map((issue, idx) => (
        <Text key={idx} size="xs" ff="monospace">
          <Text component="span" c="dimmed">
            {issue.path.length === 0 ? '<root>' : issue.path.map(String).join('.')}:{' '}
          </Text>
          <Text component="span" c="red">
            {issue.message}
          </Text>
        </Text>
      ))}
      {hidden > 0 && (
        <Text size="xs" c="dimmed">
          …and {hidden} more
        </Text>
      )}
    </Stack>
  );
}
