import { logger } from '@credo/base-ui/utils';
import { purchaseOrderBundle } from '@/stores/usePurchaseOrderStore';

export async function linkSalesOrderToPurchaseOrder(
  purchaseOrderId: string,
  salesOrder: { id: string; number: string },
): Promise<void> {
  let failure: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { item } = await purchaseOrderBundle.fetchById(purchaseOrderId);
      if (item.salesOrderId === salesOrder.id) return;
      await purchaseOrderBundle.updateSafely({
        id: item.id,
        version: item.version,
        patch: { salesOrderId: salesOrder.id, salesOrderNumber: salesOrder.number },
      });
      return;
    } catch (err) {
      failure = err;
    }
  }
  logger.error('Linking a sales order to its purchase order failed:', failure);
}
