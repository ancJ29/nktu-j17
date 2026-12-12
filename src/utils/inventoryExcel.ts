import * as XLSX from 'xlsx';
import { ExcelParseError } from './excelParser';

import { DEFAULT_LOCATION_CODE, isDefaultLocation } from '@/types/location';
import { getCurrentPeriodKey } from './periodKey';
import { getItemBaseUnit } from './unitConversion';

export { ExcelParseError } from './excelParser';

export type InventoryExportRow = {
  readonly itemCode: string;
  readonly locationCode: string;
  readonly onHand: number;
  readonly extra?: {
    readonly unit?: string;

    readonly beginOfPeriod?: Readonly<Record<string, number>>;

    readonly lastStockEditAt?: number;
  };
};

export type InventoryExportItem = {
  readonly code: string;
  readonly name: string;
  readonly unit: string;
  readonly isActive: boolean;
  readonly extra?: {
    readonly sku?: string;
    readonly units?: string[];
    readonly category?: string;
    readonly isDeleted?: boolean;
  };
};

export type InventoryExportOptions = {
  language?: string;

  entityType: 'product' | 'material';

  unitLabels?: ReadonlyMap<string, string>;

  categoryLabels?: ReadonlyMap<string, string>;

  stockUpdatedColumn?: boolean;

  hiddenFromListCodes?: ReadonlySet<string>;
};

