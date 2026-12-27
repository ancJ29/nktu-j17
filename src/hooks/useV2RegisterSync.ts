import { useEffect } from 'react';
import { resolveClientCode } from '@/config/client-code';
import { createRegisterSync, type SyncedRegister, type SyncedSet } from '@/stores/v2RegisterSync';
import { useLookupV2Store } from '@/stores/useLookupV2Store';
import { cacheGet, cacheSet } from '@/utils/appCache';
import { featureFlags } from '@/utils/features';

export const V2_SYNC_INTERVAL_MS = 60_000;

const sync = createRegisterSync(
  {
    lookups: { store: () => useLookupV2Store, enabled: () => featureFlags.lookupV2.enabled },
  },
  {
    read: () => cacheGet('v2s') as SyncedSet | null | undefined,
    write: (value) => cacheSet('v2s', value satisfies { c: string; r: SyncedRegister[] }),
  },
);

export function useV2RegisterSync(): void {
  useEffect(() => {
    const clientCode = resolveClientCode();
    const stopWatching = sync.watch(clientCode);

    const tick = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void sync.tick(clientCode);
    };
    tick();
    const interval = setInterval(tick, V2_SYNC_INTERVAL_MS);
    const onVisible = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopWatching();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
}
