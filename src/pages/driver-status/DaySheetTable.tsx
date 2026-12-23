import {
  ActionIcon,
  Autocomplete,
  Badge,
  Card,
  Checkbox,
  Combobox,
  Group,
  InputBase,
  NativeSelect,
  Stack,
  Table,
  Text,
  Tooltip,
  useCombobox,
} from '@mantine/core';
import {
  IconArrowDown,
  IconArrowUp,
  IconCalendarOff,
  IconRowInsertBottom,
  IconTrash,
} from '@tabler/icons-react';
import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { DriverSheetExtra } from '@/types';
import { formatDate } from '@/utils/dateFormat';
import type { SheetLine, SuggestField } from './buildDaySheet';

export type Suggestions = Record<SuggestField, string[]>;

export type SheetEditor = {
  day: string;

  driverOfTruck: (plate: string) => string;

  change: (id: string, change: Partial<DriverSheetExtra>) => void;
  insertBelow: (index: number) => void;
  move: (index: number, dir: -1 | 1) => void;
  remove: (line: SheetLine) => void;

  stamp: (id: string) => string;

  epoch: number;
};

const CELL = 'data-sheet-cell';

const ADD = '\u0000add';

function nextCellOnEnter(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
  const target = e.currentTarget;
  if (target.getAttribute('aria-activedescendant')) return;
  e.preventDefault();
  const cells = Array.from(
    target.closest('table')?.querySelectorAll<HTMLElement>(`[${CELL}]`) ?? [],
  );
  cells[cells.indexOf(target) + 1]?.focus();
}

type TextCellProps = {
  value: string;
  label: string;
  suggestions: string[];
  epoch: number;
  onCommit: (value: string) => void;
  testId: string;
};

function TextCell({ value, label, suggestions, epoch, onCommit, testId }: TextCellProps) {
  const [draft, setDraft] = useState(value);

  const [seen, setSeen] = useState({ value, epoch });
  if (seen.value !== value || seen.epoch !== epoch) {
    setSeen({ value, epoch });
    setDraft(value);
  }
  return (
    <Autocomplete
      size="xs"
      variant="unstyled"
      aria-label={label}
      data-testid={testId}
      {...{ [CELL]: '' }}
      data={suggestions}
      limit={8}
      value={draft}
      onChange={setDraft}
      onKeyDown={nextCellOnEnter}
      onBlur={() => {
        if (draft !== value) onCommit(draft);
      }}
      comboboxProps={{ withinPortal: true }}
    />
  );
}

type PickCellProps = {
  value: string;
  label: string;
  options: string[];
  epoch: number;
  onCommit: (value: string) => void;
  testId: string;
};

function PickCell({ value, label, options, epoch, onCommit, testId }: PickCellProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState(value);
  const [seen, setSeen] = useState({ value, epoch });
  if (seen.value !== value || seen.epoch !== epoch) {
    setSeen({ value, epoch });
    setSearch(value);
  }
  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() });
  const typed = search.trim();

  const filtering = search !== value;
  const shown = (
    filtering ? options.filter((o) => o.toLowerCase().includes(typed.toLowerCase())) : options
  ).slice(0, 50);
  const canAdd = filtering && typed !== '' && !options.some((o) => o === typed);
  const choose = (v: string) => {
    setSearch(v);
    combobox.closeDropdown();
    if (v !== value) onCommit(v);
  };
  return (
    <Combobox store={combobox} withinPortal onOptionSubmit={(v) => choose(v === ADD ? typed : v)}>
      <Combobox.Target>
        <InputBase
          size="xs"
          variant="unstyled"
          aria-label={label}
          data-testid={testId}
          {...{ [CELL]: '' }}
          value={search}
          onChange={(e) => {
            setSearch(e.currentTarget.value);
            combobox.openDropdown();
            combobox.selectFirstOption();
          }}
          onClick={() => combobox.openDropdown()}
          onFocus={(e) => {
            combobox.openDropdown();
            e.currentTarget.select();
          }}
          onKeyDown={nextCellOnEnter}
          onBlur={() => {
            combobox.closeDropdown();
            if (typed === '' && value !== '') onCommit('');
            else setSearch(value);
          }}
        />
      </Combobox.Target>
      <Combobox.Dropdown>
        <Combobox.Options mah={240} style={{ overflowY: 'auto' }}>
          {shown.map((o) => (
            <Combobox.Option key={o} value={o} active={o === value}>
              {o}
            </Combobox.Option>
          ))}
          {canAdd && (
            <Combobox.Option value={ADD}>
              {t('driverStatus.picker.add', { value: typed })}
            </Combobox.Option>
          )}
          {shown.length === 0 && !canAdd && (
            <Combobox.Empty>{t('driverStatus.picker.empty')}</Combobox.Empty>
          )}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
}

