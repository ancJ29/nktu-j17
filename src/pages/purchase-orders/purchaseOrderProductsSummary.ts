import type { PurchaseOrder } from '@/types';
import { poItems } from './purchaseOrderModel';

export type PurchaseOrderProductsSummary = {
  readonly names: readonly string[];

  readonly shown: readonly string[];

  readonly more: number;
};

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

export function purchaseOrderProductsSummary(
  po: Partial<Record<keyof PurchaseOrder, unknown>>,
  productByCode: ReadonlyMap<string, { readonly name?: string }>,
): PurchaseOrderProductsSummary {
  const lineNames = new Map<string, string>();
  for (const item of poItems(po)) {
    const code = text(item.itemCode);
    const name = text(item.itemName);
    const key = code || name;
    if (key && !lineNames.get(key)) lineNames.set(key, name);
  }
  const names = [...lineNames].map(
    ([code, name]) => name || text(productByCode.get(code)?.name) || code,
  );
  const shown = names.slice(0, 2);
  return { names, shown, more: names.length - shown.length };
}
