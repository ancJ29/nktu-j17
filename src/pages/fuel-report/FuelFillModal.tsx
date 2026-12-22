import {
  Button,
  Group,
  Modal,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DatePickerField } from '@/components/DatePickerField';
import { Form } from '@/components/Form';
import { GroupedNumberInput } from '@/components/GroupedNumberInput';
import { LITRE_INPUT_PROPS } from '@/utils/number';
import {
  FILL_ISSUE_FIELD,
  OUTSIDE_PLACE,
  litresFromAmount,
  num,
  validateFillDraft,
  type FillDraft,
  type FillField,
  type FillIssue,
  type ValidFill,
} from './fuelReportModel';

export type FillOption = { value: string; label: string };

export type TruckOption = FillOption & { driver?: string };

type Props = {
  readonly opened: boolean;
  readonly onClose: () => void;

  readonly draft: FillDraft;
  readonly editing: boolean;
  readonly trucks: readonly TruckOption[];

  readonly prefillBefore: (truckId: string, recordDate: string) => number | undefined;
  readonly tanks: readonly FillOption[];

  readonly priceOn: (recordDate: string) => number | undefined;

  readonly onSave: (valid: ValidFill, again: boolean) => Promise<void>;
};

export function FuelFillModal({
  opened,
  onClose,
  draft,
  editing,
  trucks,
  tanks,
  prefillBefore,
  priceOn,
  onSave,
}: Props) {
  const { t } = useTranslation();
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t(editing ? 'fuelReport.modal.editTitle' : 'fuelReport.modal.addTitle')}
      size="lg"
      centered
    >
      <FuelFillForm
        draft={draft}
        editing={editing}
        trucks={trucks}
        tanks={tanks}
        prefillBefore={prefillBefore}
        priceOn={priceOn}
        onSave={onSave}
        onClose={onClose}
      />
    </Modal>
  );
}

