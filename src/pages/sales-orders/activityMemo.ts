import { DEFAULT_LOCATION_CODE } from '@/types/location';
import type {
  SalesOrder,
  SalesOrderExtra,
  SalesOrderItem,
  SalesOrderSetRole,
} from '@/types/sales-order';

export type SalesOrderMemoItem = {
  productCode: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  fromLocationCode?: string;
  role?: SalesOrderSetRole;
  groupId?: string;
  sourceSetCode?: string;
};

export type SalesOrderMemoLineFields = {
  quantity?: number;
  unit?: string;
  unitPrice?: number;
  fromLocationCode?: string;
};

export type SalesOrderItemDiff = {
  added: SalesOrderMemoItem[];
  removed: SalesOrderMemoItem[];
  changed: {
    productCode: string;
    from: SalesOrderMemoLineFields;
    to: SalesOrderMemoLineFields;
  }[];
};

export type SalesOrderCustomerMemo = {
  customerCode?: string;
  customerName?: string;
  isIndividualCustomer?: boolean;
};

export type SalesOrderCustomerDiff = {
  from: SalesOrderCustomerMemo;
  to: SalesOrderCustomerMemo;
};

export const ACTIVITY_TEXT_CAP = 160;

export function capActivityText(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value.length <= ACTIVITY_TEXT_CAP ? value : `${value.slice(0, ACTIVITY_TEXT_CAP)}…`;
}

export type SalesOrderWarehouseStaffDiff = { from?: string[]; to?: string[] };

export type SalesOrderInlineFields = {
  assignedStaff?: { from?: string; to?: string };
  warehouseStaff?: SalesOrderWarehouseStaffDiff;
  deliveryMethod?: { from?: string; to?: string };
  deliveryDate?: { from?: number; to?: number };
  suggestedDeliveryDate?: { from?: number; to?: number };
  notes?: { changed: true };

  payment?: { from?: 'unpaid' | 'partial' | 'paid'; to?: 'unpaid' | 'partial' | 'paid' };

  paymentUntracked?: { to: boolean };

  paymentDeadline?: { from?: number; to?: number };

  itemMemo?: { product: string; from?: string; to?: string };

  itemReady?: { product: string; to: boolean };

  itemWarehouseMemo?: { product: string; from?: string; to?: string };

  warehouseNote?: { changed: true };
  driverNote?: { changed: true };
};

export type SalesOrderStatusChangeTrigger = 'dr-completion' | 'dr-dispatch' | 'self-heal';

export type SalesOrderStatusChangeMemo = {
  orderNumber: string;
  fromStatus: string;
  toStatus: string;
  note?: string;
  inventoryAction?: string;
  trigger?: SalesOrderStatusChangeTrigger;

  shipPending?: boolean;

  timelineAt?: number;

  resent?: boolean;

  performedBy?: { id?: string; name?: string };
};

export function statusChangeMemo(params: {
  updated: SalesOrder;
  fromStatus: string;
  toStatus: string;
  note?: string;
  trigger?: SalesOrderStatusChangeTrigger;
  shipPending?: boolean;
}): SalesOrderStatusChangeMemo {
  const { updated, fromStatus, toStatus, note, trigger, shipPending } = params;
  const linkage = ((updated.extra ?? {}) as SalesOrderExtra).inventoryLinkage;
  const inventoryAction =
    linkage?.lastTransition?.via?.kind === 'completion-auto-ship'
      ? 'auto-ship-on-completion'
      : linkage?.lastTransition?.action;
  const timelineAt = statusChangeTimelineAt(updated, toStatus);
  return {
    orderNumber: updated.orderNumber,
    fromStatus,
    toStatus,
    ...(note ? { note } : {}),
    ...(inventoryAction ? { inventoryAction } : {}),
    ...(trigger ? { trigger } : {}),
    ...(shipPending ? { shipPending: true } : {}),
    ...(timelineAt != null && { timelineAt }),
  };
}

