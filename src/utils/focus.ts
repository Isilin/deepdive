import { useCallback, useEffect, useRef, type RefCallback } from 'react';

/** What held the focus has left the page, or was disabled. */
const isFocusLost = () =>
  document.activeElement === null || document.activeElement === document.body;

/**
 * The title of a page takes the focus when what held it left with the page
 * before: a screen reader says where one is, Tab goes on from there. A page
 * just loaded leaves it alone: the menu comes first.
 */
export const useTitleFocus = () => {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (navigator.userActivation.hasBeenActive && isFocusLost()) {
      title.current?.focus({ preventScroll: true });
    }
  }, []);
  return title;
};

const LINES = '[data-lines]';
const TITLE = '[data-title]';

/** Those of this list, not of a list inside one of them. */
const linesOf = (list: HTMLElement) =>
  [...list.querySelectorAll('li')].filter(
    (line) => line.closest(LINES) === list,
  );

interface Held {
  button: HTMLButtonElement;
  list: HTMLElement;
  line: HTMLElement | null;
  /** Of its line; -1: it is beside them. */
  index: number;
  /** By mouse or by thumb: the page must not move under it. */
  isPointer: boolean;
  /** It could not be pressed for a while: it lost the focus, not its place. */
  wasDisabled: boolean;
}

/** The same button on the line that took this place, or on the last one. */
const nextTo = (
  { button, list, line, index }: Held,
  holder: HTMLElement,
): HTMLElement | null => {
  // Gone with its last line: the panel around it is left.
  if (!list.isConnected) {
    return holder.closest('section')?.querySelector<HTMLElement>(TITLE) ?? null;
  }
  // Taken back where it was given: its line offers it again.
  if (button.dataset.act === 'remove' && line?.isConnected) {
    const again = line.querySelector<HTMLElement>('[data-act]');
    if (again) {
      return again;
    }
  }
  const title = list.matches('[tabindex]')
    ? list
    : list.querySelector<HTMLElement>(TITLE);
  if (index < 0) {
    return title;
  }
  const buttons = linesOf(list).map((line) =>
    line.querySelector<HTMLElement>(`[data-act="${button.dataset.act}"]`),
  );
  const after = buttons.slice(index).find((found) => found !== null);
  const before = buttons
    .slice(0, index)
    .reverse()
    .find((found) => found !== null);
  return after ?? before ?? title;
};

/**
 * A button that takes its own line away takes the focus with it: it goes to
 * the same button of the next line, or to the title once none is left. Returns
 * the ref of what holds the lists, and always stays. Such a button has a
 * `data-act`. A list is marked `data-lines`; it takes the focus itself with a
 * `tabIndex={-1}`, or has a title that does, marked `data-title`. A button
 * beside the lines gives the focus to the title.
 */
export const useLineFocus = <T extends HTMLElement>(): RefCallback<T> => {
  const around = useRef<T>(null);
  const held = useRef<Held | null>(null);
  // After each render: that is when a line goes.
  useEffect(() => {
    const last = held.current;
    if (!last || !around.current || !isFocusLost()) {
      return;
    }
    const { button, isPointer } = last;
    if (button.isConnected) {
      if (button.disabled) {
        last.wasDisabled = true;
        return;
      }
      held.current = null;
      if (last.wasDisabled) {
        button.focus({ preventScroll: isPointer });
      }
      return;
    }
    const next = nextTo(last, around.current);
    // Until the answer comes, nothing there can be pressed.
    if (!next?.matches(':disabled')) {
      held.current = null;
      next?.focus({ preventScroll: isPointer });
    }
  });
  return useCallback((element) => {
    if (!element) {
      return;
    }
    around.current = element;
    const remember = ({ target }: FocusEvent) => {
      const button =
        target instanceof HTMLButtonElement && target.dataset.act
          ? target
          : null;
      const list = button?.closest<HTMLElement>(LINES);
      const line = button?.closest('li');
      held.current =
        button && list
          ? {
              button,
              list,
              line: line ?? null,
              index: line ? linesOf(list).indexOf(line) : -1,
              isPointer: !button.matches(':focus-visible'),
              wasDisabled: false,
            }
          : null;
    };
    element.addEventListener('focusin', remember);
    return () => {
      element.removeEventListener('focusin', remember);
      around.current = null;
    };
  }, []);
};
