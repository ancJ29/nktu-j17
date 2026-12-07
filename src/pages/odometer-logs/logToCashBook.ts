import { EntityConflictError, isListVersionConflict } from '@/stores/createEntityStore';
import { cashBookBundle } from '@/stores/useBookStores';
import type { BookEntry } from '@/types';
import { buildBookWrite, monthKeyOf } from '../books/bookModel';
import { bookKeys, isInBook, type CashBookCandidate } from './cashBookFromOdometer';

export const loadCashBookMonth = (month: string): Promise<BookEntry[]> =>
  cashBookBundle.loadPartition(month);

export type CashBookLogResult = 'written' | 'taken' | 'conflict';

let queue: Promise<unknown> = Promise.resolve();

export function logToCashBook(
  row: CashBookCandidate,

  originDate: string,
  actor: string,
): Promise<CashBookLogResult> {
  const job = async (): Promise<CashBookLogResult> => {
    const month = monthKeyOf(row.recordDate);
    const origin = monthKeyOf(originDate);
    const { recordDate, extra } = buildBookWrite(
      { recordDate: row.recordDate, description: row.description, outValue: row.amount },
      { actor, fixedExtra: { sourceKey: row.key } },
    );
    for (let attempt = 1; attempt <= 2; attempt++) {
      const rows = origin === month ? [] : await loadCashBookMonth(origin);
      rows.push(...(await loadCashBookMonth(month)));
      if (isInBook(row.key, new Set(bookKeys(rows)))) return 'taken';
      try {
        await cashBookBundle.createSafely({
          item: { recordDate, extra },
          partitionKey: month,

          retryListConflict: false,
        });
        return 'written';
      } catch (err) {
        if (!isListVersionConflict(err) && !(err instanceof EntityConflictError)) throw err;
      }
    }
    return 'conflict';
  };
  const next = queue.then(job, job);
  queue = next.catch(() => undefined);
  return next;
}
