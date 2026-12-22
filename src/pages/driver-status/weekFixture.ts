import type { DriverLeaveRow, TransportOrder } from '@/types';
import type { BoardDriver } from './buildDayBoard';

export const WEEK_DAY = '2026-12-23';
export const WEEK_DAYS = [
  '2026-12-21',
  '2026-12-22',
  '2026-12-23',
  '2026-12-24',
  '2026-12-25',
  '2026-12-26',
  '2026-12-27',
];

export const weekDrivers: BoardDriver[] = [
  { id: 'e1', name: 'Driver A', truckId: 't1', truckCode: 'TRK-001', truckPlate: '51C-1' },
  { id: 'e2', name: 'Driver B', truckId: 't2', truckCode: 'TRK-002', truckPlate: '51C-2' },
  { id: 'e3', name: 'Driver C', truckId: 't3', truckCode: 'TRK-003', truckPlate: '51C-3' },
  { id: 'e4', name: 'Driver D' },
];

const at = (day: string) => `${day}T02:00:00.000Z`;

function order(id: string, day: string, over: Record<string, unknown> = {}): TransportOrder {
  return {
    id,
    orderNumber: id.toUpperCase(),
    entryDate: at(day),
    truckId: 't1',
    truckPlate: '51C-1',
    driverId: 'e1',
    driverName: 'Driver A',
    containerNumber: '',
    shipmentType: 'import',
    route: { pickup: 'Port', stuffing: '', dropoff: 'Depot' },
    customerCode: 'K1',
    customerName: 'Customer snapshot',
    extra: {},
    ...over,
  } as unknown as TransportOrder;
}

const trip = (day: string, from: string, to: string) => ({
  departure: from,
  destination: to,
  date: at(day),
  truckId: 't1',
  truckPlate: '51C-1',
  driverId: 'e1',
  driverName: 'Driver A',
  laborCost: 0,
});

export const weekOrders: TransportOrder[] = [
  order('a1', '2026-12-21', { containerNumber: 'ABCU1234567' }),
  order('a2', '2026-12-23', {
    isMultiTrip: true,
    trips: [trip('2026-12-23', 'Depot', 'Port'), trip('2026-12-23', 'Port', 'Pier')],
  }),

  order('c1', '2026-12-25', {
    truckId: 't3',
    truckPlate: '51C-3',
    driverId: 'e3',
    driverName: 'Driver C',
    shipmentType: 'export',
  }),

  order('h1', '2026-12-24', {
    truckId: '',
    truckPlate: '60C-1',
    driverId: '',
    driverName: 'Hauler X',
  }),
  order('h2', '2026-12-24', {
    truckId: '',
    truckPlate: '60C-2',
    driverId: '',
    driverName: 'Hauler Y',
  }),
  order('h3', '2026-12-27', {
    truckId: '',
    truckPlate: '60C-1',
    driverId: '',
    driverName: 'Hauler X',
  }),
  order('x1', '2026-12-22', { extra: { cancellation: { reason: 'x' } } }),

  order('u1', '2026-12-22', { driverId: 'gone', driverName: 'Driver Gone', truckPlate: '51C-9' }),
];

export const weekLeaves: DriverLeaveRow[] = [
  {
    id: 'l1',
    version: '1',
    driverId: 'e2',
    driverName: 'Driver B',
    fromDate: '2026-12-22',
    toDate: '2026-12-24',
    note: 'Family',
  },
  {
    id: 'l2',
    version: '1',
    driverId: 'e3',
    driverName: 'Driver C',
    fromDate: '2026-12-25',
    toDate: '2026-12-26',
    note: '',
  },
] as DriverLeaveRow[];

export const customerLabel = (c: string) => (c === 'K1' ? 'Short K1' : undefined);
export const shipmentLabel = (v: string | undefined) =>
  v === 'import' ? 'Nhập' : v === 'export' ? 'Xuất' : (v ?? '');