const vietnamDateTime = (at: number): string => {
  const iso = new Date(at + 7 * 60 * 60 * 1000).toISOString();
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} ${iso.slice(11, 16)}`;
};

export const exportInventoryToExcel = (
  rows: ReadonlyArray<InventoryExportRow>,
  items: ReadonlyArray<InventoryExportItem>,
  {
    language,
    entityType,
    unitLabels,
    categoryLabels,
    stockUpdatedColumn,
    hiddenFromListCodes,
  }: InventoryExportOptions,
): void => {
  const isVietnamese = language === 'vi';

  type ColumnKey =
    | 'itemName'
    | 'sku'
    | 'category'
    | 'unit'
    | 'onHand'
    | 'beginOfPeriod'
    | 'stockUpdated'
    | 'hiddenFromList'
    | 'itemCode'
    | 'onHandAtExport';
  type Column = { key: ColumnKey; header: string; width: number; hidden?: boolean };

  const itemLabel = isVietnamese
    ? entityType === 'product'
      ? 'Tên sản phẩm'
      : 'Tên nguyên vật liệu'
    : entityType === 'product'
      ? 'Product Name'
      : 'Material Name';

  const periodKey = getCurrentPeriodKey();

  const periodDisplay = `${periodKey.slice(0, 4)}-${periodKey.slice(4)}`;

  const labels: Record<ColumnKey, string> = isVietnamese
    ? {
        itemName: itemLabel,
        sku: 'SKU',

        category: 'Danh mục',
        unit: 'Đơn vị',
        onHand: 'Tồn kho',

        beginOfPeriod: `Tồn đầu kỳ (${periodDisplay})`,

        stockUpdated: 'Ngày cập nhật tồn',

        hiddenFromList: 'Ẩn khỏi danh sách tồn kho',

        itemCode: entityType === 'product' ? 'Mã sản phẩm' : 'Mã nguyên vật liệu',

        onHandAtExport: 'Tồn kho khi xuất',
      }
    : {
        itemName: itemLabel,
        sku: 'SKU',
        category: 'Category',
        unit: 'Unit',
        onHand: 'On Hand',
        beginOfPeriod: `Begin of Period (${periodDisplay})`,
        stockUpdated: 'Stock updated',
        hiddenFromList: 'Hidden from stock list',
        itemCode: entityType === 'product' ? 'Product Code' : 'Material Code',
        onHandAtExport: 'On Hand at Export',
      };

  const columns: Column[] = [
    { key: 'itemName', header: labels.itemName, width: 32 },
    { key: 'sku', header: labels.sku, width: 18 },
    ...(categoryLabels?.size
      ? [{ key: 'category' as const, header: labels.category, width: 18 }]
      : []),
    { key: 'unit', header: labels.unit, width: 12 },
    { key: 'onHand', header: labels.onHand, width: 12 },
    { key: 'beginOfPeriod', header: labels.beginOfPeriod, width: 18 },
    ...(stockUpdatedColumn
      ? [{ key: 'stockUpdated' as const, header: labels.stockUpdated, width: 18 }]
      : []),
    ...(hiddenFromListCodes
      ? [{ key: 'hiddenFromList' as const, header: labels.hiddenFromList, width: 24 }]
      : []),

    { key: 'itemCode', header: labels.itemCode, width: 14, hidden: true },
    { key: 'onHandAtExport', header: labels.onHandAtExport, width: 14, hidden: true },
  ];

  const totalsByCode = new Map<string, number>();

  const beginByCode = new Map<string, number>();
  const beginSeenByCode = new Set<string>();
  const editedByCode = new Map<string, number>();
  for (const row of rows) {
    const editedAt = row.extra?.lastStockEditAt;
    if (typeof editedAt === 'number') {
      editedByCode.set(row.itemCode, Math.max(editedByCode.get(row.itemCode) ?? 0, editedAt));
    }
    totalsByCode.set(row.itemCode, (totalsByCode.get(row.itemCode) ?? 0) + row.onHand);
    const begin = row.extra?.beginOfPeriod?.[periodKey];
    if (typeof begin === 'number') {
      beginByCode.set(row.itemCode, (beginByCode.get(row.itemCode) ?? 0) + begin);
      beginSeenByCode.add(row.itemCode);
    }
  }

  const dataRows: Array<Array<string | number>> = [];
  for (const item of items) {
    if (!item.isActive || item.extra?.isDeleted) continue;
    const cells: Record<ColumnKey, string | number> = {
      itemName: item.name,
      sku: item.extra?.sku ?? '',
      category:
        (item.extra?.category && categoryLabels?.get(item.extra.category)) ||
        (item.extra?.category ?? ''),

      unit: ((u) => (u && unitLabels?.get(u)) || u)(getItemBaseUnit(item)),
      onHand: totalsByCode.get(item.code) ?? 0,
      itemCode: item.code,
      onHandAtExport: totalsByCode.get(item.code) ?? 0,

      beginOfPeriod: beginSeenByCode.has(item.code) ? (beginByCode.get(item.code) ?? 0) : '',
      stockUpdated: editedByCode.has(item.code)
        ? vietnamDateTime(editedByCode.get(item.code)!)
        : '',

      hiddenFromList: hiddenFromListCodes?.has(item.code) ? (isVietnamese ? 'Có' : 'Yes') : '',
    };
    dataRows.push(columns.map((c) => cells[c.key]));
  }

  const headerRow = columns.map((c) => c.header);

  const worksheet = XLSX.utils.aoa_to_sheet([headerRow, ...dataRows]);
  worksheet['!cols'] = columns.map((c) => ({
    width: c.width,
    ...(c.hidden && { hidden: true }),
  }));

  const sheetName = isVietnamese
    ? entityType === 'product'
      ? 'Tồn kho sản phẩm'
      : 'Tồn kho nguyên vật liệu'
    : entityType === 'product'
      ? 'Product Inventory'
      : 'Material Inventory';
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');

  let prefix = entityType === 'product' ? 'tồn_kho_sản_phẩm' : 'tồn_kho_nguyên_vật_liệu';
  if (!isVietnamese) {
    prefix = entityType === 'product' ? 'product_inventory' : 'material_inventory';
  }
  XLSX.writeFile(workbook, `${prefix}_${yyyy}-${mm}-${dd}.xlsx`);
};

export type ParsedInventoryRow = {
  readonly rowNumber: number;
  readonly sku?: string;
  readonly itemCode?: string;
  readonly locationCode?: string;
  readonly onHand: number;

  readonly onHandAtExport: number;
  readonly unit?: string;

  readonly beginOfPeriod?: number;
};

export type SkipReason =
  | 'noIdentity'
  | 'noExportFigure'
  | 'onHandBlank'
  | 'onHandText'
  | 'beginText'
  | 'beginNegative'
  | 'negative'
  | 'duplicate'
  | 'severalRows'
  | 'wouldGoNegative'
  | 'unknownUnit';

export type SkippedRow = {
  readonly rowNumber: number;

  readonly label: string;
  readonly reason: SkipReason;
};

export type ParsedInventoryFile = {
  readonly rows: ParsedInventoryRow[];

  readonly skipped: SkippedRow[];

  readonly beginMonth?: string;
};

type Cell = string | number | boolean | Date | null | undefined;
type NumberRead = { kind: 'blank' } | { kind: 'text' } | { kind: 'number'; value: number };

const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;
const GROUPED_NUMBER = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/;

export const readNumberCell = (cell: Cell): NumberRead => {
  if (typeof cell === 'number')
    return Number.isFinite(cell) ? { kind: 'number', value: cell } : { kind: 'text' };
  const text = String(cell ?? '').trim();
  if (!text) return { kind: 'blank' };
  if (PLAIN_NUMBER.test(text) || GROUPED_NUMBER.test(text)) {
    return { kind: 'number', value: Number(text.replace(/,/g, '')) };
  }
  return { kind: 'text' };
};

type FieldKey =
  'sku' | 'itemCode' | 'locationCode' | 'onHand' | 'onHandAtExport' | 'unit' | 'beginOfPeriod';

const headerPrefixMapping: Record<string, FieldKey> = {
  'begin of period': 'beginOfPeriod',
  'beginning of period': 'beginOfPeriod',
  'opening balance': 'beginOfPeriod',
  'tồn đầu kỳ': 'beginOfPeriod',
  'đầu kỳ': 'beginOfPeriod',
};
const headerMapping: Record<string, FieldKey> = {
  sku: 'sku',
  'item code': 'itemCode',
  'product code': 'itemCode',
  'material code': 'itemCode',
  code: 'itemCode',
  'location code': 'locationCode',
  location: 'locationCode',
  'on hand': 'onHand',
  onhand: 'onHand',
  stock: 'onHand',
  quantity: 'onHand',
  qty: 'onHand',
  'on hand at export': 'onHandAtExport',
  unit: 'unit',

  'mã sản phẩm': 'itemCode',
  'mã nguyên vật liệu': 'itemCode',
  mã: 'itemCode',
  'mã vị trí': 'locationCode',
  'vị trí': 'locationCode',
  'tồn kho': 'onHand',
  'số lượng': 'onHand',
  'tồn kho khi xuất': 'onHandAtExport',
  'đơn vị': 'unit',
};
const resolveField = (header: string): FieldKey | undefined => {
  const direct = headerMapping[header];
  if (direct) return direct;
  for (const prefix of Object.keys(headerPrefixMapping)) {
    if (header.startsWith(prefix)) return headerPrefixMapping[prefix];
  }
  return undefined;
};

export const parseInventorySheet = (
  sheetData: ReadonlyArray<ReadonlyArray<Cell>>,
): ParsedInventoryFile => {
  if (sheetData.length < 2) {
    throw new Error('File must contain at least a header row and one data row');
  }
  const rawHeaders = sheetData[0].map((h) => String(h ?? '').trim());
  const headers = rawHeaders.map((h) => h.toLowerCase());

  const presentFields = new Set<FieldKey>();
  for (const h of headers) {
    const f = resolveField(h);
    if (f) presentFields.add(f);
  }
  if (!presentFields.has('sku') && !presentFields.has('itemCode')) {
    throw new ExcelParseError(['identity']);
  }
  if (!presentFields.has('onHand')) throw new ExcelParseError(['onHand']);

  if (!presentFields.has('onHandAtExport')) throw new ExcelParseError(['exportFigure']);

  const beginHeader = headers.findIndex((h) => resolveField(h) === 'beginOfPeriod');
  const monthMatch = beginHeader >= 0 ? /\((\d{4})-(\d{2})\)/.exec(rawHeaders[beginHeader]) : null;
  const beginMonth = monthMatch ? `${monthMatch[1]}${monthMatch[2]}` : undefined;

  const rows: ParsedInventoryRow[] = [];
  const skipped: SkippedRow[] = [];
  for (let index = 1; index < sheetData.length; index++) {
    const cells = sheetData[index];
    if (cells.every((v) => !String(v ?? '').trim())) continue;
    const rowNumber = index + 1;

    let sku: string | undefined;
    let itemCode: string | undefined;
    let locationCode: string | undefined;
    let unit: string | undefined;
    let onHand: NumberRead = { kind: 'blank' };
    let atExport: NumberRead = { kind: 'blank' };
    let begin: NumberRead = { kind: 'blank' };

    for (const [headerIndex, header] of headers.entries()) {
      const cell = cells[headerIndex];
      const field = resolveField(header);
      if (!field) continue;
      const text = String(cell ?? '').trim();
      if (field === 'onHand') onHand = readNumberCell(cell);
      else if (field === 'onHandAtExport') atExport = readNumberCell(cell);
      else if (field === 'beginOfPeriod') begin = readNumberCell(cell);
      else if (!text) continue;
      else if (field === 'sku') sku = text;
      else if (field === 'itemCode') itemCode = text;
      else if (field === 'locationCode') locationCode = text;
      else if (field === 'unit') unit = text;
    }

    const label = sku || itemCode || `#${rowNumber}`;
    const skip = (reason: SkipReason) => skipped.push({ rowNumber, label, reason });
    if (!sku && !itemCode) skip('noIdentity');
    else if (atExport.kind !== 'number') skip('noExportFigure');
    else if (onHand.kind === 'blank') skip('onHandBlank');
    else if (onHand.kind === 'text') skip('onHandText');
    else if (begin.kind === 'text') skip('beginText');
    else if (begin.kind === 'number' && begin.value < 0) skip('beginNegative');
    else {
      rows.push({
        rowNumber,
        sku,
        itemCode,
        locationCode,
        onHand: onHand.value,
        unit,
        onHandAtExport: atExport.value,
        ...(begin.kind === 'number' && { beginOfPeriod: begin.value }),
      });
    }
  }
  return { rows, skipped, ...(beginMonth && { beginMonth }) };
};

