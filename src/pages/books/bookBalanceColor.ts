export function bookBalanceColor(value: number): string | undefined {
  if (value < 0) return 'red.8';
  if (value > 0) return 'blue.8';
  return undefined;
}
