import { Alert, Button, Group, Loader, Modal, Stack, Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { NormPlan, NormRefusedWhy } from './fuelNormImport';
import type { ImportProgress } from './FuelImportModal';

export function FuelNormImportModal({
  opened,
  onClose,
  plan,
  error,
  loading,
  progress,
  stopped,
  onConfirm,
}: {
  readonly opened: boolean;
  readonly onClose: () => void;
  readonly plan: NormPlan | null;
  readonly error: 'noHeader' | null;
  readonly loading: boolean;
  readonly progress: ImportProgress | null;
  readonly stopped: ImportProgress | null;
  readonly onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const tr = (key: string, options?: Record<string, unknown>) =>
    t(key as never, options as never) as unknown as string;
  const writing = progress !== null;
  const none = tr('fuelReport.normImport.none');
  const why = (w: NormRefusedWhy, plate: string) => tr(`fuelReport.normImport.why.${w}`, { plate });
  return (
    <Modal
      opened={opened}
      onClose={writing ? () => undefined : onClose}
      title={tr('fuelReport.normImport.title')}
      size="xl"
      closeOnClickOutside={!writing}
      closeOnEscape={!writing}
    >
      <Stack gap="sm" data-norm-import="modal">
        <Text size="sm" c="dimmed" data-norm-import="note">
          {tr('fuelReport.normImport.note')}
        </Text>
        {loading && <Loader size="sm" />}
        {error && (
          <Alert color="red" data-norm-import="error">
            {tr(`fuelReport.normImport.${error}`)}
          </Alert>
        )}
        {plan && !loading && (
          <>
            <Text size="sm" data-norm-import="summary">
              {tr('fuelReport.normImport.counts', plan.counts)}
            </Text>
            {plan.lines.length === 0 ? (
              <Text c="dimmed">{tr('fuelReport.normImport.nothing')}</Text>
            ) : (
              <Table withTableBorder striped data-norm-import="preview">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{tr('fuelReport.normImport.row')}</Table.Th>
                    <Table.Th>{tr('fuelReport.normImport.plate')}</Table.Th>
                    <Table.Th ta="right">{tr('fuelReport.normImport.norm')}</Table.Th>
                    <Table.Th>{tr('fuelReport.normImport.result')}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {plan.lines.map((line) => (
                    <Table.Tr key={line.row.sheetRow} data-verdict={line.verdict.kind}>
                      <Table.Td>{line.row.sheetRow}</Table.Td>
                      <Table.Td>{line.row.plate}</Table.Td>
                      <Table.Td ta="right">{line.row.norm ?? ''}</Table.Td>
                      <Table.Td>
                        {line.verdict.kind === 'refused' ? (
                          <Text size="sm" c="red">
                            {tr('fuelReport.normImport.refused', {
                              why: why(line.verdict.why, line.row.plate),
                            })}
                          </Text>
                        ) : line.verdict.kind === 'change' ? (
                          <Text size="sm" c="green">
                            {tr('fuelReport.normImport.change', {
                              from: line.verdict.from ?? none,
                              to: line.verdict.to,
                            })}
                          </Text>
                        ) : (
                          <Text size="sm" c="dimmed">
                            {tr('fuelReport.normImport.same')}
                          </Text>
                        )}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            )}
          </>
        )}
        {progress && (
          <Text size="sm" data-norm-import="progress">
            {tr('fuelReport.normImport.progress', progress)}
          </Text>
        )}
        {stopped && (
          <Alert color="red" data-norm-import="stopped">
            {tr('fuelReport.normImport.stopped', stopped)}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose} disabled={writing}>
            {tr('common.actions.cancel')}
          </Button>
          <Button
            onClick={onConfirm}
            disabled={writing || !plan || plan.counts.change === 0 || loading}
            loading={writing}
            data-action="norm-import-confirm"
          >
            {tr('fuelReport.normImport.confirm', { count: plan?.counts.change ?? 0 })}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
