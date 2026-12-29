import { useState } from 'react';

const SHOWN_KEY = 'cmngt:fuel-tanks-adjustments-shown';

function readShown(): boolean {
  try {
    return localStorage.getItem(SHOWN_KEY) === '1';
  } catch {
    return false;
  }
}

export function useShowAdjustments(): [boolean, (shown: boolean) => void] {
  const [shown, setShown] = useState(readShown);
  const set = (next: boolean) => {
    setShown(next);
    try {
      if (next) localStorage.setItem(SHOWN_KEY, '1');
      else localStorage.removeItem(SHOWN_KEY);
    } catch {
      // Preference only — losing it costs one more click, never data.
    }
  };
  return [shown, set];
}
