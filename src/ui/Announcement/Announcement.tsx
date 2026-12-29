import type { ReactNode } from 'react';

import styles from './Announcement.module.css';

/**
 * What an action did, for those who do not see it on the page. Always there:
 * a screen reader only says what changes in it.
 */
export const Announcement = ({ children }: { children: ReactNode }) => (
  <output className={styles.said}>{children}</output>
);
