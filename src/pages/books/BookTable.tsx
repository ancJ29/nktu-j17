import { ActionIcon, Box, Button, Card, Group, Table, Text } from '@mantine/core';
import { IconCopy, IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import {
  Fragment,
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmModal } from '@/components/ConfirmModal';
import { SortHeader } from '@/components/SortHeader';
import { GroupedNumberInput } from '@/components/GroupedNumberInput';
import type { BookEntry } from '@/types';
import { formatDateTime } from '@/utils/dateFormat';
import { formatNumber } from '@/utils/number';
import {
  bookTotals,
  bookTotalsBy,
  sortBookRows,
  validateBookDraft,
  type BookDraft,
  type BookField,
  type BookIssue,
  type ValidBookDraft,
} from './bookModel';
import { bookBalanceColor } from './bookBalanceColor';
import type { BookKind } from './bookKinds';

type Props = {
  readonly kind: BookKind;

  readonly rows: readonly BookEntry[];

  readonly defaultDate: string;
  readonly canCreate: boolean;
  readonly canEdit: boolean;
  readonly canDelete: boolean;

  readonly onSave: (valid: ValidBookDraft, existing?: BookEntry) => Promise<void>;
  readonly onDelete: (row: BookEntry) => Promise<void>;

  readonly actorName: (actor: string) => string;

  readonly loaded: boolean;

  readonly toolbar?: (ordered: readonly BookEntry[]) => ReactNode;

  readonly boundedBody?: boolean;
};

type Col = 'recordDate' | 'pick' | 'description' | 'inValue' | 'outValue' | 'note';
const NEW = '__new__';

type Open = { id: string; draft: BookDraft; focus: Col; issue?: BookIssue; field?: BookField };

const TABULAR = { fontVariantNumeric: 'tabular-nums' } as const;
const cellStyle = { verticalAlign: 'top' } as const;
const numStyle = { ...cellStyle, textAlign: 'right', ...TABULAR } as const;

const OPEN_BG = 'var(--mantine-color-primary-0)';

const PINNED = { position: 'sticky', zIndex: 2 } as const;
const PINNED_HEAD = {
  ...PINNED,
  top: 0,
  boxShadow: '0 1px 0 var(--mantine-color-default-border)',
} as const;
const PINNED_FOOT = {
  ...PINNED,
  bottom: 0,
  boxShadow: '0 -1px 0 var(--mantine-color-default-border)',
} as const;

const BOUNDED_CARD = {
  display: 'block',
  flex: '0 1 auto',
  minHeight: 0,
  overflow: 'auto',
  overscrollBehavior: 'contain',
  scrollPaddingBlock: 44,
} as const;

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '4px 6px',
  font: 'inherit',
  border: '1px solid var(--mantine-color-default-border)',
  borderRadius: 4,
  background: 'var(--mantine-color-body)',
  color: 'inherit',
} as const;

const draftOf = (row: BookEntry, pick?: string): BookDraft => ({
  recordDate: row.recordDate,
  pick,
  description: row.extra.description ?? '',
  inValue: row.extra.inValue,
  outValue: row.extra.outValue,
  note: row.extra.note ?? '',
});

const emptyDraft = (date: string): BookDraft => ({
  recordDate: date,
  pick: undefined,
  description: '',
  inValue: undefined,
  outValue: undefined,
  note: '',
});

const sameDraft = (a: BookDraft, b: BookDraft) =>
  a.recordDate === b.recordDate &&
  (a.pick ?? '') === (b.pick ?? '') &&
  a.description.trim() === b.description.trim() &&
  (a.inValue ?? '') === (b.inValue ?? '') &&
  (a.outValue ?? '') === (b.outValue ?? '') &&
  (a.note ?? '').trim() === (b.note ?? '').trim();

const dayLabel = (d: string) => d.split('-').reverse().join('/');

type RowActions = {
  readonly copy: boolean;
  readonly edit: boolean;
  readonly remove: boolean;
};

