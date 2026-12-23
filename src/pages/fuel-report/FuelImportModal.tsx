import { Alert, Button, Group, Loader, Modal, Select, Stack, Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { ImportPlan, RefusedWhy } from './fuelReportImport';

export type ImportProgress = { done: number; total: number };

export function FuelImportModal({
  opened,
  onClose,
  sheets,
  sheet,
  onSheet,
  plan,
  error,
  loading,
  progress,
  stopped,
  onConfirm,
}: {
  readonly opened: boolean;
  readonly onClose: () => void;
  readonly sheets: readonly string[];
  readonly sheet: string;
  readonly onSheet: (name: string) => void;
  readonly plan: ImportPlan | null;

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
  const why = (w: RefusedWhy, plate: string, place: string) =>
    tr(`fuelReport.import.why.${w}`, { plate, place });
  return (
    <Modal
      opened={opened}
      onClose={writing ? () => undefined : onClose}
      title={tr('fuelReport.import.title')}
      size="xl"
      closeOnClickOutside={!writing}
      closeOnEscape={!writing}
    >
      <Stack gap="sm" data-import="modal">
        <Text size="sm" c="dimmed">
          {tr('fuelReport.import.hint')}
        </Text>
        {sheets.length > 1 && (
          <Select
            label={tr('fuelReport.import.sheet')}
            data={[...sheets]}
            value={sheet}
            onChange={(v) => v && onSheet(v)}
            allowDeselect={false}
            disabled={writing}
            w={260}
          />
        )}
        {loading && <Loader size="sm" />}
        {error && (
          <Alert color="red" data-import="error">
            {tr(`fuelReport.import.${error}`)}
          </Alert>
        )}
        {plan && !loading && (
          <>
            <Text size="sm" data-import="summary">
              {tr('fuelReport.import.counts', plan.counts)}
            </Text>
            {plan.lines.length === 0 ? (
              <Text c="dimmed">{tr('fuelReport.import.nothing')}</Text>
            ) : (
              <Table.ScrollContainer minWidth={640} mah={380}>
                <Table striped withTableBorder data-import="preview">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>{tr('fuelReport.import.row')}</Table.Th>
                      <Table.Th>{tr('fuelReport.columns.date')}</Table.Th>
                      <Table.Th>{tr('fuelReport.columns.plate')}</Table.Th>
                      <Table.Th ta="right">{tr('fuelReport.columns.litres')}</Table.Th>
                      <Table.Th>{tr('fuelReport.columns.place')}</Table.Th>
                      <Table.Th>{tr('fuelReport.import.result')}</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {plan.lines.map((line) => (
                      <Table.Tr key={line.row.sheetRow} data-verdict={line.verdict.kind}>
                        <Table.Td>{line.row.sheetRow}</Table.Td>
                        <Table.Td>
                          {line.row.recordDate?.split('-').reverse().join('/') ?? ''}
                        </Table.Td>
                        <Table.Td>{line.row.plate}</Table.Td>
                        <Table.Td ta="right">{line.row.litres ?? ''}</Table.Td>
                        <Table.Td>{line.row.place}</Table.Td>
                        <Table.Td>
                          {line.verdict.kind === 'refused' ? (
                            <Text size="sm" c="red">
                              {tr('fuelReport.import.refused', {
                                why: why(line.verdict.why, line.row.plate, line.row.place),
                              })}
                            </Text>
                          ) : (
                            <Text size="sm" c={line.verdict.kind === 'new' ? 'green' : 'dimmed'}>
                              {tr(`fuelReport.import.${line.verdict.kind}`)}
                            </Text>
                          )}
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            )}
          </>
        )}
        {progress && (
          <Text size="sm" data-import="progress">
            {tr('fuelReport.import.progress', progress)}
          </Text>
        )}
        {stopped && (
          <Alert color="red" data-import="stopped">
            {tr('fuelReport.import.stopped', stopped)}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose} disabled={writing}>
            {tr('common.actions.cancel')}
          </Button>
          <Button
            onClick={onConfirm}
            disabled={writing || !plan || plan.counts.new === 0 || loading}
            loading={writing}
            data-action="import-confirm"
          >
            {tr('fuelReport.import.confirm', { count: plan?.counts.new ?? 0 })}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
