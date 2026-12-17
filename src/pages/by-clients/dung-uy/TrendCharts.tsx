import { Box, Paper, Text, Title } from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { truckTypeColor } from '@/pages/transport-orders/orderTruckTypes';
import { formatMoney } from '@/pages/transport-orders/transportOrderPricing';
import { OTHER_TYPE_KEY, type MonthTrend } from './reports/buildTransportTrends';
import {
  linePath,
  linearScale,
  nearestIndex,
  niceTicks,
  percent,
  shortMoney,
} from './reports/trendChartGeometry';

const NUMBERS: CSSProperties = { fontVariantNumeric: 'tabular-nums' };
const GRID = 'var(--mantine-color-default-border)';
const AXIS_TEXT = 'var(--mantine-color-dimmed)';
const INK = 'var(--mantine-color-text)';
const SURFACE = 'var(--mantine-color-body)';
const PRIMARY = 'var(--mantine-primary-color-filled)';
const OTHER_COLOR = 'var(--mantine-color-gray-5)';
const HEIGHT = 280;

export type TypeOption = { value: string; label: string };

function typeColor(key: string, allowed: readonly string[]): string {
  if (key === OTHER_TYPE_KEY) return OTHER_COLOR;
  const c = truckTypeColor(key, allowed);
  return c && c !== 'gray' ? c : OTHER_COLOR;
}