type PlainRowProps = {
  readonly row: BookEntry;
  readonly editable: boolean;
  readonly actions: RowActions;
  readonly title: string;

  readonly pickLabel?: string;

  readonly unitSuffix: string;
  readonly labels: { copy: string; edit: string; delete: string };
  readonly onOpen: (row: BookEntry, col: Col) => void;
  readonly onCopy: (row: BookEntry) => void;
  readonly onAskDelete: (row: BookEntry) => void;
};

const PlainRow = memo(function PlainRow({
  row,
  editable,
  actions,
  title,
  pickLabel,
  unitSuffix,
  labels,
  onOpen,
  onCopy,
  onAskDelete,
}: PlainRowProps) {
  const open = (col: Col) => () => editable && onOpen(row, col);
  const cursor = editable ? 'text' : undefined;
  const style = { ...cellStyle, cursor };
  return (
    <Table.Tr title={title}>
      <Table.Td style={style} onClick={open('recordDate')}>
        {dayLabel(row.recordDate)}
      </Table.Td>
      {pickLabel !== undefined && (
        <Table.Td style={style} onClick={open('pick')}>
          {pickLabel}
        </Table.Td>
      )}
      <Table.Td style={style} onClick={open('description')}>
        {row.extra.description}
      </Table.Td>
      <Table.Td style={{ ...numStyle, cursor }} c="primary.8" fw={600} onClick={open('inValue')}>
        {row.extra.inValue !== undefined ? formatNumber(row.extra.inValue) + unitSuffix : ''}
      </Table.Td>
      <Table.Td style={{ ...numStyle, cursor }} onClick={open('outValue')}>
        {row.extra.outValue !== undefined ? formatNumber(row.extra.outValue) + unitSuffix : ''}
      </Table.Td>
      <Table.Td style={style} onClick={open('note')}>
        {row.extra.note ?? ''}
      </Table.Td>
      {(actions.copy || actions.edit || actions.remove) && (
        <Table.Td style={{ ...cellStyle, width: 1, whiteSpace: 'nowrap' }}>
          <Group gap={2} wrap="nowrap">
            {actions.copy && (
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label={labels.copy}
                title={labels.copy}
                onClick={() => onCopy(row)}
              >
                <IconCopy size={14} />
              </ActionIcon>
            )}
            {actions.edit && (
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label={labels.edit}
                title={labels.edit}
                onClick={() => onOpen(row, 'description')}
              >
                <IconPencil size={14} />
              </ActionIcon>
            )}
            {actions.remove && (
              <ActionIcon
                variant="subtle"
                color="red"
                size="sm"
                aria-label={labels.delete}
                title={labels.delete}
                onClick={() => onAskDelete(row)}
              >
                <IconTrash size={14} />
              </ActionIcon>
            )}
          </Group>
        </Table.Td>
      )}
    </Table.Tr>
  );
});

