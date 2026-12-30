/** Who holds each place, a key for each; null: it left, nobody came since. */
export type Slots = ReadonlyArray<string | null>;

/**
 * A program keeps its place, thus its key, for the whole dive. One that comes
 * takes the first free place: that of the program it replaces. The same array
 * when nothing moves.
 */
export const keepSlots = (
  known: Slots,
  loaded: ReadonlyArray<string>,
): Slots => {
  const slots = known.map((id) =>
    id !== null && loaded.includes(id) ? id : null,
  );
  for (const id of loaded) {
    if (!slots.includes(id)) {
      const free = slots.indexOf(null);
      slots[free === -1 ? slots.length : free] = id;
    }
  }
  return slots.length === known.length &&
    slots.every((id, index) => id === known[index])
    ? known
    : slots;
};
