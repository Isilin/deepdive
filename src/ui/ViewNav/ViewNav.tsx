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

/** Same page: the mark glides, what is under it changes in place. */
const GLIDE = { types: ['view'] };

/** Several views of the same page, each with its address. */
export const ViewNav = ({ label, views }: ViewNavProps) => (
  <nav className={styles.views} aria-label={label}>
    {views.map((view) => (
      <Link
        key={view.label}
        to={view.to}
        search={view.search}
        activeOptions={EXACT}
        viewTransition={GLIDE}
        aria-current={view.isCurrent ? 'page' : undefined}
      >
        {view.label}
        {view.isCurrent ? <span className={styles.mark} /> : null}
      </Link>
    ))}
  </nav>
);
