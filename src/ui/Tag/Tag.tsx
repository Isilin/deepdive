import type { ReactNode } from 'react';

import styles from './Tag.module.css';

/** A word about the state of something: never a colour alone. */
export const Tag = ({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'warning' | 'danger' | 'success';
  children: ReactNode;
}) => (
  <span className={styles.tag} data-tone={tone}>
    {children}
  </span>
);
