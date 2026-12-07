import type { PaymentStateTone } from '@/utils/paymentStateColor';
import type { DateRangeValue } from '@/types/date-range';
import { addDaysToDay, paymentTermDaysOf, proposeDeadline } from '@/utils/paymentTerms';
import type {
  PurchaseOrder,
  PurchaseOrderAttachment,
  PurchaseOrderCurrency,
  PurchaseOrderExtra,
  PurchaseOrderItem,
  PurchaseOrderLeadTime,
  PurchaseOrderPhoto,
  PurchaseOrderStatus,
} from '@/types';

type Loose = Partial<Record<keyof PurchaseOrder, unknown>> | null | undefined;

export function poStatus(po: Loose): PurchaseOrderStatus {
  const s = po?.status;
  return s === 'ready' || s === 'received' || s === 'cancelled' ? s : 'draft';
}

export function poCurrency(po: Loose): PurchaseOrderCurrency {
  return po?.currency === 'CNY' ? 'CNY' : 'VND';
}

export function poItems(po: Loose): PurchaseOrderItem[] {
  const items = po?.items;
  if (!Array.isArray(items)) return [];
  return items.filter((i): i is PurchaseOrderItem => !!i && typeof i === 'object');
}

export function poVendorNote(po: Loose): string {
  return typeof po?.vendorNote === 'string' ? po.vendorNote : '';
}

export function poReceiptIds(po: Loose): string[] {
  const ids = po?.receiptIds;
  if (!Array.isArray(ids)) return [];
  return ids.filter((i): i is string => typeof i === 'string' && i !== '');
}

export function poExtra(po: Loose): PurchaseOrderExtra {
  const e = po?.extra;
  return e && typeof e === 'object' ? (e as PurchaseOrderExtra) : {};
}

export function poIsPaid(po: Loose): boolean {
  return po?.isPaid === true;
}

export function vnDayOf(iso: unknown): string {
  if (typeof iso !== 'string' || iso === '') return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  return new Date(t + 7 * 3_600_000).toISOString().slice(0, 10);
}

export function poOrderDay(po: Loose): string {
  return vnDayOf(po?.orderDate) || vnDayOf(po?.createdAt);
}

