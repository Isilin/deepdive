import { useRef, useState } from 'react';

/** Whether a form holds changes that are not saved. */
export const useUnsaved = () => {
  const [isUnsaved, setIsUnsaved] = useState(false);
  // Read when leaving: a form just saved lets go before the next render.
  const latest = useRef(false);
  const mark = (value: boolean) => {
    latest.current = value;
    setIsUnsaved(value);
  };
  return {
    isUnsaved,
    isDirty: () => latest.current,
    touch: () => mark(true),
    settle: () => mark(false),
  };
};
