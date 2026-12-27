import { useCallback, useEffect, useRef } from 'react';

import { notifications } from '@mantine/notifications';
import { reloadPage } from '../utils/misc';

const LAST_UPDATE_CHECK_KEY = '__VERSION_CHECK_TIMESTAMP__';

export type UsePWALabels = {
  offlineReady: string;
  appAvailableOffline: string;
};

export type UsePWAOptions = {
  bundledBuild: string;

  sw: {
    offlineReady: boolean;
    needRefresh: boolean;
    updateServiceWorker: (reloadPage?: boolean) => Promise<void>;
  };

  labels?: Partial<UsePWALabels>;

  successColor?: string;
};

const isSafari = () => {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes('safari') && !ua.includes('chrome') && !ua.includes('android');
};

const isStandalone = () => {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  );
};

const clearSafariCaches = async () => {
  if ('caches' in window) {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
  }
};

const isDev = typeof window !== 'undefined' && window.location.hostname === 'localhost';

let lastCheck = Number(localStorage.getItem(LAST_UPDATE_CHECK_KEY) ?? 0);
if (isNaN(lastCheck)) {
  lastCheck = 0;
}

export function usePWA({ bundledBuild, sw, labels, successColor }: UsePWAOptions) {
  const { offlineReady, needRefresh, updateServiceWorker } = sw;
  const notifSuccessColor = successColor ?? 'primary';

  const {
    offlineReady: offlineReadyLabel = 'Offline Ready',
    appAvailableOffline = 'App is available offline',
  } = labels ?? {};

  const updateCheckInterval = useRef<number | undefined>(undefined);
  const lastUpdateTime = useRef<number>(0);
  const lastDetectedBuild = useRef<string>('');

  const checkForUpdates = useCallback(async () => {
    if (isDev) return;
    const LIMIT = 30e3;
    if (Date.now() - lastCheck < LIMIT) return;
    lastCheck = Date.now();

    try {
      const remoteBuild = await fetchRemoteBuild();
      if (!remoteBuild) return;

      if (remoteBuild === bundledBuild) return;

      console.log('New build detected:', remoteBuild, '(running:', bundledBuild, ')');

      const now = Date.now();
      const isSameBuild = lastDetectedBuild.current === remoteBuild;
      if (isSameBuild && now - lastUpdateTime.current < 10 * 60 * 1000) return;

      lastUpdateTime.current = now;
      lastDetectedBuild.current = remoteBuild;

      if (isSafari() && isStandalone()) {
        await clearSafariCaches();
      } else {
        setTimeout(() => {
          const now = Date.now();
          localStorage.setItem(LAST_UPDATE_CHECK_KEY, now.toString());
          updateServiceWorker(true);
          reloadPage('PWA update detected');
        }, 3000);
      }
    } catch (error) {
      console.error('Failed to check for updates:', error);
    }
  }, [updateServiceWorker, bundledBuild]);

  useEffect(() => {
    void checkForUpdates();

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        void checkForUpdates();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    updateCheckInterval.current = window.setInterval(checkForUpdates, 30 * 60 * 1000);

    return () => {
      if (updateCheckInterval.current) {
        window.clearInterval(updateCheckInterval.current);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [checkForUpdates]);

  useEffect(() => {
    if (needRefresh) {
      const now = Date.now();
      if (now - lastUpdateTime.current < 5 * 60 * 1000) return;

      setTimeout(() => {
        updateServiceWorker(true);
        reloadPage('PWA update detected');
      }, 3000);

      lastUpdateTime.current = now;
    }
  }, [needRefresh, updateServiceWorker]);

  useEffect(() => {
    if (offlineReady) {
      notifications.show({
        title: offlineReadyLabel,
        message: appAvailableOffline,
        color: notifSuccessColor,
      });
    }
  }, [offlineReady, offlineReadyLabel, appAvailableOffline, notifSuccessColor]);

  return { checkForUpdates };
}

let cachedRemote: { build: string; fetchedAt: number } | null = null;

async function fetchRemoteBuild(retries = 3): Promise<string | null> {
  if (cachedRemote && cachedRemote.fetchedAt > Date.now() - 60e3) {
    return cachedRemote.build;
  }

  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(`/build-info.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!response.ok) throw new Error(`Failed to fetch build-info: ${response.status}`);

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('json')) {
        throw new Error(
          `build-info.json is not being served (content-type: ${contentType || 'none'}). ` +
            'The deploy is missing dist/build-info.json, so update detection is disabled.',
        );
      }

      const data: { buildHash: string; buildTimestamp: string } = await response.json();
      const build = `${data.buildHash}_${data.buildTimestamp}`;
      cachedRemote = { build, fetchedAt: Date.now() };
      return build;
    } catch (error) {
      console.error(`Failed to fetch build-info (attempt ${i + 1}/${retries}):`, error);
      if (i === retries - 1) {
        console.error(
          '[pwa] Update detection is DISABLED — /build-info.json is unreadable. ' +
            'Users will keep running the build they already have.',
        );
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * Math.pow(2, i)));
    }
  }
  return null;
}
