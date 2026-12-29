import { useEffect } from 'react';

/**
 * Height the on-screen keyboard takes from the page, in --keyboard: what is
 * laid at the bottom of a phone stays above it.
 */
export const useKeyboardInset = () => {
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) {
      return;
    }
    const root = document.documentElement;
    const update = () => {
      // Zoomed in, the visible part is small without any keyboard.
      const hidden =
        seen.scale === 1
          ? window.innerHeight - seen.height - seen.offsetTop
          : 0;
      root.style.setProperty('--keyboard', `${Math.max(0, hidden)}px`);
    };
    update();
    seen.addEventListener('resize', update);
    seen.addEventListener('scroll', update);
    return () => {
      seen.removeEventListener('resize', update);
      seen.removeEventListener('scroll', update);
      root.style.removeProperty('--keyboard');
    };
  }, []);
};
