import * as XLSX from 'xlsx';
import { cashBookPresetRange, type CashBookRange } from '@/pages/cash-book/cashBookRange';
import type { FuelFill } from '@/types/fuel-report';
import {
  fillAmount,
  fillDriver,
  fillFigures,
  fillLitres,
  fillNote,
  fillOdometer,
  fillOdometerBefore,
  fillPlate,
  fillSource,
  fillTankName,
  fillTotals,
  fillUnitPrice,
  type FuelStatus,
  type TruckSummary,
} from './fuelReportModel';
import type { TankPeriodRow } from './FuelTankBlock';

export function monthOfRange({ from, to }: CashBookRange): string | undefined {
  const whole = cashBookPresetRange('thisMonth', from);
  return whole.from === from && whole.to === to ? from.slice(0, 7) : undefined;
}

export type FuelExportLabels = {
  sheet: string;

  summarySheet: string;
  title: string;

  periodLine: string;
  total: string;
  outsideFill: string;
  outsidePlace: string;
  notOpen: string;
  noOpening: string;

  columns: readonly string[];
  tankBlock: {
    tank: string;
    carriedIn: string;
    deliveries: string;
    out: string;
    adjustments: string;
    closing: string;

    sum: string;
  };

  summaryColumns: readonly string[];

  summaryTitle: string;
  status: Record<FuelStatus, string>;
};

export type FuelExportInput = {
  range: CashBookRange;

  rows: readonly FuelFill[];
  normOf: (row: FuelFill) => number | undefined;
  tankRows: readonly TankPeriodRow[];
  outside: number;
  summaries: readonly TruckSummary[];
  labels: FuelExportLabels;
};

type Cell = string | number | { f: string; v: number; z?: string } | null | undefined;

const LITRES_Z = '_(* #,##0.000_);_(* \\(#,##0.000\\);_(* "-"??_);_(@_)';
const MONEY_Z = '#,##0';
const TOTAL_Z = '_(* #,##0_);_(* \\(#,##0\\);_(* "-"??_);_(@_)';
const FIGURE_Z = '0.00';
const DELTA_Z = '_(* #,##0.00_);_(* \\(#,##0.00\\);_(* "-"??_);_(@_)';
const DATE_Z = 'm/d/yy';
const BLOCK_Z = '#,##0.000';
const COLUMN_WIDTHS = [
  3.83, 8.5, 17.33, 9.5, 10.17, 11.17, 13.5, 11.83, 12.33, 12.33, 12.33, 12.33, 12.33, 12.33, 9.83,
  31,
];

const BLOCK_COL = 7;
const FIRST_HEADER_ROW = 8;
const TITLE_COL = 3;

const blankIf = (n: number | undefined): Cell => (n === undefined ? undefined : n);

export const isoToExcelDay = (iso: string): number => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d) / 86_400_000 + 25569;
};

type Placed = { r: number; c: number; cell: Cell; z?: string };

function sheetCells(input: FuelExportInput): { cells: Placed[]; header: number; last: number } {
  const { labels: l, rows } = input;
  const block = l.tankBlock;
  const cells: Placed[] = [];
  const put = (r: number, c: number, cell: Cell, z?: string) => {
    if (cell === undefined || cell === '' || cell === null) return;
    cells.push({ r, c, cell, ...(z && { z }) });
  };

  [
    block.tank,
    block.carriedIn,
    block.deliveries,
    block.out,
    block.adjustments,
    block.closing,
  ].forEach((h, i) => put(0, BLOCK_COL + i, h));
  let r = 1;
  const sum = [0, 0, 0, 0, 0];
  let anyOpen = false;
  for (const { tank, period } of input.tankRows) {
    put(r, BLOCK_COL, tank.name);
    if (period.state === 'open') {
      const figures = [
        period.carriedIn,
        period.deliveries,
        period.out,
        period.adjustments,
        period.closing,
      ];
      figures.forEach((v, i) => {
        put(r, BLOCK_COL + 1 + i, v, BLOCK_Z);
        sum[i] = (sum[i] ?? 0) + v;
      });
      anyOpen = true;
    } else {
      put(r, BLOCK_COL + 1, period.state === 'notOpen' ? l.notOpen : l.noOpening);
    }
    r += 1;
  }
  if (input.tankRows.length > 0) {
    put(r, BLOCK_COL, block.sum);
    if (anyOpen) sum.forEach((v, i) => put(r, BLOCK_COL + 1 + i, Number(v.toFixed(3)), BLOCK_Z));
    r += 1;
  }
  put(r, BLOCK_COL, l.outsideFill);
  put(r, BLOCK_COL + 3, input.outside, BLOCK_Z);
  const header = Math.max(FIRST_HEADER_ROW, r + 2);
  put(header - 3, TITLE_COL, l.title);
  put(header - 2, TITLE_COL, l.periodLine);
  l.columns.forEach((h, i) => put(header, i, h));
  const first = header + 1;
  const col = (c: number) => XLSX.utils.encode_col(c);
  rows.forEach((row, i) => {
    const at = first + i;
    const fig = fillFigures(row, input.normOf(row));
    const takeover = fillOdometerBefore(row) === undefined;

    put(at, 0, { f: `SUBTOTAL(3,$B$${first + 1}:B${at + 1})`, v: i + 1 });
    put(at, 1, isoToExcelDay(String(row.recordDate)), DATE_Z);
    put(at, 2, fillDriver(row));
    put(at, 3, fillPlate(row));
    put(at, 4, fillLitres(row), LITRES_Z);
    put(at, 5, blankIf(fillUnitPrice(row)), MONEY_Z);
    put(at, 6, blankIf(fillAmount(row)), MONEY_Z);
    put(at, 7, blankIf(fillOdometerBefore(row)), MONEY_Z);
    put(at, 8, blankIf(fillOdometer(row)), MONEY_Z);

    put(at, 9, takeover ? undefined : fig.kmRun, MONEY_Z);
    put(at, 10, fillSource(row) === 'outside' ? l.outsidePlace : fillTankName(row));
    put(at, 11, blankIf(fig.consumption), FIGURE_Z);
    put(at, 12, blankIf(input.normOf(row)), FIGURE_Z);
    put(at, 13, blankIf(fig.delta), DELTA_Z);
    put(at, 14, fig.status ? l.status[fig.status] : '');
    put(at, 15, fillNote(row));
  });
  const last = first + rows.length - 1;
  const total = last + 1;
  const t = fillTotals(rows);
  put(total, 0, l.total);
  const subtotal = (c: number, v: number) =>
    rows.length > 0 ? { f: `SUBTOTAL(9,${col(c)}${first + 1}:${col(c)}${last + 1})`, v } : v;
  put(total, 4, subtotal(4, t.litres), TOTAL_Z);
  put(total, 6, subtotal(6, t.amount), TOTAL_Z);
  put(total, 9, subtotal(9, t.km), TOTAL_Z);
  return { cells, header, last };
}

