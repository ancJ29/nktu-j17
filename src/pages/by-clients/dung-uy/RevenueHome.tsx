import {
  Alert,
  Box,
  Button,
  Container,
  Grid,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import { IconRefresh } from '@tabler/icons-react';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { device } from '@credo/base-ui/utils';
import {
  ORDER_TRUCK_TYPES,
  useOrderTruckTypeOptions,
} from '@/pages/transport-orders/useOrderTruckTypes';
import { formatMoney } from '@/pages/transport-orders/transportOrderPricing';
import { truckNameWithPlate, useTruckTypeOf } from '@/pages/transport-orders/truckDisplay';
import { useCustomerStore } from '@/stores/useCustomerStore';
import { useTruckAssetStore } from '@/stores/useTruckAssetStore';
import { isInDateRange } from '@/utils/listFilterDateRange';
import { rowListLink } from './reports/rowLinks';
import { lastMonths } from './reports/buildTransportRevenue';
import { buildTransportTrends, type Change } from './reports/buildTransportTrends';
import { CumulativeChart, RevenueByMonthChart } from './TrendCharts';
import { percent } from './reports/trendChartGeometry';
import { TrendTable } from './TrendTable';
import { useMonthRevenueOrders } from './useMonthRevenue';

const isMobile = device.isMobile;

const MONTHS_BACK = 12;

const NUMBERS: CSSProperties = { fontVariantNumeric: 'tabular-nums' };

function monthLabel(start: Date) {
  return `Tháng ${start.getMonth() + 1} · ${start.getFullYear()}`;
}

function ChangeLine({ change, unit }: { change: Change; unit: (n: number) => string }) {
  if (change.pct === null) {
    return (
      <Text size="xs" c="dimmed" mt={4} data-testid="change" style={NUMBERS}>
        —
      </Text>
    );
  }
  const rounded = Math.round(Math.abs(change.pct) * 10) / 10;
  const up = change.pct > 0 && rounded > 0;
  const down = change.pct < 0 && rounded > 0;
  return (
    <Text
      size="xs"
      fw={600}
      mt={4}
      data-testid="change"
      c={up ? 'green.8' : down ? 'red.8' : 'dimmed'}
      style={NUMBERS}
    >
      {up ? '▲' : down ? '▼' : '='} {rounded.toLocaleString('vi-VN')}%
      <Text span size="xs" c="dimmed" fw={400}>
        {' '}
        · {change.base !== null ? unit(change.base) : ''}
      </Text>
    </Text>
  );
}

function Card({
  id,
  label,
  value,
  raw,
  sub,
  change,
  baseLabel,
  unit,
  big,
}: {
  id: string;
  label: string;
  value: string;
  raw: number;
  sub?: string;
  change?: Change;
  baseLabel?: string;
  unit?: (n: number) => string;
  big?: boolean;
}) {
  return (
    <Paper withBorder radius="md" p="md" h="100%" data-testid={id} data-value={raw}>
      <Text size="xs" c="dimmed" fw={500}>
        {label}
      </Text>
      <Text fw={700} fz={big ? 30 : 18} lh={1.2} mt={4} style={NUMBERS}>
        {value}
      </Text>
      {change && unit && <ChangeLine change={change} unit={unit} />}
      {change && baseLabel && (
        <Text size="xs" c="dimmed">
          {baseLabel}
        </Text>
      )}
      {sub && (
        <Text size="xs" c="dimmed" mt={2}>
          {sub}
        </Text>
      )}
    </Paper>
  );
}

function LoadingBody() {
  return (
    <Stack gap="md" data-testid="revenue-loading">
      <Grid>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Skeleton h={110} radius="md" />
        </Grid.Col>
        {[0, 1, 2, 3].map((i) => (
          <Grid.Col key={i} span={{ base: 6, sm: 3, lg: 2 }}>
            <Skeleton h={110} radius="md" />
          </Grid.Col>
        ))}
      </Grid>
      <SimpleGrid cols={{ base: 1, xl: 2 }}>
        <Skeleton h={320} radius="md" />
        <Skeleton h={320} radius="md" />
      </SimpleGrid>
    </Stack>
  );
}

const money = (n: number) => `${formatMoney(Math.round(n))} đ`;

type BodyProps = {
  loading: boolean;
  mobile: boolean;
  tab: string;
  onTab: (tab: string) => void;

  empty: ReactNode;
  overview: ReactNode;
  customers: ReactNode;
  trucks: ReactNode;
  drivers: ReactNode;
};

function RevenueBody({
  loading,
  mobile,
  tab,
  onTab,
  empty,
  overview,
  customers,
  trucks,
  drivers,
}: BodyProps) {
  if (!mobile) {
    if (loading) return <LoadingBody />;
    return (
      <>
        {empty}
        {overview}
        {customers}
        {trucks}
        {drivers}
      </>
    );
  }
  const panel = (node: ReactNode, withEmpty = false) =>
    loading ? (
      <LoadingBody />
    ) : (
      <Stack gap="md">
        {withEmpty && empty}
        {node ?? (withEmpty ? null : empty)}
      </Stack>
    );
  return (
    <Tabs value={tab} onChange={(v) => v && onTab(v)} keepMounted={false}>
      <Tabs.List grow>
        <Tabs.Tab value="overview">Tổng quan</Tabs.Tab>
        <Tabs.Tab value="customers">Khách hàng</Tabs.Tab>
        <Tabs.Tab value="trucks">Xe</Tabs.Tab>
        <Tabs.Tab value="drivers">Tài xế</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="overview" pt="md">
        {panel(overview, true)}
      </Tabs.Panel>
      <Tabs.Panel value="customers" pt="md">
        {panel(customers)}
      </Tabs.Panel>
      <Tabs.Panel value="trucks" pt="md">
        {panel(trucks)}
      </Tabs.Panel>
      <Tabs.Panel value="drivers" pt="md">
        {panel(drivers)}
      </Tabs.Panel>
    </Tabs>
  );
}

export default function RevenueHome() {
  const months = useMemo(() => lastMonths(new Date(), MONTHS_BACK), []);
  const [month, setMonth] = useState(months[0].value);
  const monthStart = (months.find((m) => m.value === month) ?? months[0]).start;
  const { orders, loading, failed, reload } = useMonthRevenueOrders(monthStart);

  const customers = useCustomerStore((s) => s.items);
  const customersInit = useCustomerStore((s) => s.initialized);
  const loadCustomers = useCustomerStore((s) => s.loadAll);
  const trucks = useTruckAssetStore((s) => s.items);
  const trucksInit = useTruckAssetStore((s) => s.initialized);
  const loadTrucks = useTruckAssetStore((s) => s.loadAll);
  useEffect(() => {
    if (!customersInit) void loadCustomers();
    if (!trucksInit) void loadTrucks();
  }, [customersInit, loadCustomers, trucksInit, loadTrucks]);

  const customerNames = useMemo(
    () => new Map(customers.map((c) => [c.code, c.extra?.shortName || c.name])),
    [customers],
  );
  const truckNames = useMemo(
    () => new Map(trucks.map((t) => [t.id, truckNameWithPlate(t.name, t.extra?.plateNumber)])),
    [trucks],
  );
  const registerTypeOf = useTruckTypeOf();
  const typeOptions = useOrderTruckTypeOptions();

  const trends = useMemo(() => {
    if (!orders) return null;
    return buildTransportTrends(orders, {
      today: new Date(),
      selectedStart: monthStart,
      isInRange: (d, from, to) => isInDateRange(d, { from, to, preset: 'custom' }),
      customerLabel: (code) => customerNames.get(code),
      truckLabel: (id) => truckNames.get(id),
      registerTypeOf,
      allowedTypes: ORDER_TRUCK_TYPES,
    });
  }, [orders, monthStart, customerNames, truckNames, registerTypeOf]);

  const [tab, setTab] = useState<string>('overview');
  const cur = trends?.selected;
  const anyOrders = trends?.months.some((m) => m.kpis.orders > 0) ?? false;

  return (
    <Container size="xl" py={isMobile ? 'md' : 'xl'}>
      <Stack gap="md">
        <Group justify="space-between" align="flex-end" gap="md">
          <Box>
            <Title order={2}>Doanh thu</Title>
            <Text size="sm" c="dimmed">
              Theo “Ngày” của đơn · chưa gồm VAT và chi hộ · không tính đơn đã hủy
            </Text>
          </Box>
          <Group gap="xs" wrap="nowrap" w={isMobile ? '100%' : undefined}>
            <Select
              aria-label="Tháng"
              data={months.map((m) => ({ value: m.value, label: monthLabel(m.start) }))}
              value={month}
              onChange={(v) => v && setMonth(v)}
              allowDeselect={false}
              checkIconPosition="right"
              w={isMobile ? undefined : 180}
              style={isMobile ? { flex: 1 } : undefined}
            />
            <Button
              variant="light"
              leftSection={<IconRefresh size={16} />}
              loading={loading && !!trends}
              onClick={() => reload()}
            >
              Cập nhật
            </Button>
          </Group>
        </Group>

        {failed && (
          <Alert color="red" variant="light" title="Không tải được dữ liệu">
            <Group justify="space-between" align="center">
              <Text size="sm">Chưa lấy được các đơn của tháng này.</Text>
              <Button size="xs" variant="light" color="red" onClick={() => reload()}>
                Thử lại
              </Button>
            </Group>
          </Alert>
        )}

        {!failed && (
          <RevenueBody
            loading={!trends || !cur}
            mobile={isMobile}
            tab={tab}
            onTab={setTab}
            empty={
              cur && cur.kpis.orders === 0 ? (
                <Paper withBorder radius="md" p="xl">
                  <Text ta="center" c="dimmed">
                    Chưa có đơn nào trong tháng này.
                  </Text>
                </Paper>
              ) : null
            }
            overview={
              trends && cur && anyOrders ? (
                <>
                  {cur.kpis.orders > 0 && (
                    <Grid>
                      <Grid.Col span={{ base: 12, lg: 4 }}>
                        <Card
                          big
                          id="card-total"
                          label="Tổng doanh thu"
                          raw={cur.kpis.total}
                          value={`${formatMoney(cur.kpis.total)} đ`}
                          change={trends.compare.total}
                          baseLabel={trends.compare.baseLabel}
                          unit={money}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 6, sm: 3, lg: 2 }}>
                        <Card
                          id="card-done"
                          label="Đã hoàn thành"
                          raw={cur.revenue.doneRevenue}
                          value={`${formatMoney(cur.revenue.doneRevenue)} đ`}
                          sub={`${cur.revenue.doneOrders} đơn`}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 6, sm: 3, lg: 2 }}>
                        <Card
                          id="card-orders"
                          label="Số đơn"
                          raw={cur.kpis.orders}
                          value={String(cur.kpis.orders)}
                          change={trends.compare.orders}
                          baseLabel={trends.compare.baseLabel}
                          unit={(n) => `${n} đơn`}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 6, sm: 3, lg: 2 }}>
                        <Card
                          id="card-average"
                          label="Bình quân / đơn"
                          raw={cur.kpis.average ?? 0}
                          value={cur.kpis.average === null ? '—' : money(cur.kpis.average)}
                          change={trends.compare.average}
                          baseLabel={trends.compare.baseLabel}
                          unit={money}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 6, sm: 3, lg: 2 }}>
                        <Card
                          id="card-labor"
                          label="Lương chuyến"
                          raw={cur.kpis.labor}
                          value={`${formatMoney(cur.kpis.labor)} đ`}
                          sub={
                            cur.kpis.total > 0
                              ? `${percent(cur.kpis.labor / cur.kpis.total)} doanh thu`
                              : undefined
                          }
                        />
                      </Grid.Col>
                    </Grid>
                  )}
                  {cur.revenue.unpricedOrders > 0 && (
                    <Text size="xs" c="dimmed">
                      {cur.revenue.unpricedOrders} đơn chưa có phí dịch vụ nên chưa tính vào doanh
                      thu.
                    </Text>
                  )}
                  <SimpleGrid cols={{ base: 1, xl: 2 }} spacing="md">
                    <RevenueByMonthChart
                      months={trends.months}
                      allowedTypes={ORDER_TRUCK_TYPES}
                      typeOptions={typeOptions}
                    />
                    <CumulativeChart months={trends.months} />
                  </SimpleGrid>
                </>
              ) : null
            }
            customers={
              trends && anyOrders ? (
                <TrendTable
                  id="revenue-by-customer"
                  linkFor={(row) => rowListLink('customers', row.key, monthStart)}
                  title="Doanh thu theo khách hàng"
                  months={trends.months}
                  rows={trends.customers}
                  noLabel="Chưa có khách hàng"
                  countLabel="đơn"
                  withShare
                  footer={
                    trends.lostCustomers > 0
                      ? `${trends.lostCustomers} khách có đơn tháng trước nhưng chưa có đơn tháng này.`
                      : undefined
                  }
                />
              ) : null
            }
            trucks={
              trends && anyOrders ? (
                <TrendTable
                  id="revenue-by-truck"
                  linkFor={(row) => rowListLink('trucks', row.key, monthStart)}
                  title="Doanh thu theo xe"
                  months={trends.months}
                  rows={trends.trucks}
                  noLabel="Chưa có xe"
                  countLabel="đơn"
                  withShare
                  note={
                    trends.hasMultiTrip
                      ? 'Đơn nhiều chặng: doanh thu chia đều cho các chặng.'
                      : undefined
                  }
                />
              ) : null
            }
            drivers={
              trends && anyOrders ? (
                <TrendTable
                  id="pay-by-driver"
                  linkFor={(row) => rowListLink('drivers', row.key, monthStart)}
                  title="Lương chuyến theo tài xế"
                  months={trends.months}
                  rows={trends.drivers}
                  noLabel="Chưa có tài xế"
                  countLabel="chuyến"
                  withShare={false}
                />
              ) : null
            }
          />
        )}
      </Stack>
    </Container>
  );
}
