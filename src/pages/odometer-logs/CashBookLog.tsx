import { Button, Text, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmModal } from '@/components/ConfirmModal';
import { formatNumber } from '@/utils/number';
import { validateBookDraft } from '../books/bookModel';
import type { CashBookCandidate } from './cashBookFromOdometer';
import type { CashBookLink } from './useCashBookLink';

export function CashBookCell({
  link,
  candidate,
}: {
  readonly link: CashBookLink;
  readonly candidate: CashBookCandidate | undefined;
}) {
  const { t } = useTranslation();
  if (!candidate || !link.ready) return null;
  if (link.isLogged(candidate.key)) {
    return (
      <Text size="xs" c="teal.8" style={{ whiteSpace: 'nowrap' }}>
        {t('odometerLog.cashBook.logged')}
      </Text>
    );
  }
  if (!link.canWrite) return null;
  return (
    <Button size="compact-xs" variant="light" onClick={() => link.open(candidate)}>
      {t('odometerLog.cashBook.action')}
    </Button>
  );
}

export function CashBookConfirm({ link }: { readonly link: CashBookLink }) {
  return link.pending ? (
    <ConfirmForm key={link.pending.key} link={link} row={link.pending} />
  ) : null;
}

function ConfirmForm({
  link,
  row,
}: {
  readonly link: CashBookLink;
  readonly row: CashBookCandidate;
}) {
  const { t } = useTranslation();
  const [recordDate, setRecordDate] = useState(row.recordDate);
  const [description, setDescription] = useState(row.description);
  const valid = validateBookDraft({ recordDate, description, outValue: row.amount }, 'money').ok;
  return (
    <ConfirmModal
      opened
      onClose={link.close}
      onConfirm={() => void link.confirm(recordDate, description.trim())}
      title={t('odometerLog.cashBook.title')}
      message={t('odometerLog.cashBook.amount', { amount: formatNumber(row.amount) })}
      confirmLabel={t('odometerLog.cashBook.action')}
      confirmColor="primary"
      loading={link.saving}
      confirmDisabled={!valid}
    >
      {/* The book's own native date box. */}
      <TextInput
        type="date"
        label={t('books.cashBook.columns.date')}
        value={recordDate}
        onChange={(e) => setRecordDate(e.currentTarget.value)}
      />
      <TextInput
        label={t('odometerLog.cashBook.description')}
        value={description}
        onChange={(e) => setDescription(e.currentTarget.value)}
      />
    </ConfirmModal>
  );
}
