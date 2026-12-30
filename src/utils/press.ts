/** Middle of what was last pressed, by pointer or by keyboard. */
let last: { x: number; y: number } | null = null;

if (typeof window !== 'undefined') {
  window.addEventListener(
    'click',
    ({ target }) => {
      if (target instanceof Element) {
        const { left, top, width, height } = target.getBoundingClientRect();
        last = { x: left + width / 2, y: top + height / 2 };
      }
    },
    // Before anything opens.
    { capture: true },
  );
}

/** Where a dialog in the middle of the screen comes from: what opened it. */
export const originOfLastPress = (): string | undefined =>
  last
    ? `calc(50% + ${Math.round(last.x - window.innerWidth / 2)}px) calc(50% + ${Math.round(last.y - window.innerHeight / 2)}px)`
    : undefined;