export const parseInventoryExcelFile = async (file: File): Promise<ParsedInventoryFile> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener('load', (event) => {
      try {
        const data = event.target?.result;
        if (!data) {
          reject(new Error('Failed to read file'));
          return;
        }
        const workbook = XLSX.read(data, { type: 'array' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];

        const sheetData = XLSX.utils.sheet_to_json(worksheet, {
          header: 1,
          defval: '',
        }) as Cell[][];
        resolve(parseInventorySheet(sheetData));
      } catch (error) {
        if (error instanceof ExcelParseError) {
          reject(error);
          return;
        }
        reject(
          new Error(
            `Failed to parse Excel file: ${error instanceof Error ? error.message : 'Unknown error'}`,
          ),
        );
      }
    });

    reader.addEventListener('error', () => {
      reject(new Error('Failed to read file'));
    });

    reader.readAsArrayBuffer(file);
  });
};

export type InventoryReconcileItem = {
  readonly code: string;
  readonly name: string;
  readonly unit: string;
  readonly extra?: {
    readonly sku?: string;
    readonly units?: string[];
    readonly isDeleted?: boolean;
  };
};

export type ReconciledInventoryRow = {
  readonly row: ParsedInventoryRow;
  readonly item: InventoryReconcileItem;
  readonly itemCode: string;
  readonly locationCode: string;

  readonly locationFromFile: boolean;
  readonly onHand: number;

  readonly unit: string;
};

