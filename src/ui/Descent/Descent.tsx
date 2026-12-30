import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { LogoMark } from '../Icon';
import styles from './Descent.module.css';

import { prefersReducedMotion } from '@/utils/depth';

const OPENED = 'deepdive.opened';

/** Rings of the shaft, one behind the other, and lines down its wall. */
const RINGS = 16;
const LINES = 28;
const SPACING = 1;

/** The opening is on screen: a dive needs no fall of its own under it. */
let isOpening = false;

const wasOpened = () => {
  try {
    return sessionStorage.getItem(OPENED) !== null;
  } catch {
    // No storage: better no fall than one at each page.
    return true;
  }
};

const rememberOpening = () => {
  try {
    sessionStorage.setItem(OPENED, '1');
  } catch {
    // It is only an entrance.
  }
};

/** The shaft from inside, `travelled` rings down. */
const drawShaft = (
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  travelled: number,
) => {
  const { width, height } = canvas;
  const reach = Math.hypot(width, height) * 0.42;
  const x = width / 2;
  const y = height / 2;
  context.clearRect(0, 0, width, height);
  context.lineCap = 'round';

  const offset = travelled % SPACING;
  const first = Math.floor(travelled / SPACING);
  for (let i = RINGS; i >= 0; i -= 1) {
    const distance = i * SPACING + SPACING - offset;
    const radius = reach / distance;
    const near = 1 - distance / (RINGS + 1);
    // One in three is wide, and each has a gap of its own.
    const isWide = (first + i) % 3 === 0;
    const gap = (first + i) * 1.9;
    context.globalAlpha = Math.max(0, near) ** 1.6;
    context.lineWidth = Math.max(0.5, (isWide ? 7 : 2) / distance);
    context.beginPath();
    context.arc(x, y, radius, gap, gap + Math.PI * (isWide ? 1.55 : 1.9));
    context.stroke();
  }
  context.lineWidth = 1;
  for (let i = 0; i < LINES; i += 1) {
    const angle = (i / LINES) * Math.PI * 2;
    // Each line is cut, and its pieces come up with the fall.
    const start = ((i * 0.618) % 1) * 6 + 1.2;
    const at = 0.35 + ((start - (travelled % 6) + 6) % 6);
    const from = reach / (at + 0.9);
    const to = reach / at;
    context.globalAlpha = Math.min(0.6, 0.9 / (at + 0.5));
    context.beginPath();
    context.moveTo(x + Math.cos(angle) * from, y + Math.sin(angle) * from);
    context.lineTo(x + Math.cos(angle) * to, y + Math.sin(angle) * to);
    context.stroke();
  }
};

const useShaft = (duration: number, depth: number) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || prefersReducedMotion()) {
      return;
    }
    const scale = Math.min(1.5, window.devicePixelRatio);
    canvas.width = Math.round(window.innerWidth * scale);
    canvas.height = Math.round(window.innerHeight * scale);
    context.strokeStyle = getComputedStyle(canvas).color;
    let frame = 0;
    let startedAt: number | null = null;
    const draw = (now: number) => {
      startedAt ??= now;
      const progress = Math.min(1, (now - startedAt) / duration);
      // Slow at the edge, then the fall takes over.
      drawShaft(canvas, context, depth * progress ** 2.2);
      if (progress < 1) {
        frame = requestAnimationFrame(draw);
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [duration, depth]);
  return ref;
};

/** Longer than the animations of the style sheet, in case one never ends. */
const OPENING_MS = 1600;
const DIVE_MS = 950;

/**
 * The fall into the Grid as the app opens, once per tab. Any press or key
 * ends it; the app loads underneath meanwhile.
 */
export const Opening = () => {
  const [isShown, setIsShown] = useState(() => !wasOpened());
  useEffect(() => {
    if (!isShown) {
      return;
    }
    isOpening = true;
    const end = () => {
      rememberOpening();
      setIsShown(false);
    };
    const timer = window.setTimeout(end, OPENING_MS);
    window.addEventListener('keydown', end);
    return () => {
      isOpening = false;
      window.clearTimeout(timer);
      window.removeEventListener('keydown', end);
    };
  }, [isShown]);
  return isShown ? (
    <OpeningShaft
      onSkip={() => {
        rememberOpening();
        setIsShown(false);
      }}
    />
  ) : null;
};

const OpeningShaft = ({ onSkip }: { onSkip: () => void }) => {
  const canvas = useShaft(OPENING_MS, 13);
  return (
    <div className={styles.opening} aria-hidden="true" onPointerDown={onSkip}>
      <canvas ref={canvas} />
      <LogoMark className={styles.mark} width={72} height={72} />
    </div>
  );
};

/**
 * A shorter one, over the page of a dive under way: nothing waits for it,
 * the page can be read and pressed at once.
 */
export const DiveDescent = () => {
  const [isShown, setIsShown] = useState(
    () => !isOpening && wasOpened() && !prefersReducedMotion(),
  );
  useEffect(() => {
    const timer = window.setTimeout(() => setIsShown(false), DIVE_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return isShown ? createPortal(<DiveShaft />, document.body) : null;
};

const DiveShaft = () => {
  const canvas = useShaft(DIVE_MS, 7);
  return (
    <div className={styles.dive} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
};
