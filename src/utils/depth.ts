import { useEffect } from 'react';

/** How far a page is under the four places of the menu. */
export const depthOf = (pathname: string): number =>
  Math.min(3, Math.max(0, pathname.split('/').filter(Boolean).length - 1));

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Which way the page changes: see `index.css`. */
export const transitionBetween = (
  from: string | undefined,
  to: string,
): string[] | false => {
  if (from === undefined || from === to || prefersReducedMotion()) {
    return false;
  }
  const change = depthOf(to) - depthOf(from);
  return [change > 0 ? 'deeper' : change < 0 ? 'higher' : 'across'];
};

/** While a dive is under way on the page, the light of the Grid turns. */
export const useLiveLight = () => {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.dive = 'live';
    return () => {
      delete root.dataset.dive;
    };
  }, []);
};
