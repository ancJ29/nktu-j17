import type { ColumnFilterDef, DataTableColumnFilterLabels } from '@credo/base-ui/hooks';

import type { SalesOrder } from '@/types';
import { formatDate } from '@/utils/dateFormat';
import { computeSalesOrderTotals, salesOrderDeadlineDay } from '@/utils/salesOrderPricing';

import type { SalesOrderListView } from './salesOrderListVariant';

type BuildArgs = {
  readonly view: SalesOrderListView;

  readonly priceVisible: boolean;

  readonly vatRate: number;

  readonly termsOn: boolean;

  readonly invoiceIssuedLabel: string;
  readonly labels: DataTableColumnFilterLabels;
};

const formatNumber = (value: string): string => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toLocaleString() : value;
};

const formatDay = (value: string): string =>
  formatDate(`${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6)}`);

export function buildSalesOrderColumnFilterDefs({
  view,
  priceVisible,
  vatRate,
  termsOn,
  invoiceIssuedLabel,
  labels,
}: BuildArgs): ColumnFilterDef<SalesOrder>[] {
  const money = (
    key: string,
    amount: (totals: ReturnType<typeof computeSalesOrderTotals>) => number,
  ): ColumnFilterDef<SalesOrder> => ({
    key,
    getValue: (o) => String(amount(computeSalesOrderTotals(o, vatRate))),
    getLabel: formatNumber,
    labels,
  });
  const orderNumber: ColumnFilterDef<SalesOrder> = {
    key: 'orderNumber',
    getValue: (o) => o.orderNumber,
    labels,
  };

  if (view === 'warehouse') {
    return [
      orderNumber,
      ...(priceVisible
        ? [
            money('financeSubtotal', (m) => m.subtotal),
            money('financeVat', (m) => m.vat),

            money('afterTax', (m) => m.subtotal + m.vat),
          ]
        : []),
      { key: 'customerPONumber', getValue: (o) => o.extra?.customerPONumber, labels },
    ];
  }

  if (view === 'finance') {
    return [
      orderNumber,
      ...(priceVisible && termsOn
        ? [
            {
              key: 'financeDueDate',
              getValue: (o: SalesOrder) => salesOrderDeadlineDay(o.extra).replaceAll('-', ''),
              getLabel: formatDay,
              labels,
            },
          ]
        : []),
      ...(priceVisible
        ? [
            money('financeSubtotal', (m) => m.subtotal),
            money('financeVat', (m) => m.vat),
            money('financeGrandTotal', (m) => m.grandTotal),
          ]
        : []),
      {
        key: 'financeInvoice',
        getValue: (o) => (o.extra?.invoiceIssued ? invoiceIssuedLabel : ''),
        labels,
      },
    ];
  }

  return [orderNumber, ...(priceVisible ? [money('totalIncl', (m) => m.grandTotal)] : [])];
}
