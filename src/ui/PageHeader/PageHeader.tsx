import type { ReactNode } from 'react';

import styles from './PageHeader.module.css';

import { useDocumentTitle } from '@/utils/document-title';

interface PageHeaderProps {
  /** Name of the page, also in the browser tab. */
  title: string;
  /** In the browser tab instead, when it has more to say. */
  tabTitle?: string;
  /** One line of context under the title. */
  subtitle?: ReactNode;
  /** Main action of the page, on the right. */
  actions?: ReactNode;
}

export const PageHeader = ({
  title,
  tabTitle = title,
  subtitle,
  actions,
}: PageHeaderProps) => {
  useDocumentTitle(tabTitle);
  return (
    <header className={styles.header}>
      <div className={styles.heading}>
        <h1 className={styles.title}>{title}</h1>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
};

/** What a page shows under its header. */
export const PageBody = ({ children }: { children: ReactNode }) => (
  <div className={styles.body}>{children}</div>
);
