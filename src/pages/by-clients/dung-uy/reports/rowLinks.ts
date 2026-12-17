import { transportOrderListLink } from '@/pages/transport-orders/useTransportOrderListFilters';
import { monthRange } from './buildTransportRevenue';

export type RowTable = 'customers' | 'trucks' | 'drivers';

const PREFIX: Record<RowTable, string> = { customers: 'c:', trucks: 't:', drivers: 'd:' };

export function rowListLink(table: RowTable, rowKey: string, monthStart: Date): string | null {
  const prefix = PREFIX[table];
  if (!rowKey.startsWith(prefix)) return null;
  const id = rowKey.slice(prefix.length).trim();
  if (!id || id === 'undefined') return null;
  const { from, to } = monthRange(monthStart);
  return transportOrderListLink({
    ...(table === 'customers' ? { customerCode: id } : {}),
    ...(table === 'trucks' ? { truckId: id } : {}),
    ...(table === 'drivers' ? { driverId: id } : {}),
    from,
    to,
  });
}
