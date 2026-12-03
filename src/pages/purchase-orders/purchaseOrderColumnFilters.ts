import type { ColumnFilterDef, DataTableColumnFilterLabels } from '@credo/base-ui/hooks';

import type { PurchaseOrder } from '@/types';
import { formatMoney, orderTotal, poCurrency } from './purchaseOrderModel';
import { purchaseOrderProductNames } from './purchaseOrderProductsSummary';

type BuildArgs = {
  readonly orders: readonly PurchaseOrder[];
  readonly productByCode: ReadonlyMap<string, { readonly name?: string }>;

  readonly priceVisible: boolean;
  readonly labels: DataTableColumnFilterLabels;
};

export function buildPurchaseOrderColumnFilterDefs({
  orders,
  productByCode,
  priceVisible,
  labels,
}: BuildArgs): ColumnFilterDef<PurchaseOrder>[] {
  const productName = new Map<string, string>();

  const totalCurrencies = new Map<string, Set<ReturnType<typeof poCurrency>>>();
  for (const order of orders) {
    for (const [code, name] of purchaseOrderProductNames(order, productByCode)) {
      if (!productName.has(code)) productName.set(code, name);
    }
    const total = String(orderTotal(order));
    const seen = totalCurrencies.get(total) ?? new Set();
    totalCurrencies.set(total, seen.add(poCurrency(order)));
  }

  return [
    { key: 'orderNumber', getValue: (o) => o.orderNumber, labels },
    {
      key: 'products',
      getValue: (o) => [...purchaseOrderProductNames(o, productByCode).keys()],
      getLabel: (code) => productName.get(code) ?? productByCode.get(code)?.name ?? code,
      labels,
    },
    ...(priceVisible
      ? [
          {
            key: 'total',
            getValue: (o: PurchaseOrder) => String(orderTotal(o)),
            getLabel: (value: string) =>
              [...(totalCurrencies.get(value) ?? [])]
                .map((c) => `${formatMoney(Number(value), c)} ${c}`)
                .join(' / ') || Number(value).toLocaleString('en-US'),
            labels,
          },
        ]
      : []),
  ];
}
