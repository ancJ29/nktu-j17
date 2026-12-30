import { ActionIcon, Box, Group, Text } from '@mantine/core';
import { IconArrowBackUp, IconCircleCheck, IconUserCheck } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/utils/dateFormat';
import type { FillFigures, FuelStatus } from './fuelReportModel';

const STATUS_COLOR: Record<FuelStatus, string> = { ok: 'green', notYet: 'orange', warning: 'red' };

export function FuelStatusCell({
  figures: { status, mark },
  canEdit,
  markerName,
  onMark,
  onUnmark,
}: {
  readonly figures: FillFigures;
  readonly canEdit: boolean;

  readonly markerName: string;
  readonly onMark: () => void;
  readonly onUnmark: () => void;
}) {
  const { t } = useTranslation();
  const tr = (key: string, options?: Record<string, unknown>) =>
    t(key as never, options as never) as unknown as string;
  if (!status) return null;
  const action = tr(
    mark
      ? 'fuelReport.statusMark.unmark'
      : status === 'warning'
        ? 'fuelReport.statusMark.choose'
        : 'fuelReport.statusMark.button',
  );
  const title =
    mark &&
    tr('fuelReport.statusMark.hover', {
      marked: tr(`fuelReport.status.${status}`),
      name: markerName,
      at: formatDateTime(mark.at),
      status: tr(`fuelReport.status.${mark.from}`),
      note: mark.note,
      interpolation: { escapeValue: false },
    });
  return (
    <Box title={title}>
      <Group gap={6} wrap="nowrap">
        <Text size="sm" c={STATUS_COLOR[status]} fw={500} style={{ whiteSpace: 'nowrap' }}>
          {tr(`fuelReport.status.${status}`)}
        </Text>
        {mark && <IconUserCheck size={15} data-marked="true" aria-label={title} />}
        {canEdit && (mark || status !== 'ok') && (
          <ActionIcon
            variant="subtle"
            color={mark ? 'gray' : 'green'}
            onClick={mark ? onUnmark : onMark}
            title={action}
            aria-label={action}
            data-action={mark ? 'unmark-ok' : 'mark-ok'}
          >
            {mark ? <IconArrowBackUp size={15} /> : <IconCircleCheck size={15} />}
          </ActionIcon>
        )}
      </Group>
      {mark && (
        <Text size="xs" c="dimmed" data-mark-reason="true">
          {tr('fuelReport.statusMark.reason')}: {mark.note}
        </Text>
      )}
    </Box>
  );
}
