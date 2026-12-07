import { useEffect, useMemo } from 'react';
import { useEmployeeStore } from '@/stores/useEmployeeStore';

export function usePaymentStaff() {
  const { items, loadAll, initialized } = useEmployeeStore();
  useEffect(() => {
    if (!initialized) loadAll();
  }, [initialized, loadAll]);
  return useMemo(() => new Map(items.map((e) => [e.id, e] as const)), [items]);
}
