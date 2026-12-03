import { useEffect, useState } from 'react';
import { logger } from '@credo/base-ui/utils';
import { cMngtConnector } from '@credo/connectors/connector';
import type { SalesOrder } from '@/types';
import type { LinkedSalesOrder } from './purchaseOrderSalesOrderSeed';

export function useLinkedSalesOrder(salesOrderId: string | undefined): LinkedSalesOrder {
  const [read, setRead] = useState<{ id: string; result: LinkedSalesOrder } | null>(null);
  useEffect(() => {
    if (!salesOrderId) return;
    let cancelled = false;
    cMngtConnector
      .getSalesOrderById({ id: salesOrderId })
      .then((res): LinkedSalesOrder => ({ kind: 'ok', order: res.salesOrder as SalesOrder }))
      .catch((err): LinkedSalesOrder => {
        logger.error('Reading the sales order of a purchase order failed:', err);
        return { kind: 'unreadable' };
      })
      .then((result) => {
        if (!cancelled) setRead({ id: salesOrderId, result });
      });
    return () => {
      cancelled = true;
    };
  }, [salesOrderId]);

  if (!salesOrderId) return { kind: 'none' };
  return read?.id === salesOrderId ? read.result : { kind: 'pending' };
}
