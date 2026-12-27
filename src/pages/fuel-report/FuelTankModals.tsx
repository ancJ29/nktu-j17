import {
  Button,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  TextInput,
  Textarea,
} from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DatePickerField } from '@/components/DatePickerField';
import type { FuelTankMoveKind } from '@/types/fuel-report';
import { LITRE_INPUT_PROPS } from '@/utils/number';
import {
  validateMove,
  validateTank,
  type MoveDraft,
  type MoveIssue,
  type TankDraft,
  type TankIssue,
} from './fuelTankModel';

type Option = { value: string; label: string };

export function TankModal({
  existing,
  opened,
  onClose,
  today,
  names,
  onSave,
}: {
  readonly existing?: TankDraft;
  readonly opened: boolean;
  readonly onClose: () => void;
  readonly today: string;

  readonly names: readonly string[];
  readonly onSave: (v: {
    name: string;
    openingLevel: number;
    openingDate: string;
  }) => Promise<void>;
}) {
  const { t } = useTranslation();
  const tr = (key: string) => t(key as never) as unknown as string;
  const [draft, setDraft] = useState<TankDraft>(
    existing ?? { name: '', openingLevel: undefined, openingDate: today },
  );
  const [issue, setIssue] = useState<TankIssue | null>(null);
  const [saving, setSaving] = useState(false);
  const err = (...of: TankIssue[]) =>
    issue && of.includes(issue) ? tr(`fuelReport.tank.${issue}`) : undefined;
  const submit = async () => {
    const check = validateTank(draft, names);
    if (!check.ok) return setIssue(check.issue);
    setIssue(null);
    setSaving(true);
    try {
      await onSave(check.value);
    } catch {
      // The page told the user; the boxes stay as typed.
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={tr(existing ? 'fuelReport.tank.edit' : 'fuelReport.tank.add')}
      centered
    >
      <Stack gap="sm">
        <TextInput
          label={tr('fuelReport.tank.name')}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.currentTarget.value })}
          error={err('nameMissing', 'nameTaken')}
          data-field="tankName"
        />
        <NumberInput
          label={tr('fuelReport.tank.openingLevel')}
          description={tr('fuelReport.tank.openingHint')}
          {...LITRE_INPUT_PROPS}
          min={undefined}
          value={draft.openingLevel ?? ''}
          onChange={(v) => setDraft({ ...draft, openingLevel: v })}
          error={err('openingNeeded')}
          data-field="openingLevel"
        />
        <DatePickerField
          label={tr('fuelReport.tank.openingDate')}
          clearable={false}
          value={draft.openingDate || null}
          onChange={(v) => setDraft({ ...draft, openingDate: v ?? '' })}
          error={err('dateMissing')}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {tr('common.actions.cancel')}
          </Button>
          <Button onClick={() => void submit()} loading={saving} data-action="save-tank">
            {tr('common.actions.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

export function MoveModal({
  existing,
  kind,
  onClose,
  today,
  tanks,
  onSave,
}: {
  readonly existing?: MoveDraft;
  readonly kind: FuelTankMoveKind | null;
  readonly onClose: () => void;
  readonly today: string;
  readonly tanks: readonly Option[];
  readonly onSave: (
    kind: FuelTankMoveKind,
    v: { recordDate: string; extra: { tankId: string; litres: number; note?: string } },
  ) => Promise<void>;
}) {
  const { t } = useTranslation();
  const tr = (key: string) => t(key as never) as unknown as string;
  const [draft, setDraft] = useState<MoveDraft>(
    existing ?? {
      tankId: tanks.length === 1 ? (tanks[0]?.value ?? '') : '',
      recordDate: today,
      litres: undefined,
      note: '',
    },
  );
  const [issue, setIssue] = useState<MoveIssue | null>(null);
  const [saving, setSaving] = useState(false);
  if (!kind) return null;
  const err = (i: MoveIssue) => (issue === i ? tr(`fuelReport.moveIssue.${i}`) : undefined);
  const submit = async () => {
    const check = validateMove(kind, draft);
    if (!check.ok) return setIssue(check.issue);
    setIssue(null);
    setSaving(true);
    try {
      await onSave(kind, check.value);
    } catch {
      // The page told the user; the boxes stay as typed.
    } finally {
      setSaving(false);
    }
  };
  const adjustment = kind === 'adjustment';
  const addTitle = adjustment
    ? 'fuelReport.tanksTab.addAdjustment'
    : 'fuelReport.tanksTab.addDelivery';
  const editTitle = adjustment
    ? 'fuelReport.tanksTab.editAdjustment'
    : 'fuelReport.tanksTab.editDelivery';
  return (
    <Modal opened onClose={onClose} title={tr(existing ? editTitle : addTitle)} centered>
      <Stack gap="sm">
        <Select
          label={tr('fuelReport.movesTable.tank')}
          data={tanks as Option[]}
          searchable
          value={draft.tankId || null}
          onChange={(v) => setDraft({ ...draft, tankId: v ?? '' })}
          error={err('tankMissing')}
          data-field="moveTank"
        />
        <DatePickerField
          label={tr('fuelReport.movesTable.date')}
          clearable={false}
          value={draft.recordDate || null}
          onChange={(v) => setDraft({ ...draft, recordDate: v ?? '' })}
          error={err('dateMissing')}
        />
        <NumberInput
          label={tr('fuelReport.movesTable.litres')}
          description={adjustment ? tr('fuelReport.tanksTab.adjustmentHint') : undefined}
          {...LITRE_INPUT_PROPS}

          {...(adjustment && { min: undefined })}
          value={draft.litres ?? ''}
          onChange={(v) => setDraft({ ...draft, litres: v })}
          error={err('litresNeeded')}
          data-field="moveLitres"
        />
        <Textarea
          label={tr('fuelReport.movesTable.note')}
          required={adjustment}
          autosize
          minRows={2}
          value={draft.note}
          onChange={(e) => setDraft({ ...draft, note: e.currentTarget.value })}
          error={err('noteNeeded')}
          data-field="moveNote"
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {tr('common.actions.cancel')}
          </Button>
          <Button onClick={() => void submit()} loading={saving} data-action="save-move">
            {tr('common.actions.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
