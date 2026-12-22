import * as XLSX from 'xlsx';
import { jobNote, type BoardRow, type DayBoard } from './buildDayBoard';

export type DriverStatusExportLabels = {
  columns: readonly string[];
  leave: string;
  free: string;
  hired: string;
  containers: (count: number) => string;
};

type Cell = string | number | null;

const FIRST_JOB_COL = 4;
const LAST_JOB_COL = 8;

const dayLabel = (d: string) => d.split('-').reverse().join('-');

export function excelSerial(day: string): number {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000);
}

function linesOf(
  row: BoardRow,
  labels: DriverStatusExportLabels,
): Array<{ truck: string; driver: string; rest: Cell[] | 'leave' | 'free'; text?: string }> {
  const truck = (plate?: string) => row.driver?.truckPlate || row.driver?.truckCode || plate || '';
  const driver = (name?: string) => row.driver?.name ?? name ?? '';
  const out: ReturnType<typeof linesOf> = [];
  for (const l of row.leaves) {
    out.push({
      truck: truck(),
      driver: driver(),
      rest: 'leave',
      text: l.note ? `${labels.leave} – ${l.note}` : labels.leave,
    });
  }
  for (const j of row.jobs) {
    out.push({
      truck: truck(j.plate),
      driver: driver(j.driverName),
      rest: [
        j.customer,
        j.shipmentType,
        j.pickup,
        j.delivery,
        jobNote(j, { containers: labels.containers, hired: labels.hired }),
      ],
    });
  }
  if (out.length === 0) {
    out.push({ truck: truck(), driver: driver(), rest: 'free', text: labels.free });
  }
  return out;
}

export function daySheet(
  board: DayBoard,
  day: string,
  labels: DriverStatusExportLabels,
): { rows: Cell[][]; merges: XLSX.Range[] } {
  const rows: Cell[][] = [[...labels.columns]];
  const merges: XLSX.Range[] = [];
  board.rows.forEach((row, i) => {
    linesOf(row, labels).forEach((line, k) => {
      const lead: Cell[] = [k === 0 ? i + 1 : '', excelSerial(day), line.truck, line.driver];
      if (line.rest === 'leave' || line.rest === 'free') {
        rows.push([...lead, line.text ?? '', '', '', '', '']);
        merges.push({
          s: { r: rows.length - 1, c: FIRST_JOB_COL },
          e: { r: rows.length - 1, c: LAST_JOB_COL },
        });
      } else {
        rows.push([...lead, ...line.rest]);
      }
    });
  });
  return { rows, merges };
}

function sheetOf(board: DayBoard, day: string, labels: DriverStatusExportLabels): XLSX.WorkSheet {
  const { rows, merges } = daySheet(board, day, labels);
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  for (let r = 1; r < rows.length; r++) {
    const cell = sheet[XLSX.utils.encode_cell({ r, c: 1 })];
    if (cell && cell.t === 'n') cell.z = 'dd/mm/yyyy';
  }
  sheet['!merges'] = merges;
  sheet['!cols'] = [6, 12, 14, 24, 18, 11, 22, 22, 16].map((wch) => ({ wch }));
  return sheet;
}

export function buildDriverStatusWorkbook(
  days: readonly string[],
  boards: readonly DayBoard[],
  labels: DriverStatusExportLabels,
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  days.forEach((day, i) => {
    XLSX.utils.book_append_sheet(wb, sheetOf(boards[i], day, labels), dayLabel(day));
  });
  return wb;
}

export function exportDriverStatusToExcel(
  days: readonly string[],
  boards: readonly DayBoard[],
  labels: DriverStatusExportLabels,
): string {
  const name = `tinh-trang-tai-xe_${days.length > 1 ? `${days[0]}_${days[days.length - 1]}` : days[0]}.xlsx`;
  XLSX.writeFile(buildDriverStatusWorkbook(days, boards, labels), name);
  return name;
}
