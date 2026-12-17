export function shortMoney(n: number): string {
  const abs = Math.abs(n);
  const f = (v: number) => v.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
  if (abs >= 1e9) return `${f(n / 1e9)} tỷ`;
  if (abs >= 1e6) return `${f(n / 1e6)} tr`;
  if (abs >= 1e3) return `${f(n / 1e3)} k`;
  return f(n);
}

export function niceTicks(max: number, target = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / pow;
  const step = (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * pow;
  const top = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v));
  return ticks;
}

export function linearScale(d0: number, d1: number, r0: number, r1: number) {
  const span = d1 - d0;
  return (v: number) => (span === 0 ? r0 : r0 + ((v - d0) / span) * (r1 - r0));
}

export function linePath(points: readonly { x: number; y: number }[]): string {
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
}

export function nearestIndex(x: number, x0: number, x1: number, count: number): number {
  if (count <= 1 || x1 === x0) return 0;
  const i = Math.round(((x - x0) / (x1 - x0)) * (count - 1));
  return Math.min(count - 1, Math.max(0, i));
}

export const percent = (share: number) =>
  `${(share * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
