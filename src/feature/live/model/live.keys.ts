/** Programs with a key of their own. */
export const KEYED = 9;

export type LiveKey = { program: number } | { pv: -1 | 1 } | { panel: -1 | 1 };

/**
 * What a key asks for: 1 to 9, the program at that place; B or −, one PV
 * less; S or +, one more; an arrow, the panel before or after. Digits go by their key: on a French keyboard they
 * need Shift, and what 6 types without it is a minus.
 */
export const readKey = ({
  code,
  key,
}: Pick<KeyboardEvent, 'code' | 'key'>): LiveKey | null => {
  const digit =
    /^Digit([1-9])$/.exec(code) ??
    // Without its lock, the pad moves the page.
    (/^[1-9]$/.test(key) ? /^Numpad([1-9])$/.exec(code) : null);
  if (digit) {
    return { program: Number(digit[1]) - 1 };
  }
  if (code.startsWith('Digit')) {
    return null;
  }
  switch (key.toLowerCase()) {
    case 'arrowleft':
      return { panel: -1 };
    case 'arrowright':
      return { panel: 1 };
    case 'b':
    case '-':
      return { pv: -1 };
    case 's':
    case '+':
      return { pv: 1 };
    default:
      return null;
  }
};