export function BookTable({
  kind,
  rows,
  defaultDate,
  canCreate,
  canEdit,
  canDelete,
  onSave,
  onDelete,
  actorName,
  loaded,
  toolbar,
  boundedBody = false,
}: Props) {
  const unitLabel = kind.unit;
  const pickColumn = kind.pickColumn;
  const { t } = useTranslation();
  const tr = useCallback(
    (key: string, options?: Record<string, unknown>) =>
      t(key as never, options as never) as unknown as string,
    [t],
  );
  const prefix = `books.${kind.i18nPrefix}`;
  const actions = useMemo<RowActions>(
    () => ({ copy: canCreate, edit: canEdit, remove: canDelete }),
    [canCreate, canEdit, canDelete],
  );
  const hasActions = canCreate || canEdit || canDelete;
  const actionLabels = useMemo(
    () => ({
      copy: tr('books.table.copy'),
      edit: tr('books.table.edit'),
      delete: tr('books.table.delete'),
    }),
    [tr],
  );
  const [open, setOpen] = useState<Open | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<BookEntry | null>(null);

  const [sort, setSort] = useState('recordDate_asc');
  const ordered = useMemo(
    () => (sort === 'recordDate_desc' ? sortBookRows(rows, 'desc') : rows),
    [rows, sort],
  );
  const rowRef = useRef<HTMLTableRowElement | null>(null);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const queue = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const next = queueRef.current.then(job, job);
    queueRef.current = next.catch(() => undefined);
    return next;
  }, []);

  const totals = useMemo(() => bookTotals(rows), [rows]);

  const unitOf = useCallback((row: BookEntry) => row.extra.unit ?? unitLabel ?? '', [unitLabel]);
  const groups = useMemo(
    () => bookTotalsBy(rows, kind.fixedExtra?.unit !== undefined ? unitOf : undefined),
    [rows, kind.fixedExtra, unitOf],
  );

  useEffect(() => {
    if (!open) return;
    const el = rowRef.current?.querySelector<HTMLInputElement>(`[data-col="${open.focus}"]`);
    el?.focus();

    if (boundedBody) rowRef.current?.scrollIntoView?.({ block: 'nearest' });
    // Only when a different row opens: typing must not steal focus back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open?.id]);

  const openRow = useCallback(
    (row: BookEntry, col: Col) => {
      if (openRef.current?.id === row.id) return;
      setSaveError(null);
      setOpen({ id: row.id, draft: draftOf(row, pickColumn?.pickOf(row)?.key), focus: col });
    },
    [pickColumn],
  );
  const openNew = (col: Col) => {
    if (!canCreate || openRef.current?.id === NEW) return;
    setSaveError(null);
    setOpen({ id: NEW, draft: emptyDraft(defaultDate), focus: col });
  };

  const copyRow = useCallback(
    (row: BookEntry) => {
      if (!canCreate || saving || openRef.current?.id === NEW) return;
      setSaveError(null);
      setOpen({
        id: NEW,
        draft: { ...draftOf(row, pickColumn?.pickOf(row)?.key), recordDate: defaultDate },
        focus: 'description',
      });
    },
    [canCreate, saving, pickColumn, defaultDate],
  );

  const existingOf = (id: string) => rows.find((r) => r.id === id);

  const commit = useCallback(async () => {
    const cur = openRef.current;
    if (!cur || saving) return;
    const existing = cur.id === NEW ? undefined : existingOf(cur.id);
    const untouched = existing
      ? sameDraft(cur.draft, draftOf(existing, pickColumn?.pickOf(existing)?.key))
      : sameDraft(cur.draft, emptyDraft(defaultDate));
    if (untouched) {
      setOpen(null);
      return;
    }
    const v = validateBookDraft(cur.draft, kind.valueKind, {
      pickRequired: pickColumn?.required,
    });
    if (!v.ok) {
      setOpen({ ...cur, issue: v.issue, field: v.field });
      return;
    }
    const picked = pickColumn?.options(existing).find((o) => o.key === cur.draft.pick);
    const valid = picked ? { ...v.value, pickSnapshot: picked.snapshot } : v.value;
    setSaving(true);
    setSaveError(null);
    try {
      await queue(() => onSave(valid, existing));
      setOpen(null);
    } catch {
      setSaveError(tr('books.table.saveFailed'));
    } finally {
      setSaving(false);
    }
    // `rows` and `defaultDate` are read at the moment of leaving.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saving, rows, defaultDate, kind.valueKind, pickColumn, onSave, queue]);

  const askDelete = useCallback((row: BookEntry) => setToDelete(row), []);
  const confirmDelete = async () => {
    const row = toDelete;
    if (!row) return;
    setSaving(true);
    try {
      await queue(() => onDelete(row));
      setToDelete(null);
    } catch {
      setSaveError(tr('books.table.saveFailed'));
      setToDelete(null);
    } finally {
      setSaving(false);
    }
  };

  const onRowBlur = () => {
    setTimeout(() => {
      const el = rowRef.current;
      if (!el || el.contains(document.activeElement)) return;
      void commit();
    }, 0);
  };
  const onRowKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setSaveError(null);
      setOpen(null);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void commit();
    }
  };

  const setDraft = (patch: Partial<BookDraft>) =>
    setOpen((cur) =>
      cur ? { ...cur, draft: { ...cur.draft, ...patch }, issue: undefined, field: undefined } : cur,
    );

  const mark = (field: BookField) =>
    open?.field === field ? { borderColor: 'var(--mantine-color-red-6)' } : undefined;

  const whoWhen = (row: BookEntry) => {
    const created =
      row.createdAt !== undefined
        ? tr('books.table.whoWhen', {
            who: actorName(row.extra.createdBy),
            when: formatDateTime(row.createdAt),
          })
        : '';
    const edited =
      row.extra.updatedBy && row.updatedAt !== undefined
        ? tr('books.table.whoWhenEdited', {
            who: actorName(row.extra.updatedBy),
            when: formatDateTime(row.updatedAt),
          })
        : '';
    return [created, edited].filter(Boolean).join('\n');
  };

  const numInput = (col: 'inValue' | 'outValue') => (
    <GroupedNumberInput
      data-col={col}
      hideControls
      allowNegative={false}
      decimalScale={kind.valueKind === 'money' ? 0 : 3}
      value={open?.draft[col] ?? ''}
      onChange={(v) => setDraft({ [col]: v })}
      styles={{ input: { textAlign: 'right', ...mark(col) } }}
      size="xs"
    />
  );

  const editRow = open && (
    <Table.Tr ref={rowRef} onBlur={onRowBlur} onKeyDown={onRowKey} bg={OPEN_BG}>
      <Table.Td style={cellStyle}>
        <input
          data-col="recordDate"
          type="date"
          value={open.draft.recordDate}
          onChange={(e) => setDraft({ recordDate: e.currentTarget.value })}
          style={{ ...inputStyle, ...mark('recordDate') }}
        />
      </Table.Td>
      {pickColumn && (
        <Table.Td style={cellStyle}>
          <select
            data-col="pick"
            value={open.draft.pick ?? ''}
            onChange={(e) => setDraft({ pick: e.currentTarget.value || undefined })}
            style={{ ...inputStyle, ...mark('pick') }}
          >
            <option value="">{tr(pickColumn.placeholderKey)}</option>
            {pickColumn.options(open.id === NEW ? undefined : existingOf(open.id)).map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </Table.Td>
      )}
      <Table.Td style={cellStyle}>
        <input
          data-col="description"
          type="text"
          value={open.draft.description}
          onChange={(e) => setDraft({ description: e.currentTarget.value })}
          style={{ ...inputStyle, ...mark('description') }}
        />
      </Table.Td>
      <Table.Td style={numStyle}>{numInput('inValue')}</Table.Td>
      <Table.Td style={numStyle}>{numInput('outValue')}</Table.Td>
      <Table.Td style={cellStyle}>
        <input
          data-col="note"
          type="text"
          value={open.draft.note ?? ''}
          onChange={(e) => setDraft({ note: e.currentTarget.value })}
          style={inputStyle}
        />
      </Table.Td>
      {hasActions && <Table.Td />}
    </Table.Tr>
  );

  const colCount = 5 + (pickColumn ? 1 : 0) + (hasActions ? 1 : 0);
  const unit = unitLabel ? ` (${unitLabel})` : '';

  const amount = (n: number) => `${formatNumber(n)} đ`;

  const figure = (n: number, unitKey: string) =>
    kind.valueKind === 'money' ? amount(n) : `${formatNumber(n)}${unitKey ? ` ${unitKey}` : ''}`;
  const labelSpan = pickColumn ? 3 : 2;
  const headStyle = { textAlign: 'right', fontWeight: 500 } as const;

  return (
    <>
      {/* The range's figure that matters, in the book's colour, with the one
          primary action beside it (the odometer's "Ghi thanh toán" place). */}
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
        <Box>
          {kind.valueKind === 'money' && (
            <Text>
              {tr('books.table.rangeTotal')}: {tr(`${prefix}.balance`)}{' '}
              <Text span fw={700} c={bookBalanceColor(totals.balance)} style={TABULAR}>
                {amount(totals.balance)}
              </Text>
            </Text>
          )}
        </Box>
        <Group gap="xs">
          {toolbar?.(ordered)}
          {canCreate && (
            <Button
              size="xs"
              leftSection={<IconPlus size={14} />}
              onClick={() => openNew('description')}
            >
              {tr('books.table.addRow')}
            </Button>
          )}
        </Group>
      </Group>

      <Card
        withBorder
        radius="md"
        padding={0}
        data-loaded={loaded ? 'true' : undefined}
        style={boundedBody ? BOUNDED_CARD : undefined}
      >
        <Table verticalSpacing={6} horizontalSpacing="sm" fz="sm" highlightOnHover={canEdit}>
          <Table.Thead
            bg="var(--mantine-color-gray-0)"
            style={boundedBody ? PINNED_HEAD : undefined}
          >
            <Table.Tr>
              <Table.Th c="gray.7" fw={500}>
                <SortHeader
                  label={tr(`${prefix}.columns.date`)}
                  field="recordDate"
                  current={sort}
                  onChange={setSort}
                />
              </Table.Th>
              {pickColumn && (
                <Table.Th c="gray.7" fw={500}>
                  {tr(pickColumn.headerKey)}
                </Table.Th>
              )}
              <Table.Th c="gray.7" fw={500}>
                {tr(`${prefix}.columns.description`)}
              </Table.Th>
              <Table.Th c="gray.7" style={headStyle}>
                {tr(`${prefix}.columns.in`) + unit}
              </Table.Th>
              <Table.Th c="gray.7" style={headStyle}>
                {tr(`${prefix}.columns.out`) + unit}
              </Table.Th>
              <Table.Th c="gray.7" fw={500}>
                {tr(`${prefix}.columns.note`)}
              </Table.Th>
              {hasActions && <Table.Th w={40} />}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.length === 0 && !open && (
              <Table.Tr>
                <Table.Td colSpan={colCount}>
                  <Text c="dimmed" size="sm">
                    {tr(`${prefix}.empty`)}
                  </Text>
                </Table.Td>
              </Table.Tr>
            )}
            {ordered.map((row) =>
              open?.id === row.id ? (
                <Fragment key={row.id}>{editRow}</Fragment>
              ) : (
                <PlainRow
                  key={row.id}
                  row={row}
                  editable={canEdit}
                  actions={actions}
                  title={whoWhen(row)}
                  pickLabel={pickColumn ? (pickColumn.pickOf(row)?.label ?? '') : undefined}
                  unitSuffix={
                    row.extra.unit && row.extra.unit !== unitLabel ? ` ${row.extra.unit}` : ''
                  }
                  labels={actionLabels}
                  onOpen={openRow}
                  onCopy={copyRow}
                  onAskDelete={askDelete}
                />
              ),
            )}
            {open?.id === NEW && editRow}
          </Table.Tbody>
          <Table.Tfoot style={boundedBody ? PINNED_FOOT : undefined}>
            {groups.map((g) => (
              <Table.Tr key={g.key} bg="var(--mantine-color-gray-0)">
                <Table.Th colSpan={labelSpan}>
                  {tr('books.table.total')}
                  {groups.length > 1 && g.key ? ` (${g.key})` : ''}
                </Table.Th>
                <Table.Th style={{ ...headStyle, ...TABULAR }}>{formatNumber(g.inTotal)}</Table.Th>
                <Table.Th style={{ ...headStyle, ...TABULAR }}>{formatNumber(g.outTotal)}</Table.Th>
                <Table.Th
                  colSpan={hasActions ? 2 : 1}
                  c={bookBalanceColor(g.balance)}
                  style={TABULAR}
                >
                  {tr(`${prefix}.balance`)}: {figure(g.balance, g.key)}
                </Table.Th>
              </Table.Tr>
            ))}
          </Table.Tfoot>
        </Table>
      </Card>

      {/* Bounded: an empty line would hold the table short of the window's foot. */}
      {(!boundedBody || open?.issue || saveError) && (
        <Group mt="xs" gap="sm">
          {open?.issue && (
            <Text size="sm" c="red" role="alert">
              {tr(`books.table.issue.${open.issue}`)}
            </Text>
          )}
          {saveError && (
            <Text size="sm" c="red" role="alert">
              {saveError}
            </Text>
          )}
        </Group>
      )}

      <ConfirmModal
        opened={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => void confirmDelete()}
        title={tr('books.table.confirmDeleteTitle')}
        message={tr('books.table.confirmDelete')}
        confirmLabel={tr('books.table.delete')}
        loading={saving}
      />
    </>
  );
}
