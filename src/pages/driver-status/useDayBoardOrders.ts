import { useCallback, useEffect, useState } from 'react';
import { transportOrderFetchWindow } from '@/pages/transport-orders/fetchWindow';
import { transportOrderBundle } from '@/stores/useTransportOrderStore';
import type { TransportOrder } from '@/types';

type State = {
  loadedFor: string | null;
  orders: TransportOrder[];
  failedFor: string | null;
  refreshing: boolean;
};

export function useDayBoardOrders(day: string) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({
    loadedFor: null,
    orders: [],
    failedFor: null,
    refreshing: false,
  });

  useEffect(() => {
    let stale = false;
    const win = transportOrderFetchWindow(new Date(`${day}T12:00:00+07:00`), 0);
    transportOrderBundle
      .queryRange(win.from as Date, win.to as Date)
      .then((orders) => {
        if (!stale) setState({ loadedFor: day, orders, failedFor: null, refreshing: false });
      })
      .catch(() => {
        if (!stale) setState((s) => ({ ...s, failedFor: day, refreshing: false }));
      });
    return () => {
      stale = true;
    };
  }, [day, attempt]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, failedFor: null, refreshing: true }));
    setAttempt((a) => a + 1);
  }, []);

  const loaded = state.loadedFor === day;
  const failed = state.failedFor === day;
  return {
    orders: loaded ? state.orders : null,
    loading: !failed && (!loaded || state.refreshing),
    failed,
    reload,
  };
}
