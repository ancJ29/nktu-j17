import { monthKeyOf } from '@/pages/books/bookModel';

export type CashBookRange = { from: string; to: string };

export type CashBookPreset = 'thisWeek' | 'thisMonth' | 'lastMonth';

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const utc = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
};

export function cashBookPresetRange(preset: CashBookPreset, today: string): CashBookRange {
  const t = utc(today);
  const y = t.getUTCFullYear();
  const m = t.getUTCMonth();
  if (preset === 'thisWeek') {
    const back = (t.getUTCDay() + 6) % 7;
    return {
      from: ymd(new Date(Date.UTC(y, m, t.getUTCDate() - back))),
      to: ymd(new Date(Date.UTC(y, m, t.getUTCDate() - back + 6))),
    };
  }
  const shift = preset === 'lastMonth' ? -1 : 0;
  return {
    from: ymd(new Date(Date.UTC(y, m + shift, 1))),
    to: ymd(new Date(Date.UTC(y, m + shift + 1, 0))),
  };
}

export function monthKeysOfRange({ from, to }: CashBookRange): string[] {
  const keys: string[] = [];
  const last = monthKeyOf(to);
  let [y, m] = monthKeyOf(from).split('-').map(Number) as [number, number];
  for (let key = monthKeyOf(from); key <= last;) {
    keys.push(key);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    key = `${y}-${String(m).padStart(2, '0')}`;
  }
  return keys;
}

export const inRange = (day: string, { from, to }: CashBookRange): boolean =>
  day >= from && day <= to;
