import * as XLSX from 'xlsx';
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
import type { TankMonthRow } from './FuelTankBlock';

export type FuelExportLabels = {
  sheet: string;

  summarySheet: string;
  title: string;

  monthLine: string;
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
  };

  summaryColumns: readonly string[];
  status: Record<FuelStatus, string>;
};

export type FuelExportInput = {
  month: string;

  rows: readonly FuelFill[];
  normOf: (row: FuelFill) => number | undefined;
  tankRows: readonly TankMonthRow[];
  outside: number;
  summaries: readonly TruckSummary[];
  labels: FuelExportLabels;
};

type Cell = string | number | null;
const dayLabel = (d: string) => d.split('-').reverse().join('/');
const blankIf = (n: number | undefined): Cell => (n === undefined ? '' : n);

export function fuelSheetRows(input: FuelExportInput): Cell[][] {
  const { labels: l, rows } = input;
  const block = l.tankBlock;
  const out: Cell[][] = [
    [
      '',
      block.tank,
      block.carriedIn,
      block.deliveries,
      block.out,
      block.adjustments,
      block.closing,
    ],
  ];
  for (const { tank, month } of input.tankRows) {
    out.push(
      month.state === 'open'
        ? [
            '',
            tank.name,
            month.carriedIn,
            month.deliveries,
            month.out,
            month.adjustments,
            month.closing,
          ]
        : ['', tank.name, month.state === 'notOpen' ? l.notOpen : l.noOpening],
    );
  }
  out.push(['', l.outsideFill, '', '', input.outside]);
  out.push([], [], [l.title], [l.monthLine], []);
  out.push([...l.columns]);
  rows.forEach((row, i) => {
    const fig = fillFigures(row, input.normOf(row));
    out.push([
      i + 1,
      dayLabel(String(row.recordDate)),
      fillDriver(row),
      fillPlate(row),
      fillLitres(row),
      blankIf(fillUnitPrice(row)),
      blankIf(fillAmount(row)),
      blankIf(fillOdometerBefore(row)),
      blankIf(fillOdometer(row)),

      fillOdometerBefore(row) === undefined ? '' : fig.kmRun,
      fillSource(row) === 'outside' ? l.outsidePlace : fillTankName(row),
      blankIf(fig.consumption),
      blankIf(input.normOf(row)),
      blankIf(fig.delta),
      fig.status ? l.status[fig.status] : '',
      fillNote(row),
    ]);
  });
  const t = fillTotals(rows);
  out.push([l.total, '', '', '', t.litres, '', t.amount, '', '', t.km]);
  return out;
}

export function fuelSummaryRows(input: FuelExportInput): Cell[][] {
  const { labels: l } = input;
  return [
    [...l.summaryColumns],
    ...input.summaries.map((s, i): Cell[] => [
      i + 1,
      s.driver ?? '',
      s.plate,
      blankIf(s.norm),
      blankIf(s.figure),
      blankIf(s.delta),
      s.status ? l.status[s.status] : '',
    ]),
  ];
}

export function buildFuelWorkbook(input: FuelExportInput): XLSX.WorkBook {
  const sheet = XLSX.utils.aoa_to_sheet(fuelSheetRows(input));
  const summary = XLSX.utils.aoa_to_sheet(fuelSummaryRows(input));

  const firstRow = fuelSheetRows(input).findIndex((r) => r[0] === input.labels.columns[0]);
  const lastRow = firstRow + input.rows.length + 1;
  for (let r = firstRow + 1; r <= lastRow; r++) {
    for (const [col, z] of [
      [4, '0.000'],
      [5, '#,##0'],
      [6, '#,##0'],
      [7, '#,##0'],
      [8, '#,##0'],
      [9, '#,##0'],
      [11, '0.00'],
      [12, '0.00'],
      [13, '0.00'],
    ] as const) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c: col })];
      if (cell && cell.t === 'n') cell.z = z;
    }
  }
  sheet['!cols'] = [6, 11, 24, 14, 11, 10, 14, 12, 12, 12, 12, 12, 10, 10, 12, 24].map((wch) => ({
    wch,
  }));
  summary['!cols'] = [6, 24, 14, 10, 14, 10, 12].map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, input.labels.sheet.slice(0, 31));
  XLSX.utils.book_append_sheet(wb, summary, input.labels.summarySheet.slice(0, 31));
  return wb;
}

export function exportFuelReportToExcel(input: FuelExportInput): number {
  XLSX.writeFile(buildFuelWorkbook(input), `do-dau_${input.month}.xlsx`);
  return input.rows.length;
}
