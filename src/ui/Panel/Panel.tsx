import { useId, type ReactNode } from 'react';

import styles from './Panel.module.css';

interface PanelProps {
  title: string;
  /** Small action on the title's line. */
  action?: ReactNode;
  children: ReactNode;
}

/** A titled block of a page. */
export const Panel = ({ title, action, children }: PanelProps) => {
  const id = useId();
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <div className={styles.header}>
        <h2 className={styles.title} id={id}>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
};

/**
 * Main column, and a narrower one beside it while there is room. `asideFirst`
 * puts the narrow one before: what to read first on a phone.
 */
export const Columns = ({
  children,
  aside,
  asideFirst = false,
}: {
  children: ReactNode;
  aside: ReactNode;
  asideFirst?: boolean;
}) => (
  <div className={styles.columns} data-aside-first={asideFirst || undefined}>
    {asideFirst ? <div className={styles.stack}>{aside}</div> : null}
    <div className={styles.stack}>{children}</div>
    {asideFirst ? null : <div className={styles.stack}>{aside}</div>}
  </div>
);

export const Stack = ({ children }: { children: ReactNode }) => (
  <div className={styles.stack}>{children}</div>
);

interface FactsProps {
  items: ReadonlyArray<{ label: string; value: ReactNode }>;
}

/** Names and values, one per line. */
export const Facts = ({ items }: FactsProps) => (
  <dl className={styles.facts}>
    {items.map(({ label, value }) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);
