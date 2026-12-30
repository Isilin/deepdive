import type { ReactNode } from 'react';

import styles from './ListPanel.module.css';

interface ListPanelProps {
  /** Its width, and how its lines are laid out. */
  className?: string;
  /** `<li>` elements: a line between each. */
  children: ReactNode;
}

/**
 * A line that opens something, pressed anywhere: a light draws itself under
 * it, and its name (`data-subject`) lights up. The list gives its grid.
 */
export const rowClass = styles.row;

/** A list that is a panel of its own: straight on the page, not in a Panel. */
export const ListPanel = ({ className, children }: ListPanelProps) => (
  <ul className={[styles.list, className].filter(Boolean).join(' ')}>
    {children}
  </ul>
);
