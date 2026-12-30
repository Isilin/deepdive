import { useLocation } from '@tanstack/react-router';
import type { CSSProperties } from 'react';

import styles from './Scene.module.css';

import { depthOf } from '@/utils/depth';

/** From the top down: radius and thickness. */
const RINGS: ReadonlyArray<{ radius: number; edge: number }> = [
  { radius: 118, edge: 3 },
  { radius: 74, edge: 1 },
  { radius: 98, edge: 1.25 },
  { radius: 52, edge: 2 },
  { radius: 112, edge: 1 },
  { radius: 82, edge: 3 },
  { radius: 60, edge: 1 },
  { radius: 120, edge: 2 },
  { radius: 70, edge: 1 },
  { radius: 100, edge: 1.25 },
];
/** Seen from above, more and more with the depth. */
const flatten = (radius: number, index: number) =>
  radius * (0.06 + index * 0.022);

/**
 * The pillar beside every page. It stands still while one reads: nothing may
 * move in the corner of the eye. Its rings rise only as one goes deeper, and
 * `data-dive` on the root turns the light (styles/theme.css).
 */
export const Scene = () => {
  const depth = useLocation({ select: ({ pathname }) => depthOf(pathname) });
  return (
    <div
      className={styles.scene}
      style={{ '--depth': depth } as CSSProperties}
      aria-hidden="true"
    >
      <div className={styles.pillar}>
        <div className={styles.beam} />
        <div className={styles.rings}>
          {RINGS.map(({ radius, edge }, index) => (
            <svg
              key={radius}
              className={styles.ring}
              style={{ '--at': index } as CSSProperties}
              width={2 * radius + 8}
              height={2 * flatten(radius, index) + 8}
              fill="none"
              stroke="currentColor"
              strokeWidth={edge}
            >
              {/* Open somewhere, but for the widest. */}
              <ellipse
                cx="50%"
                cy="50%"
                rx={radius}
                ry={flatten(radius, index)}
                pathLength="100"
                strokeDasharray={index % 3 === 0 ? undefined : '82 18'}
                strokeDashoffset={index * 23}
              />
            </svg>
          ))}
        </div>
      </div>
    </div>
  );
};
