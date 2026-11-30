import {
  BASE_PERMISSIONS,
  CRUD_KEYS,
  type ModulePermissions,
  type PartialPermissions,
  type Permissions,
} from '@/types/permissions';
import { deepMergePermissions } from '@/utils/permission';
import { Box, Button, Checkbox, Group, Paper, Stack, Text } from '@mantine/core';
import { useMemo } from 'react';
import { buildFullOverlay, buildModuleOverlay, cleanAndEmit } from '../helpers';
import { EN_PERMISSION_EDITOR_LABELS, type PermissionEditorLabels } from './permissionLabels';

function moduleHasAccess(mod: ModulePermissions | undefined): boolean {
  if (!mod) return false;
  if (mod.canView || mod.canCreate || mod.canEdit || mod.canDelete) return true;
  if (mod.actions && Object.values(mod.actions).some(Boolean)) return true;
  if (mod.query && Object.values(mod.query).some(Boolean)) return true;
  return false;
}

export function PermissionOverlayEditor({
  permissions,
  onChange,
  resolvedBase,
  showBulkToggle = false,
  lockedModules,
  readOnly = false,
  labels = EN_PERMISSION_EDITOR_LABELS,
}: {
  permissions: PartialPermissions;
  onChange: (p: PartialPermissions) => void;
  resolvedBase?: Permissions;
  showBulkToggle?: boolean;

  lockedModules?: ReadonlySet<string>;

  readOnly?: boolean;
  labels?: PermissionEditorLabels;
}) {
  const isLocked = (moduleKey: string) => readOnly || (lockedModules?.has(moduleKey) ?? false);

  const base = resolvedBase ?? BASE_PERMISSIONS;
  const resolved = deepMergePermissions(base, permissions);

  const storeValue = resolvedBase ? false : true;

  const visibleEntries = useMemo(() => {
    const entries = Object.entries(BASE_PERMISSIONS);
    if (!resolvedBase) return entries;
    return entries.filter(([key]) => moduleHasAccess(resolvedBase[key]));
  }, [resolvedBase]);
  const visibleKeys = useMemo(() => visibleEntries.map(([k]) => k), [visibleEntries]);

  const setAllModules = (enable: boolean) => {
    const unlocked = visibleKeys.filter((k) => !isLocked(k));
    const next: PartialPermissions =
      enable === storeValue ? buildFullOverlay(storeValue, unlocked) : {};

    for (const key of lockedModules ?? []) {
      if (permissions[key]) next[key] = permissions[key];
    }
    onChange(next);
  };
  const setModule = (moduleKey: string, enable: boolean) => {
    if (enable === storeValue) {
      const baseMod = BASE_PERMISSIONS[moduleKey];
      onChange({ ...permissions, [moduleKey]: buildModuleOverlay(baseMod, storeValue) });
    } else {
      const { [moduleKey]: _removed, ...rest } = permissions;
      onChange(rest);
    }
  };

  const toggleCrud = (moduleKey: string, key: string, checked: boolean) => {
    const mod = permissions[moduleKey] ?? {};
    const next = { ...mod };

    if (checked !== storeValue) {
      delete (next as Record<string, unknown>)[key];
    } else {
      (next as Record<string, unknown>)[key] = storeValue;
    }
    cleanAndEmit(permissions, moduleKey, next, onChange);
  };

  const toggleSub = (
    moduleKey: string,
    group: 'actions' | 'query',
    key: string,
    checked: boolean,
  ) => {
    const mod = permissions[moduleKey] ?? {};
    const sub = { ...(mod[group] ?? {}) };
    if (checked !== storeValue) {
      delete sub[key];
    } else {
      sub[key] = storeValue;
    }
    const nextMod = { ...mod, [group]: Object.keys(sub).length > 0 ? sub : undefined };
    if (!nextMod[group]) delete nextMod[group];
    cleanAndEmit(permissions, moduleKey, nextMod, onChange);
  };

  return (
    <Stack gap="sm">
      {showBulkToggle && !readOnly && visibleEntries.length > 0 && (
        <Group gap="xs">
          <Button size="xs" variant="light" color="teal" onClick={() => setAllModules(true)}>
            {labels.enableAll}
          </Button>
          <Button size="xs" variant="light" color="red" onClick={() => setAllModules(false)}>
            {labels.disableAll}
          </Button>
        </Group>
      )}
      {resolvedBase && visibleEntries.length === 0 && (
        <Text fz="sm" c="dimmed" fs="italic">
          {labels.noClientPermissions}
        </Text>
      )}
      {visibleEntries.map(([moduleKey, baseMod]) => {
        const resolvedMod = resolved[moduleKey];
        const locked = isLocked(moduleKey);
        return (
          <Paper key={moduleKey} p="xs" withBorder>
            <Group justify="space-between" mb={4} wrap="nowrap">
              <Text fz="sm" fw={600}>
                {labels.module(moduleKey)}
              </Text>
              {showBulkToggle && !readOnly && (
                <Group gap={4} wrap="nowrap">
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    color="teal"
                    disabled={locked}
                    onClick={() => setModule(moduleKey, true)}
                  >
                    {labels.enable}
                  </Button>
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    color="red"
                    disabled={locked}
                    onClick={() => setModule(moduleKey, false)}
                  >
                    {labels.disable}
                  </Button>
                </Group>
              )}
            </Group>
            <Group gap="md" mb="xs">
              {CRUD_KEYS.map((key) => (
                <Checkbox
                  key={key}
                  label={labels.crud(key)}
                  checked={resolvedMod[key]}
                  disabled={locked}
                  onChange={(e) => toggleCrud(moduleKey, key, e.currentTarget.checked)}
                  size="sm"
                />
              ))}
            </Group>
            {baseMod.actions && Object.keys(baseMod.actions).length > 0 && (
              <Box mt="xs">
                <Text fz="xs" fw={500} c="dimmed" mb={4}>
                  {labels.actions}
                </Text>
                <Group gap="xs" wrap="wrap">
                  {Object.keys(baseMod.actions).map((key) => (
                    <Checkbox
                      key={key}
                      label={labels.flag(key)}
                      checked={resolvedMod.actions?.[key] ?? false}
                      disabled={locked}
                      onChange={(e) =>
                        toggleSub(moduleKey, 'actions', key, e.currentTarget.checked)
                      }
                      size="xs"
                    />
                  ))}
                </Group>
              </Box>
            )}
            {baseMod.query && Object.keys(baseMod.query).length > 0 && (
              <Box mt="xs">
                <Text fz="xs" fw={500} c="dimmed" mb={4}>
                  {labels.query}
                </Text>
                <Group gap="xs" wrap="wrap">
                  {Object.keys(baseMod.query).map((key) => (
                    <Checkbox
                      key={key}
                      label={labels.flag(key)}
                      checked={resolvedMod.query?.[key] ?? false}
                      disabled={locked}
                      onChange={(e) => toggleSub(moduleKey, 'query', key, e.currentTarget.checked)}
                      size="xs"
                    />
                  ))}
                </Group>
              </Box>
            )}
          </Paper>
        );
      })}
    </Stack>
  );
}
