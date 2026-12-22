/**
 * The drivers' day board: for one Vietnam day, what each driver does, read from
 * the transport orders plus the entered leaves. Pure on purpose — the drivers,
 * the leaves and the label lookups come in as plain values, and the result
 * carries no words, so a screen language cannot change a row.
 *
 * It only reads: a job line is an order's leg, never a record of its own.
 */
import { isoToVnDateString } from '@/utils/dateTimeField';
import { isExternalTruck } from '@/pages/transport-orders/externalTruck';
import { multiDropPickup, stopLabel } from '@/pages/transport-orders/multiDrop';
import type { DriverLeaveRow, TransportOrder } from '@/types';

export type BoardDriver = {
  id: string;
  name: string;
  /** The linked truck, when the driver has one. */
  truckId?: string;
  /** Sort key and first line of the truck cell: the register's code. */
  truckCode?: string;
  truckPlate?: string;
};

export type BoardJob = {
  /** `orderId:legIndex`, unique on a day. */
  key: string;
  orderId: string;
  orderNumber: string;
  customer: string;
  shipmentType: string;
  pickup: string;
  delivery: string;
  /** Containers on the order; 0 = none to state. */
  containers: number;
  hired: boolean;
  /** The plate the leg was written with (a snapshot). */
  plate: string;
  /** The driver's name on the leg (the hauler's on a hired leg). */
  driverName: string;
};

export type BoardLeave = Pick<DriverLeaveRow, 'id' | 'fromDate' | 'toDate' | 'note'>;

export type BoardRow = {
  /** `fleet`: a listed driver. `unlisted`: a fleet leg whose driver is not listed. `hired`: a hired leg. */
  kind: 'fleet' | 'unlisted' | 'hired';
  key: string;
  driver?: BoardDriver;
  jobs: BoardJob[];
  leaves: BoardLeave[];
  /** `job`, `leave`, `free`, or `clash` (a leave and a job on the same day). */
  state: 'job' | 'leave' | 'free' | 'clash';
};

export type DayBoard = {
  rows: BoardRow[];
  counts: {
    drivers: number;
    working: number;
    onLeave: number;
    free: number;
    clash: number;
    hired: number;
  };
  /** Order rows that could not be placed (no readable date, no legs). */
  skipped: number;
};

export type DayBoardInput = {
  /** `YYYY-MM-DD`, Vietnam day. */
  day: string;
  orders: readonly TransportOrder[];
  drivers: readonly BoardDriver[];
  leaves: readonly DriverLeaveRow[];
  /** The register's short name, else name, for a customer code. */
  customerLabel: (code: string) => string | undefined;
  /** The label of a shipment-type value. */
  shipmentLabel: (value: string | undefined) => string;
};

/** A job's Ghi chú: "2 cont", "Thầu phụ", or both joined with "/"; the words are handed in. */
export function jobNote(
  job: BoardJob,
  words: { containers: (count: number) => string; hired: string },
): string {
  return [job.containers > 0 ? words.containers(job.containers) : '', job.hired ? words.hired : '']
    .filter(Boolean)
    .join('/');
}

/** The hour (Vietnam time) the working day is over and the board opens on tomorrow. */
export const WORKING_DAY_END_HOUR = 17;

const collator = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/**
 * Containers the order carries, as the sheet counts them: the numbers entered
 * (split on comma, semicolon, slash or space), else 1 when a container size is
 * set, else none.
 */
export function containerCount(o: TransportOrder): number {
  const numbers = text(o.containerNumber)
    .split(/[\s,;/]+/)
    .filter(Boolean).length;
  if (numbers > 0) return numbers;
  return text(o.truckingSize) || text(o.containerSize) ? 1 : 0;
}

type Leg = {
  index: number;
  date: unknown;
  departure: string;
  destination: string;
  truckId: string;
  plate: string;
  driverId: string;
  driverName: string;
};

/** The legs an order has: its trips when multi-trip, else the order itself as one leg. Unreadable trips are dropped. */
function legsOf(o: TransportOrder): Leg[] {
  if (o.isMultiTrip && Array.isArray(o.trips) && o.trips.length > 0) {
    return o.trips.flatMap((t, index) =>
      t && typeof t === 'object'
        ? [
            {
              index,
              date: t.date,
              departure: text(t.departure),
              destination: text(t.destination),
              truckId: text(t.truckId),
              plate: text(t.truckPlate),
              driverId: text(t.driverId),
              driverName: text(t.driverName),
            },
          ]
        : [],
    );
  }
  const md = o.extra?.multiDrop;
  const route = o.route;
  const pickup = md ? multiDropPickup(md) : text(route?.pickup);
  const drops = md
    ? (Array.isArray(md.stops) ? md.stops : []).map(stopLabel).join('; ')
    : [text(route?.stuffing), text(route?.dropoff)].filter(Boolean).join(' → ');
  return [
    {
      index: 0,
      date: o.entryDate,
      departure: pickup,
      destination: drops,
      truckId: text(o.truckId),
      plate: text(o.truckPlate),
      driverId: text(o.driverId),
      driverName: text(o.driverName),
    },
  ];
}