export type UnmatchedReason = 'notFound' | 'skuShared';
export type UnmatchedRow = { readonly row: ParsedInventoryRow; readonly reason: UnmatchedReason };

export type ReconciliationResult = {
  readonly matched: ReconciledInventoryRow[];
  readonly unmatched: UnmatchedRow[];

  readonly skipped: SkippedRow[];
};

export const reconcileInventoryRows = (
  parsed: ReadonlyArray<ParsedInventoryRow>,
  items: ReadonlyArray<InventoryReconcileItem>,

  unitLabels?: ReadonlyMap<string, string>,
  locationsEnabled = false,
): ReconciliationResult => {
  const byCode = new Map<string, InventoryReconcileItem>();
  const bySku = new Map<string, InventoryReconcileItem[]>();
  for (const it of items) {
    if (it.extra?.isDeleted) continue;
    byCode.set(it.code, it);
    const sku = it.extra?.sku?.trim().toLowerCase();
    if (sku) bySku.set(sku, [...(bySku.get(sku) ?? []), it]);
  }

  const matchedByPair = new Map<string, ReconciledInventoryRow>();
  const unmatched: UnmatchedRow[] = [];
  const skipped: SkippedRow[] = [];
  for (const row of parsed) {
    const codeKey = row.itemCode?.trim();
    const skuKey = row.sku?.trim().toLowerCase();
    let hit = codeKey ? byCode.get(codeKey) : undefined;
    if (!hit && skuKey) {
      const candidates = bySku.get(skuKey) ?? [];
      if (candidates.length > 1) {
        unmatched.push({ row, reason: 'skuShared' });
        continue;
      }
      hit = candidates[0];
    }
    if (!hit) {
      unmatched.push({ row, reason: 'notFound' });
      continue;
    }
    const units = hit.extra?.units?.length ? hit.extra.units : hit.unit ? [hit.unit] : [];
    const typedUnit = row.unit?.trim().toLowerCase();
    const unit =
      (typedUnit &&
        (units.find((u) => u.toLowerCase() === typedUnit) ??
          units.find((u) => unitLabels?.get(u)?.trim().toLowerCase() === typedUnit))) ??
      units[0] ??
      hit.unit ??
      '';
    const fileLocation = locationsEnabled ? row.locationCode?.trim() : undefined;
    const locationFromFile = !!fileLocation && !isDefaultLocation(fileLocation);
    const locationCode = locationFromFile ? fileLocation : DEFAULT_LOCATION_CODE;
    const pair = `${hit.code}::${locationCode}`;
    const earlier = matchedByPair.get(pair);
    if (earlier) {
      skipped.push({
        rowNumber: earlier.row.rowNumber,
        label: earlier.row.sku || earlier.row.itemCode || `#${earlier.row.rowNumber}`,
        reason: 'duplicate',
      });
    }
    matchedByPair.set(pair, {
      row,
      item: hit,
      itemCode: hit.code,
      locationCode,
      locationFromFile,
      onHand: row.onHand,
      unit,
    });
  }

  return { matched: Array.from(matchedByPair.values()), unmatched, skipped };
};
