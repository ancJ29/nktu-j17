import { Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { EntityAnchor } from '@/components/EntityLink';
import { ROUTES } from '@/constants/routes';
import { featureFlags } from '@/utils/features';
import { perms } from '@/utils/permission';
import type { FuelStatus, TruckSummary } from './fuelReportModel';

const STATUS_COLOR: Record<FuelStatus, string> = { ok: 'green', notYet: 'orange', warning: 'red' };
const fixed = (n: number | undefined) =>
  n === undefined ? '' : n.toLocaleString(undefined, { maximumFractionDigits: 2 });

const COLUMNS = ['stt', 'driver', 'plate', 'norm', 'average', 'delta', 'status'] as const;

export function FuelTrucksTab({ summaries }: { readonly summaries: readonly TruckSummary[] }) {
  const { t } = useTranslation();
  const tr = (key: string) => t(key as never) as unknown as string;
  const linked = featureFlags.trucks.enabled && perms.truck.canView();
  return (
    <Table.ScrollContainer minWidth={760}>
      <Table striped withTableBorder data-tab="trucks">
        <Table.Thead>
          <Table.Tr>
            {COLUMNS.map((c) => (
              <Table.Th key={c}>{tr(`fuelReport.trucksTab.${c}`)}</Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {summaries.map((s, i) => (
            <Table.Tr key={s.id} data-truck={s.id}>
              <Table.Td>{i + 1}</Table.Td>
              <Table.Td>{s.driver ?? ''}</Table.Td>
              <Table.Td>
                {linked ? (
                  <EntityAnchor to={ROUTES.ASSETS.TRUCKS.DETAIL.replace(':id', s.id)} size="sm">
                    {s.plate}
                  </EntityAnchor>
                ) : (
                  s.plate
                )}
              </Table.Td>
              <Table.Td ta="right">{fixed(s.norm)}</Table.Td>
              <Table.Td ta="right" data-cell="average">
                {fixed(s.figure)}
              </Table.Td>
              <Table.Td ta="right">{fixed(s.delta)}</Table.Td>
              <Table.Td>
                {s.status && (
                  <Text size="sm" c={STATUS_COLOR[s.status]} fw={500}>
                    {tr(`fuelReport.status.${s.status}`)}
                  </Text>
                )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