function localDayOf(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function poOrderDayInRange(po: Loose, range: DateRangeValue): boolean {
  if (!range.preset) return true;
  const day = poOrderDay(po);
  if (!day) return false;
  if (range.from && day < localDayOf(range.from)) return false;
  if (range.to && day > localDayOf(range.to)) return false;
  return true;
}

export function poRequestedByIs(po: Loose, employeeId: string): boolean {
  return poExtra(po).requestedBy === employeeId;
}

export function poOrderDateIso(po: Loose): string {
  const day = poOrderDay(po);
  return day ? new Date(`${day}T00:00:00+07:00`).toISOString() : '';
}

export function poCustomer(po: Loose): { code: string; name: string } | null {
  const code = typeof po?.customerCode === 'string' ? po.customerCode.trim() : '';
  const name = typeof po?.customerName === 'string' ? po.customerName.trim() : '';
  return code || name ? { code, name } : null;
}

function urlEntries<T extends { url: string }>(v: unknown): T[] {
  if (!Array.isArray(v)) return [];
  return v.filter(
    (e): e is T =>
      !!e &&
      typeof e === 'object' &&
      typeof (e as { url?: unknown }).url === 'string' &&
      (e as { url: string }).url !== '',
  );
}

export function poPhotos(po: Loose): PurchaseOrderPhoto[] {
  return urlEntries<PurchaseOrderPhoto>(po?.photos);
}

export function poAttachments(po: Loose): PurchaseOrderAttachment[] {
  return urlEntries<PurchaseOrderAttachment>(po?.attachments);
}

const isDay = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 365;

export function asLeadTime(v: unknown): PurchaseOrderLeadTime | null {
  if (!v || typeof v !== 'object') return null;
  const { minDays, maxDays } = v as Record<string, unknown>;
  return isDay(minDays) && isDay(maxDays) && minDays <= maxDays ? { minDays, maxDays } : null;
}

export function poLeadTime(po: Loose): PurchaseOrderLeadTime | null {
  return asLeadTime(po?.leadTime);
}

export function parseLeadTimeTag(tag: string): PurchaseOrderLeadTime | null {
  const m = /^\s*(\d{1,3})\s*[-~–]\s*(\d{1,3})\s*$/.exec(tag);
  return m ? asLeadTime({ minDays: Number(m[1]), maxDays: Number(m[2]) }) : null;
}

export function leadTimeTag(lt: PurchaseOrderLeadTime): string {
  return `${lt.minDays}-${lt.maxDays}`;
}

export function leadTimeLabel(
  lt: PurchaseOrderLeadTime,
  range: (min: number, max: number) => string,
): string {
  return range(lt.minDays, lt.maxDays);
}

export function plannedArrivalDay(po: Loose): string {
  const lt = poLeadTime(po);
  const day = poOrderDay(po);
  if (lt && day) return addDaysToDay(day, lt.maxDays);
  return vnDayOf(po?.expectedDate);
}

export function plannedArrivalIso(po: Loose): string {
  const day = plannedArrivalDay(po);
  return day ? new Date(`${day}T00:00:00+07:00`).toISOString() : '';
}

export function poPaymentDeadlineDay(po: Loose): string {
  return vnDayOf(po?.paymentDeadline);
}

export function currencyDecimals(currency: PurchaseOrderCurrency): number {
  return currency === 'CNY' ? 2 : 0;
}

export function unitPriceDecimals(currency: PurchaseOrderCurrency): number {
  return currency === 'CNY' ? 4 : 0;
}

export function roundMoney(value: number, currency: PurchaseOrderCurrency): number {
  const f = 10 ** currencyDecimals(currency);

  return Math.round((value + Number.EPSILON * Math.sign(value)) * f) / f;
}

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

export function lineAmount(item: Partial<PurchaseOrderItem>, currency: PurchaseOrderCurrency) {
  return roundMoney(num(item.quantity) * num(item.unitPrice), currency);
}

export function poVatRate(po: Loose): number | null {
  const r = po?.vatRate;
  return typeof r === 'number' && Number.isFinite(r) && r >= 0 && r <= 1 ? r : null;
}

export function defaultPoVatRate(currency: PurchaseOrderCurrency, clientRate: number): number {
  return currency === 'CNY' ? 0 : clientRate;
}

export function vatRatePercentOf(rate: number | null): number | undefined {
  return rate === null ? undefined : Math.round(rate * 10_000) / 100;
}

const VAT_PERCENT_CHOICES = [0, 8, 10];

export function vatPercentKey(percent: number): number {
  return Math.round(percent * 100) / 100;
}

export function vatPercentChoices(clientRate: number, ...recordPercents: number[]): number[] {
  const all = [...VAT_PERCENT_CHOICES, clientRate * 100, ...recordPercents].map(vatPercentKey);
  return [...new Set(all)].sort((a, b) => a - b);
}

export function vatRateOfPercent(percent: number | undefined): number | null {
  return typeof percent === 'number' && Number.isFinite(percent) && percent >= 0 && percent <= 100
    ? percent / 100
    : null;
}

function typedTax(item: Partial<PurchaseOrderItem>): number | undefined {
  const v = item.taxAmount;
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined;
}

export function lineTypedTax(
  item: Partial<PurchaseOrderItem>,
  currency: PurchaseOrderCurrency,
): number | undefined {
  const v = typedTax(item);
  return v === undefined ? undefined : roundMoney(v, currency);
}

export function typedTaxAfterEdit(
  typed: number | undefined,
  edit: 'quantity' | 'price' | 'rate',
  rate: number | null,
): number | undefined {
  if (edit === 'rate') return undefined;
  return rate === null ? typed : undefined;
}

export function lineTax(
  item: Partial<PurchaseOrderItem>,
  currency: PurchaseOrderCurrency,
  rate: number | null,
) {
  const typed = typedTax(item);
  if (typed !== undefined) return roundMoney(typed, currency);
  return rate === null ? 0 : roundMoney(lineAmount(item, currency) * rate, currency);
}

export function lineTotal(
  item: Partial<PurchaseOrderItem>,
  currency: PurchaseOrderCurrency,
  rate: number | null,
) {
  return roundMoney(lineAmount(item, currency) + lineTax(item, currency, rate), currency);
}

export function orderSubtotal(po: Loose): number {
  const currency = poCurrency(po);
  return roundMoney(
    poItems(po).reduce((sum, i) => sum + lineAmount(i, currency), 0),
    currency,
  );
}

export function orderTax(po: Loose): number {
  const currency = poCurrency(po);
  const rate = poVatRate(po);
  return roundMoney(
    poItems(po).reduce((sum, i) => sum + lineTax(i, currency, rate), 0),
    currency,
  );
}

export function orderTotal(po: Loose): number {
  return roundMoney(orderSubtotal(po) + orderTax(po), poCurrency(po));
}

export function hasPrice(item: Partial<PurchaseOrderItem>): boolean {
  return (
    typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice) && item.unitPrice >= 0
  );
}

