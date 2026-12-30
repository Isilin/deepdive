import { useState } from 'react';

type Way = 'up' | 'down';

/** Which way a figure last went since it is on the page; none at first. */
export const useChanged = (value: number): Way | undefined => {
  const [last, setLast] = useState<{ value: number; way?: Way }>({ value });
  if (last.value === value) {
    return last.way;
  }
  const way = value > last.value ? 'up' : 'down';
  setLast({ value, way });
  return way;
};
