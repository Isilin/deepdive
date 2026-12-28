import { useEffect, useState, type RefObject } from 'react';

/** Whether an element has left the screen by its top. */
export const useIsPast = (element: RefObject<Element | null>): boolean => {
  const [isPast, setIsPast] = useState(false);
  useEffect(() => {
    if (!element.current) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) {
        setIsPast(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      }
    });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [element]);
  return isPast;
};