function FuelFillForm({
  draft,
  editing,
  trucks,
  tanks,
  prefillBefore,
  priceOn,
  onSave,
  onClose,
}: Pick<
  Props,
  'draft' | 'editing' | 'trucks' | 'tanks' | 'prefillBefore' | 'priceOn' | 'onSave'
> & {
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const tr = (key: string) => t(key as never) as unknown as string;
  const form = useForm<FillDraft>({ initialValues: draft });
  const [issue, setIssue] = useState<FillIssue | null>(null);
  const [saving, setSaving] = useState(false);

  const beforeTyped = useRef(editing);

  const isTank = (place: string) => Boolean(place) && place !== OUTSIDE_PLACE;
  const priceTyped = useRef(
    editing && draft.unitPrice !== undefined && draft.unitPrice !== priceOn(draft.recordDate),
  );
  const amountTyped = useRef(
    editing &&
      draft.totalAmount !== undefined &&
      draft.totalAmount !== (num(draft.litres) ?? 0) * (num(draft.unitPrice) ?? 0),
  );

  const change = (over: Partial<FillDraft>) => {
    const v = { ...form.getValues(), ...over };
    if (!priceTyped.current) v.unitPrice = isTank(v.place) ? priceOn(v.recordDate) : undefined;
    if (!amountTyped.current) {
      const litres = num(v.litres);
      const price = num(v.unitPrice);
      v.totalAmount = litres !== undefined && price !== undefined ? litres * price : undefined;
    }
    form.setValues(v);
  };

  const places: FillOption[] = [
    ...tanks,
    { value: OUTSIDE_PLACE, label: tr('fuelReport.place.outside') },
  ];

  const submit = async (again: boolean) => {
    const values = form.getValues();
    const tankName = tanks.find((p) => p.value === values.place)?.label ?? '';
    const check = validateFillDraft({ ...values, tankName });
    if (!check.ok) {
      setIssue(check.issue);
      return;
    }
    setIssue(null);
    setSaving(true);
    try {
      await onSave(check.value, again);
      if (again) {
        beforeTyped.current = false;
        priceTyped.current = false;
        amountTyped.current = false;

        form.setValues({
          ...form.getValues(),
          truckId: '',
          truckPlate: '',
          driverName: '',
          litres: undefined,
          unitPrice: undefined,
          totalAmount: undefined,
          odometerBefore: undefined,
          odometer: undefined,
          note: '',
        });
      }
    } catch {
      // The page told the user (a conflict toast); the boxes stay as typed.
    } finally {
      setSaving(false);
    }
  };

  const issueOf = (field: FillField) =>
    issue && FILL_ISSUE_FIELD[issue] === field ? tr(`fuelReport.issue.${issue}`) : undefined;

  return (
    <Form form={form} onSubmit={() => void submit(false)}>
      <Stack gap="sm">
        <SimpleGrid cols={2} spacing="sm">
          <DatePickerField
            label={tr('fuelReport.columns.date')}
            clearable={false}
            value={form.values.recordDate || null}
            onChange={(v) =>
              change({
                recordDate: v ?? '',
                ...(!beforeTyped.current && {
                  odometerBefore: prefillBefore(form.getValues().truckId, v ?? ''),
                }),
              })
            }
            error={issueOf('recordDate')}
            data-field="recordDate"
          />
          <Select
            label={tr('fuelReport.columns.plate')}
            data={trucks as FillOption[]}
            searchable
            value={form.values.truckId || null}
            onChange={(v) => {
              const truck = trucks.find((x) => x.value === v);
              form.setFieldValue('truckId', v ?? '');
              form.setFieldValue('truckPlate', truck?.label ?? '');
              form.setFieldValue('driverName', truck?.driver ?? '');

              beforeTyped.current = false;
              form.setFieldValue(
                'odometerBefore',
                prefillBefore(v ?? '', form.getValues().recordDate),
              );
            }}
            error={issueOf('truckId')}
            data-field="truckId"
          />
          <TextInput
            label={tr('fuelReport.columns.driver')}
            {...form.getInputProps('driverName')}
          />
          <Select
            label={tr('fuelReport.columns.place')}
            data={places}
            searchable
            value={form.values.place || null}
            onChange={(v) => change({ place: v ?? '' })}
            error={issueOf('place')}
            data-field="place"
          />
          <NumberInput
            label={tr('fuelReport.columns.litres')}
            {...LITRE_INPUT_PROPS}
            {...form.getInputProps('litres')}
            onChange={(v) => change({ litres: v })}
            error={issueOf('litres')}
            data-field="litres"
          />
          <GroupedNumberInput
            label={tr('fuelReport.columns.unitPrice')}
            min={0}
            {...form.getInputProps('unitPrice')}
            onChange={(v) => {
              priceTyped.current = v !== '';
              change({ unitPrice: v === '' ? undefined : v });
            }}
          />
          <GroupedNumberInput
            label={tr('fuelReport.columns.amount')}
            min={0}
            decimalScale={3}
            {...form.getInputProps('totalAmount')}
            onChange={(v) => {
              amountTyped.current = v !== '';
              const typed = num(v);
              const price = num(form.getValues().unitPrice);

              const litres =
                typed !== undefined &&
                price !== undefined &&
                num(form.getValues().litres) === undefined
                  ? litresFromAmount(typed, price)
                  : undefined;
              change({
                totalAmount: v === '' ? undefined : v,
                ...(litres !== undefined && { litres }),
              });
            }}
          />
          <span />
          <GroupedNumberInput
            label={tr('fuelReport.columns.kmBefore')}
            min={0}
            allowDecimal={false}
            {...form.getInputProps('odometerBefore')}
            onChange={(v) => {
              beforeTyped.current = true;
              form.setFieldValue('odometerBefore', v);
            }}
          />
          <GroupedNumberInput
            label={tr('fuelReport.columns.km')}
            min={0}
            allowDecimal={false}
            {...form.getInputProps('odometer')}
          />
        </SimpleGrid>
        <TextInput label={tr('fuelReport.columns.note')} {...form.getInputProps('note')} />
        <Text size="xs" c="dimmed">
          {tr('fuelReport.modal.amountHint')}
        </Text>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose} disabled={saving}>
            {tr('common.actions.cancel')}
          </Button>
          {!editing && (
            <Button
              variant="light"
              onClick={() => void submit(true)}
              loading={saving}
              data-action="save-again"
            >
              {tr('fuelReport.modal.saveAgain')}
            </Button>
          )}
          <Button type="submit" loading={saving} data-action="save">
            {tr('common.actions.save')}
          </Button>
        </Group>
      </Stack>
    </Form>
  );
}
