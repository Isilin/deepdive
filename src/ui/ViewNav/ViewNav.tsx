import { Link, type LinkProps } from '@tanstack/react-router';

import styles from './ViewNav.module.css';

interface ViewNavProps {
  label: string;
  views: ReadonlyArray<{
    label: string;
    to: LinkProps['to'];
    search?: LinkProps['search'];
    isCurrent: boolean;
  }>;
}

/** The address alone does not tell the views apart. */
const EXACT = { exact: true, includeSearch: true };

/** Several views of the same page, each with its address. */
export const ViewNav = ({ label, views }: ViewNavProps) => (
  <nav className={styles.views} aria-label={label}>
    {views.map((view) => (
      <Link
        key={view.label}
        to={view.to}
        search={view.search}
        activeOptions={EXACT}
        aria-current={view.isCurrent ? 'page' : undefined}
      >
        {view.label}
      </Link>
    ))}
  </nav>
);