function buildFuelSheet(input: FuelExportInput): XLSX.WorkSheet {
  const { cells, header, last } = sheetCells(input);
  const ws: XLSX.WorkSheet = {};
  let maxR = 0;
  let maxC = 0;
  for (const { r, c, cell, z } of cells) {
    const addr = XLSX.utils.encode_cell({ r, c });
    if (typeof cell === 'string') ws[addr] = { t: 's', v: cell };
    else if (typeof cell === 'number') ws[addr] = { t: 'n', v: cell, ...(z && { z }) };
    else if (cell) ws[addr] = { t: 'n', v: cell.v, f: cell.f, ...(z && { z }) };
    maxR = Math.max(maxR, r);
    maxC = Math.max(maxC, c);
  }
  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: maxR, c: Math.max(maxC, 15) },
  });
  ws['!cols'] = COLUMN_WIDTHS.map((wch) => ({ wch }));

  ws['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: header, c: 0 },
      e: { r: Math.max(last, header), c: 15 },
    }),
  };
  return ws;
}

const SUMMARY_WIDTHS = [
  5.17, 19.92, 9.25, 8.25, 9.58, 9.58, 9.58, 11.17, 11.17, 11.17, 11.17, 8.25,
];
const MONTH_Z = 'mm/yyyy';

function buildSummarySheet(input: FuelExportInput): XLSX.WorkSheet {
  const { labels: l } = input;
  const [stt, driver, plate, norm, , delta, status] = l.summaryColumns;
  const ws: XLSX.WorkSheet = {};
  const put = (r: number, c: number, v: string | number | undefined, z?: string) => {
    if (v === undefined || v === '') return;
    const addr = XLSX.utils.encode_cell({ r, c });
    ws[addr] = typeof v === 'string' ? { t: 's', v } : { t: 'n', v, ...(z && { z }) };
  };
  put(1, 0, stt);
  put(1, 1, driver);
  put(1, 2, plate);
  put(1, 3, norm);
  put(1, 4, l.summaryTitle);
  const month = monthOfRange(input.range);
  if (month) put(2, 4, isoToExcelDay(`${month}-01`), MONTH_Z);
  else put(2, 4, l.periodLine);
  put(2, 5, delta);
  put(2, 6, status);
  input.summaries.forEach((s, i) => {
    const r = 3 + i;
    put(r, 0, i + 1);
    put(r, 1, s.driver);
    put(r, 2, s.plate);
    put(r, 3, s.norm, FIGURE_Z);
    put(r, 4, s.figure, FIGURE_Z);
    put(r, 5, s.delta, FIGURE_Z);
    put(r, 6, s.status ? l.status[s.status] : undefined);
  });
  const last = Math.max(3, 2 + input.summaries.length);
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 1, c: 0 }, e: { r: last, c: 10 } });
  ws['!merges'] = [
    { s: { r: 1, c: 4 }, e: { r: 1, c: 10 } },
    { s: { r: 1, c: 3 }, e: { r: 2, c: 3 } },
    { s: { r: 1, c: 2 }, e: { r: 2, c: 2 } },
    { s: { r: 1, c: 0 }, e: { r: 2, c: 0 } },
    { s: { r: 1, c: 1 }, e: { r: 2, c: 1 } },
  ];
  ws['!cols'] = SUMMARY_WIDTHS.map((wch) => ({ wch }));
  ws['!autofilter'] = {
    ref: XLSX.utils.encode_range({ s: { r: 2, c: 0 }, e: { r: last, c: 10 } }),
  };
  return ws;
}

export function buildFuelWorkbook(input: FuelExportInput): XLSX.WorkBook {
  const sheet = buildFuelSheet(input);
  const summary = buildSummarySheet(input);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, input.labels.sheet.slice(0, 31));
  XLSX.utils.book_append_sheet(wb, summary, input.labels.summarySheet.slice(0, 31));
  return wb;
}

export function fuelFileName(range: CashBookRange): string {
  return `do-dau_${monthOfRange(range) ?? `${range.from}_${range.to}`}.xlsx`;
}

export function exportFuelReportToExcel(input: FuelExportInput): number {
  XLSX.writeFile(buildFuelWorkbook(input), fuelFileName(input.range));
  return input.rows.length;
}