function statusChangeTimelineAt(updated: SalesOrder, toStatus: string): number | undefined {
  const log = ((updated.extra ?? {}) as SalesOrderExtra).activityLog ?? [];
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i]!;
    if (e.action !== 'status_change' || e.toStatus !== toStatus) continue;
    const at = new Date(e.timestamp as string | number).getTime();
    return Number.isFinite(at) ? at : undefined;
  }
  return undefined;
}

export type SalesOrderReleasedRow = {
  productCode: string;
  locationCode: string;

  byUnit: Record<string, number>;
};

export function toMemoItem(item: SalesOrderItem): SalesOrderMemoItem {
  const out: SalesOrderMemoItem = {
    productCode: item.productCode,
    quantity: item.quantity,
    unit: item.unit,
    unitPrice: item.unitPrice,
  };
  if (item.fromLocationCode && item.fromLocationCode !== DEFAULT_LOCATION_CODE) {
    out.fromLocationCode = item.fromLocationCode;
  }
  if (item.role) out.role = item.role;
  if (item.groupId) out.groupId = item.groupId;
  if (item.sourceSetCode) out.sourceSetCode = item.sourceSetCode;
  return out;
}

function lineIdentity(item: SalesOrderItem): string {
  return [item.productCode, item.fromLocationCode ?? '', item.groupId ?? '', item.role ?? ''].join(
    '|',
  );
}

export function diffItems(
  before: readonly SalesOrderItem[],
  after: readonly SalesOrderItem[],
): SalesOrderItemDiff {
  const beforeMap = new Map<string, SalesOrderItem>();
  for (const item of before) beforeMap.set(lineIdentity(item), item);
  const afterMap = new Map<string, SalesOrderItem>();
  for (const item of after) afterMap.set(lineIdentity(item), item);

  const added: SalesOrderMemoItem[] = [];
  const removed: SalesOrderMemoItem[] = [];
  const changed: SalesOrderItemDiff['changed'] = [];

  for (const [key, oldItem] of beforeMap) {
    if (!afterMap.has(key)) removed.push(toMemoItem(oldItem));
  }
  for (const [key, newItem] of afterMap) {
    const oldItem = beforeMap.get(key);
    if (!oldItem) {
      added.push(toMemoItem(newItem));
      continue;
    }
    const from: SalesOrderMemoLineFields = {};
    const to: SalesOrderMemoLineFields = {};
    if (oldItem.quantity !== newItem.quantity) {
      from.quantity = oldItem.quantity;
      to.quantity = newItem.quantity;
    }
    if (oldItem.unit !== newItem.unit) {
      from.unit = oldItem.unit;
      to.unit = newItem.unit;
    }
    if (oldItem.unitPrice !== newItem.unitPrice) {
      from.unitPrice = oldItem.unitPrice;
      to.unitPrice = newItem.unitPrice;
    }
    const oldLoc = oldItem.fromLocationCode ?? '';
    const newLoc = newItem.fromLocationCode ?? '';
    if (oldLoc !== newLoc) {
      if (oldItem.fromLocationCode) from.fromLocationCode = oldItem.fromLocationCode;
      if (newItem.fromLocationCode) to.fromLocationCode = newItem.fromLocationCode;
    }
    if (Object.keys(from).length > 0) {
      changed.push({ productCode: oldItem.productCode, from, to });
    }
  }

  return { added, removed, changed };
}

export function customerMemo(extra: SalesOrderExtra | undefined): SalesOrderCustomerMemo {
  if (!extra) return {};
  if (extra.isIndividualCustomer) {
    return {
      isIndividualCustomer: true,
      ...(extra.customerName && { customerName: extra.customerName }),
    };
  }
  return extra.customerCode ? { customerCode: extra.customerCode } : {};
}

export function diffCustomer(
  before: SalesOrderExtra | undefined,
  after: SalesOrderExtra | undefined,
): SalesOrderCustomerDiff | undefined {
  const from = customerMemo(before);
  const to = customerMemo(after);
  if (
    from.customerCode === to.customerCode &&
    from.customerName === to.customerName &&
    !!from.isIndividualCustomer === !!to.isIndividualCustomer
  ) {
    return undefined;
  }
  return { from, to };
}
