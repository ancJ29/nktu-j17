import * as XLSX from 'xlsx';
import type { SheetLine } from './buildDaySheet';

export type DriverStatusExportLabels = {
  columns: readonly string[];
  leave: string;

  shipment: { in: string; out: string };
};

type Cell = string | number | null;

const FIRST_JOB_COL = 4;
const LAST_JOB_COL = 8;

const dayLabel = (d: string) => d.split('-').reverse().join('-');

export function excelSerial(day: string): number {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000);
}

export function daySheet(
  lines: readonly SheetLine[],
  day: string,
  labels: DriverStatusExportLabels,
): { rows: Cell[][]; merges: XLSX.Range[] } {
  const rows: Cell[][] = [[...labels.columns]];
  const merges: XLSX.Range[] = [];
  for (const l of lines) {
    const lead: Cell[] = [l.stt, excelSerial(day), l.truck, l.driver];
    if (l.leave) {
      rows.push([...lead, l.note ? `${labels.leave} – ${l.note}` : labels.leave, '', '', '', '']);
      merges.push({
        s: { r: rows.length - 1, c: FIRST_JOB_COL },
        e: { r: rows.length - 1, c: LAST_JOB_COL },
      });
    } else {
      rows.push([
        ...lead,
        l.customer,
        l.shipmentType ? labels.shipment[l.shipmentType] : '',
        l.pickup,
        l.delivery,
        l.note,
      ]);
    }
  }
  return { rows, merges };
}

function sheetOf(
  lines: readonly SheetLine[],
  day: string,
  labels: DriverStatusExportLabels,
): XLSX.WorkSheet {
  const { rows, merges } = daySheet(lines, day, labels);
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
  sheets: readonly (readonly SheetLine[])[],
  labels: DriverStatusExportLabels,
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  days.forEach((day, i) => {
    XLSX.utils.book_append_sheet(wb, sheetOf(sheets[i], day, labels), dayLabel(day));
  });
  return wb;
}

export function exportDriverStatusToExcel(
  days: readonly string[],
  sheets: readonly (readonly SheetLine[])[],
  labels: DriverStatusExportLabels,
): string {
  const name = `tinh-trang-tai-xe_${days.length > 1 ? `${days[0]}_${days[days.length - 1]}` : days[0]}.xlsx`;
  XLSX.writeFile(buildDriverStatusWorkbook(days, sheets, labels), name);
  return name;
}
