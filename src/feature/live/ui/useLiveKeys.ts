import { useEffect, useState } from 'react';

import { readKey, type LiveKey } from '../model/live.keys';

import { useMediaQuery } from '@/utils/media';

/**
 * What takes the keys for itself: a field, an open menu, a dialog. A sheet
 * read beside the dive does not.
 */
const BUSY =
  'input:not([type="checkbox"]), textarea, select, [contenteditable], [role="dialog"]:not([data-beside]), [role="alertdialog"], [role="menu"], [role="listbox"]';

/**
 * Calls back with what a key of the live asks for, wherever the page is.
 * `false`: it was not for them.
 */
export const useLiveKeys = (
  isEnabled: boolean,
  onKey: (key: LiveKey) => boolean,
) => {
  useEffect(() => {
    if (!isEnabled) {
      return;
    }
    const listen = (event: KeyboardEvent) => {
      const { target, repeat, ctrlKey, altKey, metaKey } = event;
      if (
        event.defaultPrevented ||
        repeat ||
        ctrlKey ||
        altKey ||
        metaKey ||
        (target instanceof Element && target.closest(BUSY))
      ) {
        return;
      }
      const key = readKey(event);
      if (key && onKey(key)) {
        event.preventDefault();
      }
    };
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  });
};

/** The last panel that took the focus, by a click or by the keyboard. */
export const useChosenPanel = (): string | undefined => {
  const [chosen, setChosen] = useState<string>();
  useEffect(() => {
    const follow = ({ target }: FocusEvent) => {
      const panel =
        target instanceof Element
          ? target.closest<HTMLElement>('[data-diver]')
          : null;
      if (panel) {
        setChosen(panel.dataset.diver);
      }
    };
    document.addEventListener('focusin', follow);
    return () => document.removeEventListener('focusin', follow);
  }, []);
  return chosen;
};

const STORAGE = 'deepdive.raccourcis';
const OFF = 'non';

/** Blocked storage must not take the dive with it. */
const readChoice = () => {
  try {
    return localStorage.getItem(STORAGE) !== OFF;
  } catch {
    return true;
  }
};

/** Whether the keys act: a letter typed by mistake must be avoidable. */
export const useKeysChoice = () => {
  // Where there is no keyboard, no word of it.
  const hasKeyboard = useMediaQuery('(hover: hover) and (pointer: fine)');
  const [isOn, setIsOn] = useState(readChoice);
  const choose = (next: boolean) => {
    setIsOn(next);
    try {
      if (next) {
        localStorage.removeItem(STORAGE);
      } else {
        localStorage.setItem(STORAGE, OFF);
      }
    } catch {
      // Kept until the page is left.
    }
  };
  return { hasKeyboard, isOn, choose };
};
