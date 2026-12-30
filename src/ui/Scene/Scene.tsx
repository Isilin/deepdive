import { useLocation } from '@tanstack/react-router';
import type { CSSProperties } from 'react';

import styles from './Scene.module.css';

import { depthOf } from '@/utils/depth';

const FLOOR = { width: 3200, height: 480 };
/** Where the pillar stands on the floor. */
const FOOT = { x: FLOOR.width / 2, y: 190 };

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Lines to the horizon, and across it: closer together with the distance. */
const GRID = [
  ...range(65).map((i) => {
    const lane = i - 32;
    return `M${FOOT.x + lane * 12} 0L${FOOT.x + lane * 210} ${FLOOR.height}`;
  }),
  ...range(20).map((i) => {
    const y = FLOOR.height * (i / 19) ** 2.3;
    return `M0 ${y.toFixed(1)}H${FLOOR.width}`;
  }),
].join('');

/** From the top down: radius, thickness, and how long a sweep takes. */
const RINGS: ReadonlyArray<{ radius: number; edge: number; sweep: number }> = [
  { radius: 118, edge: 3, sweep: 17 },
  { radius: 74, edge: 1, sweep: 11 },
  { radius: 98, edge: 1.25, sweep: 14 },
  { radius: 52, edge: 2, sweep: 9 },
  { radius: 112, edge: 1, sweep: 19 },
  { radius: 82, edge: 3, sweep: 13 },
  { radius: 60, edge: 1, sweep: 10 },
  { radius: 120, edge: 2, sweep: 18 },
  { radius: 70, edge: 1, sweep: 12 },
  { radius: 100, edge: 1.25, sweep: 15 },
];
/** Seen from above, more and more with the depth. */
const flatten = (radius: number, index: number) =>
  radius * (0.06 + index * 0.022);

/** Lines of the floor light runs along, by their angle: one after the other. */
const PULSES = [73, 24, 52, -23];

/**
 * The rings move by steps too small to see, all at the same instants: without
 * a graphics card, each frame that changes is drawn by the processor.
 */
const STEPS_PER_SECOND = 8;
const onStep = (seconds: number) =>
  Math.round(seconds * STEPS_PER_SECOND) / STEPS_PER_SECOND;

/**
 * The Grid behind every page: a pillar, its rings and the floor it lights.
 * The rings sweep it, and rise as one goes deeper; `data-dive` on the root
 * turns the light (styles/theme.css). It runs beside the game: only transforms
 * and opacity loop, a few times a second.
 */
export const Scene = () => {
  const depth = useLocation({ select: ({ pathname }) => depthOf(pathname) });
  return (
    <div
      className={styles.scene}
      style={{ '--depth': depth } as CSSProperties}
      aria-hidden="true"
    >
      <svg
        className={styles.floor}
        viewBox={`0 0 ${FLOOR.width} ${FLOOR.height}`}
        preserveAspectRatio="none"
        fill="none"
      >
        <path className={styles.grid} d={GRID} />
        {range(5).map((i) => {
          const rx = 46 + (i + 1) ** 2 * 13;
          return (
            <ellipse
              key={i}
              cx={FOOT.x}
              cy={FOOT.y}
              rx={rx}
              ry={rx * 0.2}
              stroke="currentColor"
              strokeOpacity={0.8 - i * 0.15}
              strokeWidth={i === 0 ? 2.5 : 1}
            />
          );
        })}
      </svg>
      {PULSES.map((angle, index) => (
        <span
          key={angle}
          className={styles.lane}
          style={{ rotate: `${angle}deg` }}
        >
          <span
            className={styles.pulse}
            style={{ '--after': `${index * 6 + 2}s` } as CSSProperties}
          />
        </span>
      ))}
      <div className={styles.pillar}>
        <div className={styles.beam} />
        <div className={styles.rings}>
          {RINGS.map(({ radius, edge, sweep }, index) => (
            <span
              key={radius}
              className={styles.ring}
              style={
                {
                  '--at': index,
                  '--sweep': `${sweep}s`,
                  '--steps': sweep * STEPS_PER_SECOND,
                  '--after': `${-onStep(sweep * index * 0.37)}s`,
                } as CSSProperties
              }
            >
              <svg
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
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
