import type { DriverSheetExtra, DriverSheetRow } from '@/types';

export function sheetRow(
  id: string,
  recordDate: string,
  order: number,
  extra: Partial<DriverSheetExtra> = {},
): DriverSheetRow {
  return {
    id,
    version: '1',
    recordDate,
    extra: {
      order,
      truck: '',
      driver: '',
      customer: '',
      shipmentType: '',
      pickup: '',
      delivery: '',
      note: '',
      leave: false,
      createdBy: 'u1',
      ...extra,
    },
  };
}

export const SHEET_WEEK_DAY = '2026-12-23';
export const SHEET_WEEK_DAYS = [
  '2026-12-21',
  '2026-12-22',
  '2026-12-23',
  '2026-12-24',
  '2026-12-25',
  '2026-12-26',
  '2026-12-27',
] as const;

const A = { truck: '51A-111', driver: 'An' };
const B = { truck: '51B-222', driver: 'Bình' };
const C = { truck: '51C-333', driver: 'Cường' };
const job = {
  customer: 'Khách X',
  shipmentType: 'in' as const,
  pickup: 'Kho 1',
  delivery: 'Cảng 2',
};

export const sheetWeekRows: DriverSheetRow[] = [
  sheetRow('m1', '2026-12-21', 1, { ...B, ...job }),
  sheetRow('m2', '2026-12-21', 2, { ...A, ...job }),

  sheetRow('t1', '2026-12-22', 1, { ...A, ...job }),
  sheetRow('t2', '2026-12-22', 2, { ...A, ...job, shipmentType: 'out' }),
  sheetRow('t3', '2026-12-22', 3, { ...C, leave: true, note: 'Việc nhà' }),

  sheetRow('w1', '2026-12-23', 1, { ...A }),
  sheetRow('w2', '2026-12-23', 2, { ...B, ...job }),
  sheetRow('w3', '2026-12-23', 3, { ...C, ...job, isDeleted: true }),

  sheetRow('h1', '2026-12-24', 1, { ...C, ...job }),
  sheetRow('h2', '2026-12-24', 2, { ...C, leave: true }),

  sheetRow('s1', '2026-12-27', 1, { truck: '60X-999', driver: 'Thầu A', ...job, note: 'Thầu phụ' }),
];
