import { useCallback, useEffect, useState } from 'react';
import { transportOrderFetchWindow } from '@/pages/transport-orders/fetchWindow';
import { TRANSPORT_ORDER_RANGE_DAYS, transportOrderBundle } from '@/stores/useTransportOrderStore';
import type { TransportOrder } from '@/types';

type State = {
  loadedFor: number | null;
  orders: TransportOrder[];
  failedFor: number | null;
  refreshing: boolean;
};

export function useMonthRevenueOrders(monthStart: Date) {
  const monthKey = monthStart.getTime();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({
    loadedFor: null,
    orders: [],
    failedFor: null,
    refreshing: false,
  });

  useEffect(() => {
    let stale = false;
    const from = new Date(monthKey);
    from.setMonth(from.getMonth() - 2);
    const win = transportOrderFetchWindow(from, TRANSPORT_ORDER_RANGE_DAYS);
    transportOrderBundle
      .queryRange(win.from as Date, win.to as Date)
      .then((orders) => {
        if (!stale) setState({ loadedFor: monthKey, orders, failedFor: null, refreshing: false });
      })
      .catch(() => {
        if (!stale) setState((s) => ({ ...s, failedFor: monthKey, refreshing: false }));
      });
    return () => {
      stale = true;
    };
  }, [monthKey, attempt]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, failedFor: null, refreshing: true }));
    setAttempt((a) => a + 1);
  }, []);

  const loaded = state.loadedFor === monthKey;
  const failed = state.failedFor === monthKey;
  return {
    orders: loaded ? state.orders : null,
    loading: !failed && (!loaded || state.refreshing),
    failed,
    reload,
  };
}
