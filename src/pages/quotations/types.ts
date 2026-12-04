import { poVatRate, vatRatePercentOf } from '@/pages/purchase-orders/purchaseOrderModel';
import type { PartitionedRecordRow } from '@/stores/createPartitionedRecordsStore';

export type QuotationStatus = 'draft' | 'sent' | 'confirmed' | 'cancelled' | 'converted';

const QUOTATION_TRANSITIONS: Record<QuotationStatus, QuotationStatus[]> = {
  draft: ['sent', 'cancelled'],
  sent: ['confirmed', 'cancelled'],
  confirmed: ['cancelled'],
  converted: [],
  cancelled: [],
};

export function canTransitionQuotation(from: QuotationStatus, to: QuotationStatus): boolean {
  return QUOTATION_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isQuotationEditable(status: QuotationStatus): boolean {
  return status === 'draft' || status === 'sent';
}

export type QuotationPriceTier = {
  minQuantity: number;
  unitPrice: number;
};

export type QuotationLine = {
  productCode: string;
  productName: string;

  unit?: string;
  quantity: number;
  unitPrice: number;

  priceTiers?: QuotationPriceTier[];
};

export function normalizePriceTiers(tiers: QuotationPriceTier[]): QuotationPriceTier[] {
  const byMin = new Map<number, number>();
  for (const t of tiers) {
    const min = Math.floor(Number(t.minQuantity));
    const price = Number(t.unitPrice);
    if (!Number.isFinite(min) || min < 1) continue;
    if (!Number.isFinite(price) || price < 0) continue;
    byMin.set(min, price);
  }
  return [...byMin.entries()]
    .map(([minQuantity, unitPrice]) => ({ minQuantity, unitPrice }))
    .sort((a, b) => a.minQuantity - b.minQuantity);
}

export function resolveTierPrice(
  tiers: QuotationPriceTier[] | undefined,
  quantity: number,
): number | undefined {
  if (!tiers?.length || !Number.isFinite(quantity)) return undefined;
  let match: QuotationPriceTier | undefined;
  for (const t of normalizePriceTiers(tiers)) {
    if (quantity >= t.minQuantity) match = t;
    else break;
  }
  return match?.unitPrice;
}

export type QuotationExtra = {
  code: string;

  status: QuotationStatus;

  customerCode?: string;

  customerName?: string;

  assignedStaff?: string;

  companyId?: string;
  note?: string;
  lines: QuotationLine[];

  vatRate?: number;
  isDeleted?: boolean;

  sentAt?: number;

  confirmedAt?: number;

  convertedAt?: number;

  generatedSalesOrderId?: string;
  generatedSalesOrderNumber?: string;
  [key: string]: unknown;
};

export type Quotation = PartitionedRecordRow & {
  createdAt: number;
  updatedAt: number;
  extra: QuotationExtra;
};

export function quotationTotal(lines: QuotationLine[]): number {
  return lines.reduce((sum, l) => sum + (l.quantity || 0) * (l.unitPrice || 0), 0);
}

export function quotationTotals(
  lines: QuotationLine[],
  ownRate: number | null | undefined,
  clientRate: number,
): { rate: number; subtotal: number; tax: number; total: number } {
  const rate = poVatRate({ vatRate: ownRate }) ?? clientRate;
  const subtotal = quotationTotal(lines);
  const tax = subtotal * rate;
  return { rate, subtotal, tax, total: subtotal + tax };
}

export function quotationRatePercent(rate: number): number {
  return vatRatePercentOf(rate) ?? 0;
}

export function quotationPrintAmounts(
  extra: Pick<QuotationExtra, 'lines' | 'vatRate'>,
  clientRate: number,
  includeVat: boolean,
): { subtotal: number; vatPercent: number; vatAmount: number; grandTotal: number } {
  const t = quotationTotals(extra.lines ?? [], extra.vatRate, clientRate);
  return {
    subtotal: t.subtotal,
    vatPercent: includeVat ? quotationRatePercent(t.rate) : 0,
    vatAmount: includeVat ? t.tax : 0,
    grandTotal: includeVat ? t.total : t.subtotal,
  };
}

export function quotationSalesOrderCopy(
  quotation: Pick<Quotation, 'id' | 'extra'>,
  clientRate: number,
) {
  const { extra } = quotation;
  return {
    customerCode: extra.customerCode,
    customerName: extra.customerName,
    notes: extra.note || '',
    vatRate: quotationTotals(extra.lines ?? [], extra.vatRate, clientRate).rate,
    items: (extra.lines ?? []).map((l) => ({
      productCode: l.productCode,
      productName: l.productName,
      quantity: l.quantity,
      unit: l.unit ?? '',
      unitPrice: l.unitPrice,
    })),
    quotationLink: { id: quotation.id, code: extra.code },
  };
}

export function quotationListDate(q: Quotation): {
  at: number;
  kind: 'created' | 'sent' | 'confirmed' | 'po';
} {
  const status = q.extra.status ?? 'draft';
  if (status === 'converted') {
    return { at: q.extra.convertedAt ?? q.updatedAt ?? q.createdAt, kind: 'po' };
  }
  if (status === 'confirmed') {
    return { at: q.extra.confirmedAt ?? q.updatedAt ?? q.createdAt, kind: 'confirmed' };
  }
  if (status === 'sent') {
    return { at: q.extra.sentAt ?? q.updatedAt ?? q.createdAt, kind: 'sent' };
  }
  return { at: q.createdAt, kind: 'created' };
}

export function quotationBadgeProps(status: QuotationStatus): {
  color: string;
  variant: 'filled' | 'light';
} {
  if (status === 'sent') return { color: 'green', variant: 'filled' };
  if (status === 'confirmed') return { color: 'teal', variant: 'filled' };
  if (status === 'converted') return { color: 'blue', variant: 'filled' };
  if (status === 'cancelled') return { color: 'red', variant: 'light' };
  return { color: 'gray', variant: 'light' };
}