function Tip({
  x,
  y,
  width,
  children,
}: {
  x: number;
  y: number;
  width: number;
  children: ReactNode;
}) {
  const flip = x > width * 0.55;
  return (
    <Paper
      shadow="md"
      withBorder
      p="xs"
      radius="sm"
      style={{
        position: 'absolute',
        top: Math.max(0, y),
        left: flip ? undefined : x + 12,
        right: flip ? width - x + 12 : undefined,
        pointerEvents: 'none',
        zIndex: 5,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </Paper>
  );
}

function Frame({
  title,
  testId,
  legend,
  children,
}: {
  title: string;
  testId: string;
  legend?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Paper withBorder radius="md" p="md" h="100%" data-testid={testId}>
      <Title order={5}>{title}</Title>
      {legend}
      {children}
    </Paper>
  );
}

export function RevenueByMonthChart({
  months,
  allowedTypes,
  typeOptions,
}: {
  months: MonthTrend[];
  allowedTypes: readonly string[];
  typeOptions: readonly TypeOption[];
}) {
  const { ref, width } = useElementSize();
  const [hover, setHover] = useState<{ m: number; key: string; x: number; y: number } | null>(null);
  const split = allowedTypes.length > 0;
  const labelOf = (key: string) =>
    key === OTHER_TYPE_KEY ? 'Khác' : (typeOptions.find((o) => o.value === key)?.label ?? key);

  const w = Math.max(width, 240);
  const left = 48;
  const top = 30;
  const bottom = 30;
  const right = 8;
  const plotH = HEIGHT - top - bottom;
  const max = Math.max(0, ...months.map((m) => m.kpis.total));
  const ticks = niceTicks(max);
  const y = linearScale(0, ticks[ticks.length - 1], top + plotH, top);
  const band = (w - left - right) / months.length;
  const barW = Math.min(64, band * 0.55);
  const legendKeys = split
    ? [...allowedTypes, OTHER_TYPE_KEY].filter((k) =>
        months.some((m) => m.types.find((t) => t.key === k)?.amount),
      )
    : [];

  return (
    <Frame
      title="Doanh thu 3 tháng"
      testId="chart-months"
      legend={
        legendKeys.length > 0 ? (
          <Box mt={6} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px' }}>
            {legendKeys.map((k) => (
              <Text
                key={k}
                size="xs"
                c="dimmed"
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <span
                  aria-hidden
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    background: typeColor(k, allowedTypes),
                  }}
                />
                {labelOf(k)}
              </Text>
            ))}
          </Box>
        ) : null
      }
    >
      <div ref={ref} style={{ position: 'relative', width: '100%', height: HEIGHT }}>
        <svg
          width={w}
          height={HEIGHT}
          role="img"
          aria-label={`Doanh thu ${months.map((m) => `${m.label}: ${formatMoney(m.kpis.total)} đồng`).join(', ')}`}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={left} x2={w - right} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
              <text x={left - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill={AXIS_TEXT}>
                {shortMoney(t)}
              </text>
            </g>
          ))}
          {months.map((m, i) => {
            const cx = left + band * i + band / 2;
            const x0 = cx - barW / 2;
            const segs = split ? m.types : [{ key: 'all', amount: m.kpis.total }];
            const nonZero = segs.filter((s) => s.amount > 0);
            let acc = 0;
            return (
              <g key={m.value} data-testid={`bar-${m.value}`} data-total={m.kpis.total}>
                {nonZero.map((s, si) => {
                  const y1 = y(acc);
                  acc += s.amount;
                  const y0 = y(acc);
                  const h = Math.max(1, y1 - y0 - (si > 0 ? 2 : 0));
                  const active = hover?.m === i && hover.key === s.key;
                  return (
                    <rect
                      key={s.key}
                      data-type={s.key}
                      data-amount={s.amount}
                      x={x0}
                      y={y0}
                      width={barW}
                      height={h}
                      rx={si === nonZero.length - 1 ? 3 : 0}
                      fill={s.key === 'all' ? PRIMARY : typeColor(s.key, allowedTypes)}
                      opacity={hover && !active ? 0.55 : 1}
                      onPointerMove={(e) => {
                        const r = (
                          e.currentTarget.ownerSVGElement as SVGSVGElement
                        ).getBoundingClientRect();
                        setHover({ m: i, key: s.key, x: e.clientX - r.left, y: e.clientY - r.top });
                      }}
                      onClick={(e) => {
                        const r = (
                          e.currentTarget.ownerSVGElement as SVGSVGElement
                        ).getBoundingClientRect();
                        setHover({ m: i, key: s.key, x: e.clientX - r.left, y: e.clientY - r.top });
                      }}
                    />
                  );
                })}
                <text
                  data-testid={`bar-label-${m.value}`}
                  x={cx}
                  y={y(m.kpis.total) - 8}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill={INK}
                  style={NUMBERS}
                >
                  {formatMoney(m.kpis.total)}
                </text>
                <text x={cx} y={HEIGHT - 10} textAnchor="middle" fontSize={12} fill={AXIS_TEXT}>
                  {m.axisLabel}
                </text>
              </g>
            );
          })}
        </svg>
        {hover && (
          <Tip x={hover.x} y={hover.y - 52} width={w}>
            {(() => {
              const m = months[hover.m];
              const seg = (split ? m.types : [{ key: 'all', amount: m.kpis.total }]).find(
                (s) => s.key === hover.key,
              );
              const amount = seg?.amount ?? 0;
              return (
                <>
                  <Text size="sm" fw={700} style={NUMBERS}>
                    {formatMoney(amount)} đ
                  </Text>
                  <Text size="xs" c="dimmed">
                    {split ? labelOf(hover.key) : 'Doanh thu'} · {m.label} ·{' '}
                    {percent(m.kpis.total > 0 ? amount / m.kpis.total : 0)}
                  </Text>
                </>
              );
            })()}
          </Tip>
        )}
      </div>
    </Frame>
  );
}

const LINE_COLORS = [
  'var(--mantine-color-gray-4)',
  'var(--mantine-color-gray-6)',
  PRIMARY, // the selected month
];

