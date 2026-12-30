import { useEffect, useState } from 'react';

import { keepSlots, type Slots } from '../model/live.slots';

import type { LiveProgram } from '@server/feature/live/live.schema';

const PREFIX = 'deepdive.touches.';

/** Kept for a page that reloads. Blocked storage must not stop the dive. */
const readSlots = (key: string): Slots => {
  try {
    const kept: unknown = JSON.parse(
      sessionStorage.getItem(PREFIX + key) ?? '[]',
    );
    return Array.isArray(kept)
      ? kept.map((id) => (typeof id === 'string' ? id : null))
      : [];
  } catch {
    return [];
  }
};

/** The implant of a diver, each program in the place it keeps. */
export const useSlots = (
  key: string,
  loaded: ReadonlyArray<LiveProgram>,
): ReadonlyArray<LiveProgram | null> => {
  const [known, setKnown] = useState(() => readSlots(key));
  const slots = keepSlots(
    known,
    loaded.map(({ id }) => id),
  );
  if (slots !== known) {
    setKnown(slots);
  }
  useEffect(() => {
    try {
      sessionStorage.setItem(PREFIX + key, JSON.stringify(slots));
    } catch {
      // Kept until the page is left.
    }
  }, [key, slots]);
  return slots.map((id) => loaded.find((program) => program.id === id) ?? null);
};
