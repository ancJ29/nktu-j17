import { useAuthStore } from '@/stores/useAuthStore';
import { usePermissionManagerRight } from '@/hooks/usePermissionManagerRight';
import { useMyEmployee } from '@/hooks/useMyEmployee';
import { FieldLabel, PhoneNumber } from '@credo/base-ui/components';
import { device } from '@credo/base-ui/utils';
import { Card, Divider, Group, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { EmployeeAvatar } from '@/components/EmployeeAvatar';
import { IconPalette, IconSparkles, IconUser } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { hasDepartmentForEmployees } from '@/utils/permission';
import { useEmployeeFieldOptions } from '@/pages/employees/useEmployeeFieldOptions';
import { PermissionsPanel } from './PermissionsPanel';

const isMobile = device.isMobile;
const pad = isMobile ? 'md' : 'lg';

const hasDepartment = hasDepartmentForEmployees();

export function ProfilePage() {
  const { t } = useTranslation();
  const { resolveDepartment } = useEmployeeFieldOptions();
  const { user } = useAuthStore();
  const canViewPerms = usePermissionManagerRight().canView;
  const currentEmployee = useMyEmployee();

  const displayName = currentEmployee?.name || user.name || '';

  return (
    <>
      <Stack gap={isMobile ? 'md' : 'lg'}>
        <Title order={isMobile ? 4 : 3}>{t('profile.title')}</Title>

        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
          {/* ---- Account Card ---- */}
          <Card withBorder padding={pad}>
            <Group gap="xs" mb="sm">
              <IconUser size={18} style={{ opacity: 0.5 }} />
              <FieldLabel size="sm" lts={0.5}>
                {t('profile.account')}
              </FieldLabel>
            </Group>

            <Divider mb="md" />

            <Group gap="md" mb="md">
              <EmployeeAvatar
                name={displayName}
                size={isMobile ? 56 : 72}
                initialSize={isMobile ? '24px' : '30px'}
              />
              <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
                <Text size="lg" fw={600} lineClamp={1}>
                  {user.name || '-'}
                </Text>
              </Stack>
            </Group>

            {currentEmployee && (
              <Stack gap="xs">
                {hasDepartment && currentEmployee.department && (
                  <InfoRow
                    label={t('common.labels.department')}
                    value={resolveDepartment(currentEmployee.department)}
                  />
                )}
                {currentEmployee.phone && (
                  <Group gap="sm">
                    <Text size="sm" c="dimmed" w={100}>
                      {t('common.labels.phone')}
                    </Text>
                    <PhoneNumber
                      value={currentEmployee.phone}
                      size="sm"
                      copyTooltip={t('common.actions.copy')}
                      copiedTooltip={t('common.labels.copied')}
                    />
                  </Group>
                )}
              </Stack>
            )}
          </Card>

          {/* ---- Preferences Card ---- */}
          <Card withBorder padding={pad}>
            <Group gap="xs" mb="sm">
              <IconPalette size={18} style={{ opacity: 0.5 }} />
              <FieldLabel size="sm" lts={0.5}>
                {t('profile.preferences')}
              </FieldLabel>
            </Group>

            <Divider mb="md" />

            <Stack gap="lg">
              <Stack align="center" gap="sm" py="xl">
                <ThemeIcon size={56} radius="xl" variant="light" color="gray">
                  <IconSparkles size={28} stroke={1.5} />
                </ThemeIcon>
                <Text fw={600} size="sm">
                  {t('profile.preferencesComingSoon')}
                </Text>
                <Text size="xs" c="dimmed" ta="center" maw={320}>
                  {t('profile.preferencesComingSoonDesc')}
                </Text>
              </Stack>
            </Stack>
          </Card>
        </SimpleGrid>

        {/* Permissions — PC only, feature must be enabled + canView */}
        {!isMobile && canViewPerms && <PermissionsPanel />}
      </Stack>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <Group gap="sm">
      <Text size="sm" c="dimmed" w={100}>
        {label}
      </Text>
      <Text size="sm">{value}</Text>
    </Group>
  );
}
