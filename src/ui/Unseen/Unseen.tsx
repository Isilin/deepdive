import type { ReactNode } from 'react';

import styles from './Unseen.module.css';

/** Read aloud only: what the page shows without words. */
export const Unseen = ({ children }: { children: ReactNode }) => (
  <span className={styles.unseen}>{children}</span>
);

/** The same, for an element that must keep its own tag. */
export const unseenClass = styles.unseen;
