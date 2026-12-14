import { useEffect, useRef, useState } from 'react';
import type { DateRangeValue } from '@/types/date-range';
import type { DeliveryRequest } from '@/types';
import {
  setDeliveryRequestQueryRange,
  useDeliveryRequestStore,
} from '@/stores/useDeliveryRequestStore';

function nextStoreIdle(): Promise<void> {
  return new Promise((resolve) => {
    const unsubscribe = useDeliveryRequestStore.subscribe((s) => {
      if (s.loading) return;
      unsubscribe();
      resolve();
    });
  });
}

export function buildOrdersWithDR(
  deliveryRequests: readonly Pick<DeliveryRequest, 'salesOrderId' | 'extra'>[],
): Set<string> {
  const ids = new Set<string>();
  for (const dr of deliveryRequests) {
    if (dr.salesOrderId && !dr.extra?.isDeleted) ids.add(dr.salesOrderId);
  }
  return ids;
}

export function useDeliveryRequestSync({
  needed,
  fetchRange,
  filterOn,
  onLoadFailed,
}: {
  readonly needed: boolean;
  readonly fetchRange: DateRangeValue;

  readonly filterOn: boolean;
  readonly onLoadFailed: () => void;
}): { readonly ready: boolean; readonly coversRange: boolean } {
  const fromKey = fetchRange.from?.getTime() ?? 0;
  const [ready, setReady] = useState(false);
  const [coveredFromKey, setCoveredFromKey] = useState<number | null>(null);

  const syncedFromRef = useRef<number | null>(null);

  const failedFromRef = useRef<number | null>(null);

  const runRef = useRef(0);

  const latestRef = useRef({ filterOn, onLoadFailed });
  useEffect(() => {
    latestRef.current = { filterOn, onLoadFailed };
  });

  useEffect(() => {
    if (!needed || syncedFromRef.current === fromKey) return;
    if (failedFromRef.current === fromKey && !filterOn) return;
    syncedFromRef.current = fromKey;
    failedFromRef.current = null;
    const run = ++runRef.current;
    const superseded = () => runRef.current !== run;
    void (async () => {
      while (useDeliveryRequestStore.getState().loading) {
        await nextStoreIdle();
        if (superseded()) return;
      }

      setCoveredFromKey(null);
      setDeliveryRequestQueryRange(fetchRange.from, fetchRange.to);

      await useDeliveryRequestStore.getState().forceRefresh();
      if (superseded()) return;

      const failed = useDeliveryRequestStore.getState().error !== null;
      setReady(true);
      setCoveredFromKey(failed ? null : fromKey);
      if (failed) {
        syncedFromRef.current = null;
        failedFromRef.current = fromKey;
        if (latestRef.current.filterOn) latestRef.current.onLoadFailed();
      }
    })();
  }, [needed, fromKey, fetchRange, filterOn]);

  return { ready, coversRange: coveredFromKey === fromKey };
}
