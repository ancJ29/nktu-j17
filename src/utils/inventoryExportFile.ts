import {
  exportInventoryToExcel,
  type InventoryExportItem,
  type InventoryExportRow,
} from './inventoryExcel';

export function writeInventoryExportFile(args: {
  rows: ReadonlyArray<InventoryExportRow>;
  items: ReadonlyArray<InventoryExportItem>;
  hiddenCodes?: ReadonlySet<string>;
  language?: string;
  unitLabels?: ReadonlyMap<string, string>;
  categoryLabels?: ReadonlyMap<string, string>;
  stockUpdatedColumn?: boolean;
}): number {
  const count = args.items.filter((it) => it.isActive && !it.extra?.isDeleted).length;
  if (count === 0) return 0;
  exportInventoryToExcel(args.rows, args.items, {
    language: args.language,
    entityType: 'product',
    unitLabels: args.unitLabels,
    categoryLabels: args.categoryLabels,
    stockUpdatedColumn: args.stockUpdatedColumn,
    hiddenFromListCodes: args.hiddenCodes,
  });
  return count;
}