export function DaySheetTable({
  lines,
  suggestions,
  editor,
  canEdit,
}: {
  lines: SheetLine[];
  suggestions: Suggestions;
  editor: SheetEditor;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const date = formatDate(`${editor.day}T12:00:00+07:00`);
  const col = (k: string) => t(`driverStatus.columns.${k}` as 'driverStatus.columns.index');
  return (
    <Table withTableBorder withColumnBorders verticalSpacing={2} data-testid="sheet-table">
      <Table.Thead>
        <Table.Tr>
          <Table.Th w={48}>{col('index')}</Table.Th>
          <Table.Th w={100}>{col('date')}</Table.Th>
          <Table.Th>{col('truck')}</Table.Th>
          <Table.Th>{col('driver')}</Table.Th>
          <Table.Th>{col('customer')}</Table.Th>
          <Table.Th w={110}>{col('shipmentType')}</Table.Th>
          <Table.Th>{col('pickup')}</Table.Th>
          <Table.Th>{col('delivery')}</Table.Th>
          <Table.Th>{col('note')}</Table.Th>
          {canEdit && <Table.Th w={80}>{col('leave')}</Table.Th>}
          {canEdit && <Table.Th w={150}>{col('actions')}</Table.Th>}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {lines.map((line, i) => {
          const pick = (field: 'truck' | 'driver' | 'customer' | 'pickup' | 'delivery') => (
            <Table.Td key={field} p={0}>
              <PickCell
                value={line[field]}
                label={col(field)}
                options={suggestions[field]}
                epoch={editor.epoch}
                testId={`sheet-${field}-${line.id}`}
                onCommit={(v) => {
                  const driver =
                    field === 'truck' && !line.driver.trim() ? editor.driverOfTruck(v) : '';
                  editor.change(line.id, { [field]: v, ...(driver && { driver }) });
                }}
              />
            </Table.Td>
          );
          const text = (field: 'note') => (
            <Table.Td key={field} p={0}>
              <TextCell
                value={line[field]}
                label={col(field)}
                suggestions={suggestions[field]}
                epoch={editor.epoch}
                testId={`sheet-${field}-${line.id}`}
                onCommit={(v) => editor.change(line.id, { [field]: v.trim() })}
              />
            </Table.Td>
          );
          return (
            <Table.Tr
              key={line.id}
              data-testid={`sheet-row-${line.id}`}
              data-leave={line.leave}
              title={editor.stamp(line.id)}
              style={line.leave ? { background: 'var(--mantine-color-orange-0)' } : undefined}
            >
              <Table.Td ta="center">{line.stt}</Table.Td>
              <Table.Td>{date}</Table.Td>
              {pick('truck')}
              {pick('driver')}
              {line.leave ? (
                <Table.Td colSpan={5}>
                  <Group gap="xs" wrap="nowrap">
                    <Badge
                      color="orange"
                      variant="filled"
                      leftSection={<IconCalendarOff size={12} />}
                    >
                      {t('driverStatus.leave.label')}
                    </Badge>
                    <TextCell
                      value={line.note}
                      label={col('note')}
                      suggestions={suggestions.note}
                      epoch={editor.epoch}
                      testId={`sheet-note-${line.id}`}
                      onCommit={(v) => editor.change(line.id, { note: v.trim() })}
                    />
                  </Group>
                </Table.Td>
              ) : (
                <>
                  {pick('customer')}
                  <Table.Td p={0}>
                    <NativeSelect
                      size="xs"
                      variant="unstyled"
                      aria-label={col('shipmentType')}
                      data-testid={`sheet-shipmentType-${line.id}`}
                      {...{ [CELL]: '' }}
                      value={line.shipmentType}
                      onChange={(e) =>
                        editor.change(line.id, {
                          shipmentType: e.currentTarget.value as DriverSheetExtra['shipmentType'],
                        })
                      }
                      onKeyDown={nextCellOnEnter}
                      data={[
                        { value: '', label: '' },
                        { value: 'in', label: t('driverStatus.shipment.in') },
                        { value: 'out', label: t('driverStatus.shipment.out') },
                      ]}
                    />
                  </Table.Td>
                  {pick('pickup')}
                  {pick('delivery')}
                  {text('note')}
                </>
              )}
              {canEdit && (
                <Table.Td ta="center">
                  <Checkbox
                    aria-label={col('leave')}
                    data-testid={`sheet-leave-${line.id}`}
                    checked={line.leave}
                    onChange={(e) => editor.change(line.id, { leave: e.currentTarget.checked })}
                  />
                </Table.Td>
              )}
              {canEdit && (
                <Table.Td>
                  <Group gap={2} wrap="nowrap" justify="center">
                    <Tooltip label={t('driverStatus.actions.moveUp')} withArrow>
                      <ActionIcon
                        variant="subtle"
                        size="sm"
                        aria-label={t('driverStatus.actions.moveUp')}
                        data-testid={`sheet-up-${line.id}`}
                        disabled={i === 0}
                        onClick={() => editor.move(i, -1)}
                      >
                        <IconArrowUp size={14} />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label={t('driverStatus.actions.moveDown')} withArrow>
                      <ActionIcon
                        variant="subtle"
                        size="sm"
                        aria-label={t('driverStatus.actions.moveDown')}
                        data-testid={`sheet-down-${line.id}`}
                        disabled={i === lines.length - 1}
                        onClick={() => editor.move(i, 1)}
                      >
                        <IconArrowDown size={14} />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label={t('driverStatus.actions.insertBelow')} withArrow>
                      <ActionIcon
                        variant="subtle"
                        size="sm"
                        aria-label={t('driverStatus.actions.insertBelow')}
                        data-testid={`sheet-insert-${line.id}`}
                        onClick={() => editor.insertBelow(i)}
                      >
                        <IconRowInsertBottom size={14} />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label={t('driverStatus.actions.delete')} withArrow>
                      <ActionIcon
                        variant="subtle"
                        color="red"
                        size="sm"
                        aria-label={t('driverStatus.actions.delete')}
                        data-testid={`sheet-delete-${line.id}`}
                        onClick={() => editor.remove(line)}
                      >
                        <IconTrash size={14} />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                </Table.Td>
              )}
            </Table.Tr>
          );
        })}
      </Table.Tbody>
    </Table>
  );
}

export function DaySheetCards({ lines }: { lines: SheetLine[] }) {
  const { t } = useTranslation();
  return (
    <Stack gap="sm">
      {lines.map((line) => (
        <Card
          key={line.id}
          withBorder
          padding="sm"
          radius="md"
          data-testid={`sheet-card-${line.id}`}
          data-leave={line.leave}
          style={line.leave ? { background: 'var(--mantine-color-orange-0)' } : undefined}
        >
          <Group justify="space-between" wrap="nowrap" mb={4}>
            <Text fw={600}>
              {line.stt}. {line.driver}
            </Text>
            <Text size="xs" c="dimmed">
              {line.truck}
            </Text>
          </Group>
          {line.leave ? (
            <Group gap="xs">
              <Badge color="orange" variant="filled" leftSection={<IconCalendarOff size={12} />}>
                {t('driverStatus.leave.label')}
              </Badge>
              {line.note && <Text size="sm">{line.note}</Text>}
            </Group>
          ) : (
            <Stack gap={2}>
              <Group gap="xs">
                {line.customer && <Text size="sm">{line.customer}</Text>}
                {line.shipmentType && (
                  <Badge size="xs" variant="light">
                    {t(`driverStatus.shipment.${line.shipmentType}` as 'driverStatus.shipment.in')}
                  </Badge>
                )}
              </Group>
              {(line.pickup || line.delivery) && (
                <Text size="sm">
                  {line.pickup} → {line.delivery}
                </Text>
              )}
              {line.note && (
                <Text size="xs" c="dimmed">
                  {line.note}
                </Text>
              )}
            </Stack>
          )}
        </Card>
      ))}
    </Stack>
  );
}
