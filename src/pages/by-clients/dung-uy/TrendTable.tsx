import { Box, Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { device } from '@credo/base-ui/utils';
import { formatMoney } from '@/pages/transport-orders/transportOrderPricing';
import { EXTERNAL_TRUCK_KEY } from './reports/buildTransportRevenue';
import type { MonthTrend, TrendRow } from './reports/buildTransportTrends';
import { percent } from './reports/trendChartGeometry';

const isMobile = device.isMobile;

const TOP_ROWS = 10;
const NUMBERS: CSSProperties = { fontVariantNumeric: 'tabular-nums' };
const NOWRAP: CSSProperties = { ...NUMBERS, whiteSpace: 'nowrap' };

const money = (v: number | null) => (v === null ? '—' : formatMoney(v));

function ShareBar({ share, scale }: { share: number; scale: number }) {
  return (
    <Box
      h={8}
      bg="var(--mantine-color-gray-1)"
      style={{ borderRadius: 4, overflow: 'hidden' }}
      aria-hidden
    >
      <Box
        h="100%"
        bg="var(--mantine-color-teal-6)"
        style={{ width: `${Math.max(share > 0 ? 3 : 0, (share / scale) * 100)}%`, borderRadius: 4 }}
      />
    </Box>
  );
}

function RowName({ row, fallback }: { row: TrendRow; fallback: string }) {
  const hired = row.key === EXTERNAL_TRUCK_KEY;
  const text = hired ? 'Xe ngoài' : (row.label ?? fallback);
  return (
    <Box miw={0}>
      <Text size="sm" fw={500} lineClamp={2} title={text}>
        {text}
      </Text>
      {hired && row.plates !== undefined && (
        <Text size="xs" c="dimmed">
          {row.plates} biển số
        </Text>
      )}
    </Box>
  );
}

function RowShell({
  to,
  children,
  style,
  ...data
}: {
  to: string | null;
  children: ReactNode;
  style: CSSProperties;
  [k: `data-${string}`]: unknown;
}) {
  const [hover, setHover] = useState(false);
  if (!to)
    return (
      <div {...data} style={style}>
        {children}
      </div>
    );
  return (
    <Link
      {...data}
      to={to}
      data-row-link
      style={{
        ...style,
        color: 'inherit',
        textDecoration: 'none',
        cursor: 'pointer',
        ...(hover ? { background: 'var(--mantine-color-teal-0)' } : {}),
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {children}
    </Link>
  );
}

export function TrendTable({
  id,
  title,
  months,
  rows,
  noLabel,
  countLabel,
  withShare,
  linkFor,
  note,
  footer,
}: {
  id: string;
  title: string;
  months: MonthTrend[];
  rows: TrendRow[];
  noLabel: string;

  countLabel: 'đơn' | 'chuyến';
  withShare: boolean;

  linkFor?: (row: TrendRow) => string | null;
  note?: string;
  footer?: string;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, TOP_ROWS);
  const scale = Math.max(0, ...rows.map((r) => r.share)) || 1;
  const columns = `minmax(0, 1fr) 72px repeat(2, 112px) 128px 56px 64px`;
  const last = months.length - 1;

  return (
    <Paper withBorder radius="md" p="md" data-testid={id}>
      <Stack gap="sm">
        <Title order={5}>{title}</Title>
        {!isMobile && (
          <Box
            style={{ display: 'grid', gridTemplateColumns: columns, columnGap: 12 }}
            c="dimmed"
            fz="xs"
          >
            <span />
            <span />
            {months.map((m, i) => (
              <span
                key={m.value}
                style={{ textAlign: 'right', fontWeight: i === last ? 700 : 400 }}
              >
                {m.axisLabel}
              </span>
            ))}
            <span style={{ textAlign: 'right' }}>{withShare ? 'Tỷ lệ' : ''}</span>
            <span style={{ textAlign: 'right' }}>
              {countLabel === 'đơn' ? 'Số đơn' : 'Số chuyến'}
            </span>
          </Box>
        )}
        {shown.map((row) =>
          isMobile ? (
            <RowShell
              key={row.key}
              to={linkFor?.(row) ?? null}
              data-revenue={row.values[last] ?? 0}
              style={{
                display: 'block',
                background: 'var(--mantine-color-gray-0)',
                borderRadius: 'var(--mantine-radius-sm)',
                padding: 'var(--mantine-spacing-xs)',
              }}
            >
              <Stack gap={6}>
                <Group justify="space-between" wrap="nowrap" gap="sm" align="flex-start">
                  <RowName row={row} fallback={noLabel} />
                  <Text size="sm" fw={700} style={NOWRAP}>
                    {money(row.values[last])}
                  </Text>
                </Group>
                <ShareBar share={row.share} scale={scale} />
                <Text size="xs" c="dimmed" style={NUMBERS}>
                  {months[last - 1].label} {money(row.values[last - 1])} · {months[last - 2].label}{' '}
                  {money(row.values[last - 2])}
                  {withShare ? ` · ${percent(row.share)}` : ''} · {row.count} {countLabel}
                </Text>
              </Stack>
            </RowShell>
          ) : (
            <RowShell
              key={row.key}
              to={linkFor?.(row) ?? null}
              data-revenue={row.values[last] ?? 0}
              style={{
                display: 'grid',
                gridTemplateColumns: columns,
                columnGap: 12,
                alignItems: 'center',
                padding: '2px 4px',
                borderRadius: 4,
              }}
            >
              <RowName row={row} fallback={noLabel} />
              <ShareBar share={row.share} scale={scale} />
              {row.values.map((v, i) => (
                <Text
                  key={months[i].value}
                  size="sm"
                  ta="right"
                  fw={i === last ? 700 : 400}
                  c={i === last ? undefined : 'dimmed'}
                  style={NOWRAP}
                >
                  {money(v)}
                </Text>
              ))}
              <Text size="sm" c="dimmed" ta="right" style={NUMBERS}>
                {withShare ? percent(row.share) : ''}
              </Text>
              <Text size="sm" c="dimmed" ta="right" style={NUMBERS}>
                {row.count}
              </Text>
            </RowShell>
          ),
        )}
        {rows.length > TOP_ROWS && (
          <Button variant="subtle" size="xs" onClick={() => setAll((v) => !v)}>
            {all ? 'Thu gọn' : `Xem tất cả (${rows.length})`}
          </Button>
        )}
        {note && (
          <Text size="xs" c="dimmed">
            {note}
          </Text>
        )}
        {footer && (
          <Text size="xs" c="dimmed">
            {footer}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}
