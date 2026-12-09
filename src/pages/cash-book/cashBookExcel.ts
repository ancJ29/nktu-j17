import * as XLSX from 'xlsx';
import type { BookEntry } from '@/types';
import { bookTotals, isVisibleBookRow } from '@/pages/books/bookModel';

export type CashBookExportLabels = {
  sheet: string;
  date: string;
  description: string;
  in: string;
  out: string;
  note: string;
  total: string;
  balance: string;
};

export type CashBookExportOptions = {
  range: { from: string; to: string };
  labels: CashBookExportLabels;
};

const dayLabel = (d: string) => d.split('-').reverse().join('/');

export function cashBookSheetRows(
  entries: readonly BookEntry[],
  labels: CashBookExportLabels,
): (string | number)[][] {
  const rows = entries.filter(isVisibleBookRow);
  const totals = bookTotals(rows);
  return [
    [labels.date, labels.description, labels.in, labels.out, labels.note],
    ...rows.map((r) => [
      dayLabel(r.recordDate),
      r.extra.description ?? '',
      r.extra.inValue ?? '',
      r.extra.outValue ?? '',
      r.extra.note ?? '',
    ]),
    [],
    [labels.total, '', totals.inTotal, totals.outTotal, ''],
    [labels.balance, '', totals.balance, '', ''],
  ];
}

export function exportCashBookToExcel(
  entries: readonly BookEntry[],
  { range, labels }: CashBookExportOptions,
): number {
  const aoa = cashBookSheetRows(entries, labels);
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  worksheet['!cols'] = [{ width: 12 }, { width: 48 }, { width: 16 }, { width: 16 }, { width: 32 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, labels.sheet.slice(0, 31));
  XLSX.writeFile(workbook, `chi-phi_${range.from}_${range.to}.xlsx`);
  return aoa.length - 4;
}
