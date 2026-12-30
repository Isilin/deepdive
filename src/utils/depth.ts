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

/**
 * The name of a line becomes the title of the page it opens, and goes back to
 * its line on the way up. Each of the two pages holds one of them: the line
 * where it is there, the title otherwise.
 */
const subject =
  typeof CSSStyleSheet === 'undefined' ? null : new CSSStyleSheet();

export const carrySubject = (from: string | undefined, to: string) => {
  if (!subject || from === undefined) {
    return;
  }
  if (!document.adoptedStyleSheets.includes(subject)) {
    document.adoptedStyleSheets.push(subject);
  }
  const change = depthOf(to) - depthOf(from);
  const line = `main a[href=${JSON.stringify(change > 0 ? to : from)}] [data-subject]`;
  // Going down without such a line, there is nothing to carry.
  const isCarried =
    change < 0 || (change > 0 && document.querySelector(line) !== null);
  subject.replaceSync(
    isCarried
      ? `${line}, :root:not(:has(${line})) main h1 { view-transition-name: subject; }`
      : '',
  );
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
