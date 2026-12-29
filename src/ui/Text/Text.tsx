import type { ReactNode } from 'react';

import styles from './Text.module.css';

interface TextProps {
  /** Only to place it: a margin, a cell of a grid. */
  className?: string;
  children?: ReactNode;
}

const join = (...names: Array<string | undefined>) =>
  names.filter(Boolean).join(' ');

/** A paragraph that explains, or says that there is nothing yet. */
export const Note = ({ className, children }: TextProps) => (
  <p className={join(styles.note, className)}>{children}</p>
);

/**
 * Why an action failed, beside what was pressed, and read aloud at once.
 * Nothing without a message: `<ErrorText>{change.error?.message}</ErrorText>`.
 * Under a field, use the `error` of Field; at the end of a form, the one of
 * FormActions.
 */
export const ErrorText = ({ className, children }: TextProps) =>
  children ? (
    <p className={join(styles.error, className)} role="alert">
      {children}
    </p>
  ) : null;
