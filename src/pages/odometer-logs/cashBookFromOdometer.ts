import type { BookEntry, OdometerLog } from '@/types';
import { isoToVnDateString } from '@/utils/dateTimeField';
import { isVisibleBookRow, monthKeyOf } from '../books/bookModel';
import { readMethod, type PaybackLine } from './fuelLedgerModel';
import { otherCostsTotal, readEmployeeId, readFuelCost } from './odometerLogModel';

export type CashBookCandidate = {
  key: string;
  recordDate: string;
  amount: number;
  description: string;
};

export type Words = (key: string, options?: Record<string, unknown>) => string;

const COST = 'odo:';
const WHOLE_DAY = ':day';

export function costKey(employeeId: string, day: string, part: 'day' | 'fuel' | number): string {
  return `${COST}${employeeId}:${day}:${typeof part === 'number' ? `other-${part}` : part}`;
}

export const paymentKey = (paymentId: string) => `odo-pay:${paymentId}`;

export function bookKeys(rows: readonly BookEntry[]): string[] {
  return rows.flatMap((r) =>
    isVisibleBookRow(r) && r.extra?.sourceKey ? [r.extra.sourceKey] : [],
  );
}

export function isInBook(key: string, inBook: ReadonlySet<string>): boolean {
  if (inBook.has(key)) return true;
  if (!key.startsWith(COST)) return false;
  const day = key.slice(0, key.lastIndexOf(':'));
  if (!key.endsWith(WHOLE_DAY)) return inBook.has(`${day}${WHOLE_DAY}`);
  return [...inBook].some((other) => other.startsWith(`${day}:`));
}

const dayMonth = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

export function dayCandidate(
  log: OdometerLog,
  name: string,
  t: Words,
): CashBookCandidate | undefined {
  const employeeId = readEmployeeId(log);
  const amount = (readFuelCost(log) ?? 0) + otherCostsTotal(log);
  if (!employeeId || amount <= 0) return undefined;
  return {
    key: costKey(employeeId, log.recordDate, 'day'),
    recordDate: log.recordDate,
    amount,
    description: t('odometerLog.cashBook.descDay', { name, date: dayMonth(log.recordDate) }),
  };
}

export function lineCandidate(
  employeeId: string,
  lines: readonly PaybackLine[],
  index: number,
  name: string,
  t: Words,
): CashBookCandidate | undefined {
  const line = lines[index];
  if (!line || line.kind === 'carry' || line.amount <= 0) return undefined;
  const { amount } = line;
  if (line.kind === 'payment') {
    const { payment } = line;
    return {
      key: paymentKey(payment.id),
      recordDate:
        isoToVnDateString(new Date(payment.createdAt).toISOString()) ?? payment.recordDate,
      amount,
      description: t(
        readMethod(payment) === 'advance'
          ? 'odometerLog.cashBook.descAdvance'
          : 'odometerLog.cashBook.descPayment',
        { name },
      ),
    };
  }
  if (line.kind === 'fuel') {
    return {
      key: costKey(employeeId, line.date, 'fuel'),
      recordDate: line.date,
      amount,
      description: t('odometerLog.cashBook.descFuel', { name }),
    };
  }

  const place = lines
    .slice(0, index)
    .filter((l) => l.kind === 'other' && l.date === line.date).length;
  return {
    key: costKey(employeeId, line.date, place),
    recordDate: line.date,
    amount,
    description: t('odometerLog.cashBook.descOther', {
      content: line.content || t('odometerLog.home.otherCostUnnamed'),
      name,
    }),
  };
}

export function monthsToRead(since: string, today: string): string[] {
  const months: string[] = [];
  const last = monthKeyOf(today);
  let [year, month] = monthKeyOf(since).split('-').map(Number) as [number, number];
  for (let key = monthKeyOf(since); key <= last;) {
    months.push(key);
    month += 1;
    if (month > 12) [year, month] = [year + 1, 1];
    key = `${year}-${String(month).padStart(2, '0')}`;
  }
  return months;
}
