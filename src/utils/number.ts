export const LITRE_DECIMAL_SCALE = 3;

const MARKS = ((): { group: string; decimal: string } => {
  const parts = new Intl.NumberFormat().formatToParts(12345.6);
  const group = parts.find((part) => part.type === 'group')?.value ?? ',';
  const decimal = parts.find((part) => part.type === 'decimal')?.value ?? '.';

  return { group: group === decimal ? '' : group, decimal };
})();

export const NUMBER_MARKS: Readonly<{ group: string; decimal: string }> = MARKS;

export function formatNumber(number: unknown, defaultValue: string = '—'): string {
  const value = Number(number);
  if (Number.isNaN(value)) return defaultValue;
  return value.toLocaleString();
}

const LITRE_GROUP = '\u202f';

export function formatLitres(number: unknown, defaultValue: string = '—'): string {
  const value = Number(number);
  if (Number.isNaN(value)) return defaultValue;
  return new Intl.NumberFormat(undefined, {
    useGrouping: true,
    maximumFractionDigits: LITRE_DECIMAL_SCALE,
  })
    .formatToParts(value)
    .map((part) => (part.type === 'group' ? LITRE_GROUP : part.value))
    .join('');
}

export const LITRE_INPUT_PROPS = {
  min: 0,
  decimalScale: LITRE_DECIMAL_SCALE,
  suffix: ' L',
} as const;