const jobOrder = (a: BoardJob, b: BoardJob) =>
  collator.compare(a.orderNumber, b.orderNumber) || collator.compare(a.key, b.key);

export function buildDayBoard(input: DayBoardInput): DayBoard {
  const { day } = input;
  const listed = new Map(input.drivers.map((d) => [d.id, d]));
  const jobsByDriver = new Map<string, BoardJob[]>();
  const unlisted: BoardRow[] = [];
  const hired: BoardRow[] = [];
  let skipped = 0;

  for (const o of input.orders) {
    if (!o || typeof o !== 'object' || o.extra?.isDeleted || o.extra?.cancellation) continue;
    let legs: Leg[];
    try {
      legs = legsOf(o);
    } catch {
      skipped += 1;
      continue;
    }
    const code = text(o.customerCode);
    const customer = (code && input.customerLabel(code)) || text(o.customerName) || code;
    let placed = false;
    for (const leg of legs) {
      const legDay = isoToVnDateString(leg.date as never);
      if (!legDay) continue;
      placed = true;
      if (legDay !== day) continue;
      const hiredLeg = isExternalTruck({ truckId: leg.truckId, truckPlate: leg.plate });
      const job: BoardJob = {
        key: `${o.id}:${leg.index}`,
        orderId: o.id,
        orderNumber: text(o.orderNumber),
        customer,
        shipmentType: input.shipmentLabel(text(o.shipmentType) || undefined),
        pickup: leg.departure,
        delivery: leg.destination,
        containers: containerCount(o),
        hired: hiredLeg,
        plate: leg.plate,
        driverName: leg.driverName,
      };
      if (hiredLeg) {
        hired.push({
          kind: 'hired',
          key: `hired:${job.key}`,
          jobs: [job],
          leaves: [],
          state: 'job',
        });
      } else if (listed.has(leg.driverId)) {
        const list = jobsByDriver.get(leg.driverId) ?? [];
        list.push(job);
        jobsByDriver.set(leg.driverId, list);
      } else {
        unlisted.push({
          kind: 'unlisted',
          key: `unlisted:${job.key}`,
          jobs: [job],
          leaves: [],
          state: 'job',
        });
      }
    }
    if (!placed) skipped += 1;
  }

  const leavesByDriver = new Map<string, BoardLeave[]>();
  for (const l of input.leaves) {
    if (!l || !listed.has(l.driverId)) continue;
    if (!l.fromDate || !l.toDate || l.fromDate > l.toDate) continue;
    if (day < l.fromDate || day > l.toDate) continue;
    const list = leavesByDriver.get(l.driverId) ?? [];
    list.push({ id: l.id, fromDate: l.fromDate, toDate: l.toDate, note: text(l.note) });
    leavesByDriver.set(l.driverId, list);
  }

  // Stable by the truck's code; a driver with no truck after the ones with one, by name.
  const drivers = [...input.drivers].sort((a, b) => {
    const ka = a.truckCode ?? '';
    const kb = b.truckCode ?? '';
    if (!!ka !== !!kb) return ka ? -1 : 1;
    return (
      collator.compare(ka, kb) || collator.compare(a.name, b.name) || collator.compare(a.id, b.id)
    );
  });

  const fleet: BoardRow[] = drivers.map((driver) => {
    const jobs = (jobsByDriver.get(driver.id) ?? []).sort(jobOrder);
    const leaves = leavesByDriver.get(driver.id) ?? [];
    const state: BoardRow['state'] =
      jobs.length > 0 && leaves.length > 0
        ? 'clash'
        : jobs.length > 0
          ? 'job'
          : leaves.length > 0
            ? 'leave'
            : 'free';
    return { kind: 'fleet', key: `driver:${driver.id}`, driver, jobs, leaves, state };
  });

  unlisted.sort((a, b) => jobOrder(a.jobs[0], b.jobs[0]));
  hired.sort(
    (a, b) =>
      collator.compare(a.jobs[0].driverName, b.jobs[0].driverName) ||
      jobOrder(a.jobs[0], b.jobs[0]),
  );

  const count = (state: BoardRow['state']) => fleet.filter((r) => r.state === state).length;
  return {
    rows: [...fleet, ...unlisted, ...hired],
    counts: {
      drivers: fleet.length,
      working: count('job') + count('clash'),
      onLeave: count('leave') + count('clash'),
      free: count('free'),
      clash: count('clash'),
      hired: hired.length,
    },
    skipped,
  };
}

/**
 * The day the board opens on: today, or tomorrow once the working day is over
 * (17:00 Vietnam time, when dispatch plans the next day). `now` is injected so a
 * test fixes the clock.
 */
export function defaultBoardDay(now: Date = new Date()): string {
  const vnNow = new Date(now.getTime() + 7 * 3600 * 1000);
  const hour = vnNow.getUTCHours();
  const base = hour >= WORKING_DAY_END_HOUR ? new Date(vnNow.getTime() + 24 * 3600 * 1000) : vnNow;
  return base.toISOString().slice(0, 10);
}

/** `day` moved by `delta` days, as `YYYY-MM-DD`; calendar arithmetic in UTC, no zone involved. */
export function shiftDay(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
