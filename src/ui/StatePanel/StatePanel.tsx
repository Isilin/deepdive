import type { PropsWithChildren, ReactNode } from 'react';

import styles from './StatePanel.module.css';

interface StatePanelProps {
  title: string;
  /** What to do next: buttons or links. */
  actions?: ReactNode;
  /** `alert` announces a failure to screen readers. */
  role?: 'alert' | 'status';
}

/** A panel that speaks instead of showing data: empty, failed, not found. */
export const StatePanel = ({
  title,
  actions,
  role,
  children,
}: PropsWithChildren<StatePanelProps>) => (
  <section className={styles.panel} role={role}>
    <h2 className={styles.title}>{title}</h2>
    <div className={styles.text}>{children}</div>
    {actions ? <div className={styles.actions}>{actions}</div> : null}
  </section>
);
