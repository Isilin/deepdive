import { useLayoutEffect, useRef, type RefObject } from 'react';

import { prefersReducedMotion } from './depth';

/** Lines come from where they were, but never from across the page. */
const REACH = 72;
const TIMING = { duration: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };

/** How far a line starts from its new place, on the side it comes from. */
export const glideFrom = (before: number, after: number): number =>
  Math.min(REACH, Math.max(-REACH, before - after));

/**
 * The lines of a list go to their new places when `order` changes, and only
 * then: searching or a fresh answer moves nothing.
 */
export const useGlide = <T extends HTMLElement>(
  order: string | undefined,
): RefObject<T | null> => {
  const list = useRef<T>(null);
  const last = useRef<{
    order: string | undefined;
    places: Map<HTMLElement, number>;
  } | null>(null);
  // After each render: the places must be known before the order changes.
  useLayoutEffect(() => {
    const lines = [...(list.current?.querySelectorAll('li') ?? [])];
    const places = new Map(lines.map((line) => [line, line.offsetTop]));
    const before = last.current;
    last.current = { order, places };
    if (!before || before.order === order || prefersReducedMotion()) {
      return;
    }
    for (const [line, place] of places) {
      const { top, bottom } = line.getBoundingClientRect();
      const from = glideFrom(before.places.get(line) ?? place, place);
      if (from === 0 || bottom < 0 || top > window.innerHeight) {
        continue;
      }
      const isFar = Math.abs(from) === REACH;
      line.animate(
        [
          { transform: `translateY(${from}px)`, opacity: isFar ? 0 : 1 },
          { transform: 'none', opacity: 1 },
        ],
        TIMING,
      );
    }
  });
  return list;
};
