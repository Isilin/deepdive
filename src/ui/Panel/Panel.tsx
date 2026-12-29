import { useId, type ReactNode, type Ref } from 'react';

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
        <h2 className={styles.title} id={id} data-title="" tabIndex={-1}>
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
 * puts the narrow one before: what to read first on a phone. `asideFollows`
 * keeps it in sight beside a long main column.
 */
export const Columns = ({
  children,
  aside,
  asideFirst = false,
  asideFollows = false,
}: {
  children: ReactNode;
  aside: ReactNode;
  asideFirst?: boolean;
  asideFollows?: boolean;
}) => {
  const side = (
    <div className={styles.stack} data-follows={asideFollows || undefined}>
      {aside}
    </div>
  );
  return (
    <div className={styles.columns} data-aside-first={asideFirst || undefined}>
      {asideFirst ? side : null}
      <div className={styles.stack}>{children}</div>
      {asideFirst ? null : side}
    </div>
  );
};

/** Blocks one under the other. */
export const Stack = ({
  ref,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}) => (
  <div className={styles.stack} ref={ref}>
    {children}
  </div>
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
