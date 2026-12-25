import { useEffect, useState } from 'react';

/** The time on the clock of the server, as it goes. */
export const useNow = (clockOffset: number): number => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    // Oftener than it is shown: a second is never skipped.
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, []);
  return now + clockOffset;
};
