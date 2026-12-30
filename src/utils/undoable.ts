import { useEffect, useEffectEvent, useRef, useState } from 'react';

/** Long enough to read what was pressed, and to change one's mind. */
const DELAY = 6_000;

/**
 * An action the server cannot take back: it only leaves after a moment, or
 * as one goes to another page. A tab closed meanwhile sends nothing.
 */
export const useUndoable = (run: () => void) => {
  const [isWaiting, setIsWaiting] = useState(false);
  /** Neither sent nor given up. */
  const isDue = useRef(false);
  const send = useEffectEvent(() => {
    if (isDue.current) {
      isDue.current = false;
      run();
    }
  });
  useEffect(() => {
    if (!isWaiting) {
      return;
    }
    const timer = setTimeout(() => {
      send();
      setIsWaiting(false);
    }, DELAY);
    return () => {
      clearTimeout(timer);
      send();
    };
  }, [isWaiting]);
  return {
    isWaiting,
    start: () => {
      isDue.current = true;
      setIsWaiting(true);
    },
    cancel: () => {
      isDue.current = false;
      setIsWaiting(false);
    },
  };
};