export function CumulativeChart({ months }: { months: MonthTrend[] }) {
  const { ref, width } = useElementSize();
  const [day, setDay] = useState<number | null>(null);
  const w = Math.max(width, 240);
  const left = 48;
  const right = 34;
  const top = 14;
  const bottom = 30;
  const plotH = HEIGHT - top - bottom;
  const max = Math.max(0, ...months.map((m) => m.cumulative.at(-1) ?? 0));
  const ticks = niceTicks(max);
  const y = linearScale(0, ticks[ticks.length - 1], top + plotH, top);
  const x = linearScale(1, 31, left, w - right);
  const dayTicks = [1, 5, 10, 15, 20, 25, 31];

  const move = (clientX: number, svg: SVGSVGElement) => {
    const r = svg.getBoundingClientRect();
    setDay(nearestIndex(clientX - r.left, left, w - right, 31) + 1);
  };

  return (
    <Frame title="Cộng dồn trong tháng" testId="chart-cumulative">
      <div ref={ref} style={{ position: 'relative', width: '100%', height: HEIGHT, marginTop: 8 }}>
        <svg
          width={w}
          height={HEIGHT}
          role="img"
          aria-label={`Doanh thu cộng dồn theo ngày: ${months.map((m) => `${m.label} ${formatMoney(m.cumulative.at(-1) ?? 0)} đồng`).join(', ')}`}
          style={{ touchAction: 'pan-y' }}
          onPointerMove={(e) => move(e.clientX, e.currentTarget)}
          onPointerDown={(e) => move(e.clientX, e.currentTarget)}
          onPointerLeave={() => setDay(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={left} x2={w - right} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
              <text x={left - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill={AXIS_TEXT}>
                {shortMoney(t)}
              </text>
            </g>
          ))}
          {dayTicks.map((d) => (
            <text
              key={d}
              x={x(d)}
              y={HEIGHT - 10}
              textAnchor="middle"
              fontSize={11}
              fill={AXIS_TEXT}
            >
              {d}
            </text>
          ))}
          {day !== null && (
            <line
              x1={x(day)}
              x2={x(day)}
              y1={top}
              y2={top + plotH}
              stroke={AXIS_TEXT}
              strokeWidth={1}
            />
          )}
          {[...months].map((m, i) => {
            const pts = m.cumulative.map((v, d) => ({ x: x(d + 1), y: y(v) }));
            if (pts.length === 0) return null;
            const end = pts[pts.length - 1];
            const selected = i === months.length - 1;
            return (
              <g key={m.value} data-testid={`line-${m.value}`} data-end={m.cumulative.at(-1) ?? 0}>
                <path
                  d={linePath(pts)}
                  fill="none"
                  stroke={LINE_COLORS[i]}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <circle
                  cx={end.x}
                  cy={end.y}
                  r={4}
                  fill={LINE_COLORS[i]}
                  stroke={SURFACE}
                  strokeWidth={2}
                />
                <text
                  x={end.x + 8}
                  y={end.y + 4}
                  fontSize={11}
                  fontWeight={selected ? 700 : 500}
                  fill={INK}
                >
                  {m.label}
                </text>
                {day !== null && m.cumulative[day - 1] !== undefined && (
                  <circle
                    cx={x(day)}
                    cy={y(m.cumulative[day - 1])}
                    r={4}
                    fill={LINE_COLORS[i]}
                    stroke={SURFACE}
                    strokeWidth={2}
                  />
                )}
              </g>
            );
          })}
        </svg>
        {day !== null && (
          <Tip x={x(day)} y={top} width={w}>
            <Text size="xs" c="dimmed" mb={2}>
              Ngày {day}
            </Text>
            {[...months].reverse().map((m) => {
              const i = months.indexOf(m);
              const v = m.cumulative[day - 1];
              return (
                <Text
                  key={m.value}
                  size="sm"
                  style={{ ...NUMBERS, display: 'flex', alignItems: 'center', gap: 8 }}
                >
                  <span aria-hidden style={{ width: 12, height: 2, background: LINE_COLORS[i] }} />
                  <b>{v === undefined ? '—' : `${formatMoney(v)} đ`}</b>
                  <span style={{ color: AXIS_TEXT }}>{m.label}</span>
                </Text>
              );
            })}
          </Tip>
        )}
      </div>
    </Frame>
  );
}
