import { useEffect } from 'react';

/**
 * Keeps a phone awake while the screen shows something to watch. The browser
 * takes the lock back when the page is hidden: it is asked again on return.
 * Refused (battery saver) or unknown, the phone sleeps as usual.
 */
export const useWakeLock = () => {
  useEffect(() => {
    // A computer beside it is already kept awake by the game.
    if (
      !('wakeLock' in navigator) ||
      !window.matchMedia('(pointer: coarse)').matches
    ) {
      return;
    }
    let lock: WakeLockSentinel | null = null;
    let isGone = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      try {
        const granted = await navigator.wakeLock.request('screen');
        if (isGone) {
          await granted.release();
        } else {
          lock = granted;
        }
      } catch {
        // Not a problem of the dive: nothing to say.
      }
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      isGone = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release();
    };
  }, []);
};