export function proposePurchaseOrderDeadline(
  orderDay: string,
  vendorExtra: unknown,
  defaultDays: number,
): string {
  return proposeDeadline(orderDay, paymentTermDaysOf(vendorExtra, defaultDays));
}

export type PoPaymentState = 'paid' | 'partial' | 'unpaid';

export function poPaidAmount(po: Loose): number {
  const v = po?.paidAmount;
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}

export function poPayment(po: Loose): {
  state: PoPaymentState;
  paid: number;

  remaining: number;
} {
  if (poIsPaid(po)) return { state: 'paid', paid: 0, remaining: 0 };
  const paid = poPaidAmount(po);
  const total = orderTotal(po);
  return {
    state: paid > 0 ? 'partial' : 'unpaid',
    paid,
    remaining: roundMoney(Math.max(total - paid, 0), poCurrency(po)),
  };
}

export function poPaymentUntracked(po: Loose): boolean {
  return po?.paymentUntracked === true;
}

export type PoPaymentLabelKey =
  | 'purchaseOrders.payment.untracked'
  | 'purchaseOrders.payment.paid'
  | 'purchaseOrders.payment.overdue'
  | 'purchaseOrders.payment.partial'
  | 'purchaseOrders.payment.unpaid';

export function poPaymentReading(
  po: Loose,
  todayVn: string,
): { tone: PaymentStateTone; labelKey: PoPaymentLabelKey } {
  if (poPaymentUntracked(po)) {
    return { tone: 'untracked', labelKey: 'purchaseOrders.payment.untracked' };
  }
  if (poIsPaid(po)) return { tone: 'paid', labelKey: 'purchaseOrders.payment.paid' };
  if (isOverdue(po, todayVn)) {
    return { tone: 'overdue', labelKey: 'purchaseOrders.payment.overdue' };
  }
  if (poPayment(po).state === 'partial') {
    return { tone: 'partial', labelKey: 'purchaseOrders.payment.partial' };
  }
  return { tone: 'unpaid', labelKey: 'purchaseOrders.payment.unpaid' };
}

export function isOverdue(po: Loose, todayVn: string): boolean {
  if (poIsPaid(po) || poStatus(po) === 'cancelled' || poPaymentUntracked(po)) return false;
  const d = poPaymentDeadlineDay(po);
  return d !== '' && d < todayVn;
}

export type ReadyBlocker = 'noLines' | 'badQuantity' | 'noVendor';

export function readyBlockers(po: Loose): ReadyBlocker[] {
  const out: ReadyBlocker[] = [];
  const items = poItems(po);
  if (items.length === 0) out.push('noLines');
  if (items.some((i) => !(num(i.quantity) > 0))) out.push('badQuantity');
  if (!po?.vendorCode) out.push('noVendor');
  return out;
}

export function unpricedLineCount(po: Loose, pricingOn: boolean): number {
  return pricingOn ? poItems(po).filter((i) => !hasPrice(i)).length : 0;
}

export function readyPatch(
  po: Loose,
  actor: string,
  now: string,
  opts: { pricingOn: boolean },
): Record<string, unknown> {
  const patch: Record<string, unknown> = {
    status: 'ready',
    readyAt: now,
    extra: { ...poExtra(po), readyBy: actor },
  };
  if (unpricedLineCount(po, opts.pricingOn) > 0) {
    patch.items = (po?.items as unknown[]).map((i) =>
      i && typeof i === 'object' && !hasPrice(i as PurchaseOrderItem)
        ? { ...(i as object), unitPrice: 0 }
        : i,
    );
  }
  return patch;
}

export function formatMoney(value: number, currency: PurchaseOrderCurrency): string {
  const d = currencyDecimals(currency);
  return value.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function poSalesOrder(po: PurchaseOrder): { id: string; number: string } | undefined {
  const id = typeof po.salesOrderId === 'string' ? po.salesOrderId : '';
  if (!id) return undefined;
  const number = typeof po.salesOrderNumber === 'string' ? po.salesOrderNumber : '';
  return { id, number: number || '—' };
}
