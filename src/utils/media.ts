import { useSyncExternalStore } from 'react';

/** Whether the screen matches a media query, now and when it changes. */
export const useMediaQuery = (query: string): boolean =>
  useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
  );

/** The layout of a phone held upright: bars at the top and the bottom. */
export const PHONE =
  '(max-width: 599px), (max-width: 760px) and (min-height: 501px)';

/**
 * Half a screen, beside the game: the header of a dive goes on two lines. The
 * more there is beside its title, the wider the screen that still needs them.
 */
export const twoLinesUpTo = (width: number) =>
  `(min-width: 761px) and (max-width: ${width}px) and (min-height: 501px)`;

/** That, or a phone on its side: room for what matters only. */
export const COMPACT = '(max-width: 760px), (max-height: 500px)';
