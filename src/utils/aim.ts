import type { FocusEvent } from 'react';

/**
 * For a button: says its `cost` while it is under the pointer, or reached by
 * keyboard. The focus that a click hands to the next line says nothing.
 */
export const aimAt = (cost: number, onAim?: (cost: number) => void) => ({
  onPointerEnter: () => onAim?.(cost),
  onPointerLeave: () => onAim?.(0),
  onFocus: ({ currentTarget }: FocusEvent<HTMLElement>) => {
    if (currentTarget.matches(':focus-visible')) {
      onAim?.(cost);
    }
  },
  onBlur: () => onAim?.(0),
});
