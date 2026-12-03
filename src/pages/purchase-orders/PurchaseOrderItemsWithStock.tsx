import {
  PurchaseOrderItemsListMobile,
  PurchaseOrderItemsTableDesktop,
  type PurchaseOrderItemsProps,
} from './PurchaseOrderItemsTable';
import { usePurchaseOrderLineStock } from './usePurchaseOrderLineStock';

export function PurchaseOrderItemsWithStock({
  mobile,
  ...props
}: Omit<PurchaseOrderItemsProps, 'stockOf'> & { readonly mobile: boolean }) {
  const stockOf = usePurchaseOrderLineStock(props.order);
  const Lines = mobile ? PurchaseOrderItemsListMobile : PurchaseOrderItemsTableDesktop;
  return <Lines {...props} stockOf={stockOf} />;
}
