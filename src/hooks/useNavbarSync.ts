import { pcUserStorage, PcStorageKey } from '@/utils/storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isIPad } from '@/utils/isIPad';

export const FOLDED_MENU_BELOW_PX = 1200;

export function shouldFoldNavbar(ipad: boolean, viewportWidth: number): boolean {
  return ipad && viewportWidth < FOLDED_MENU_BELOW_PX;
}

type UseNavbarSyncOptions = {
  isProfileLoaded: boolean;
};

export function useNavbarSync({ isProfileLoaded }: UseNavbarSyncOptions) {
  const [foldedHere] = useState(() => shouldFoldNavbar(isIPad(), window.innerWidth));
  const [navbarOpened, setNavbarOpened] = useState(!foldedHere);
  const hasAppliedSettings = useRef(false);

  useEffect(() => {
    if (foldedHere || !isProfileLoaded || hasAppliedSettings.current) return;
    hasAppliedSettings.current = true;

    const saved = pcUserStorage.get<boolean>(PcStorageKey.NAVBAR_OPENED);
    if (saved !== null) {
      setNavbarOpened(saved);
    } else {
      pcUserStorage.set(PcStorageKey.NAVBAR_OPENED, true);
    }
  }, [isProfileLoaded, foldedHere]);

  const toggleNavbar = useCallback(() => {
    setNavbarOpened((prev) => {
      const next = !prev;
      if (!foldedHere) pcUserStorage.set(PcStorageKey.NAVBAR_OPENED, next);
      return next;
    });
  }, [foldedHere]);

  return { navbarOpened, toggleNavbar };
}
