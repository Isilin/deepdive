import type { ComponentProps } from 'react';

import { CheckIcon } from '../Icon';
import styles from './Button.module.css';

type ButtonVariant = 'primary' | 'secondary' | 'danger';

interface ButtonProps extends ComponentProps<'button'> {
  /**
   * One primary action per screen, secondary for the others. Danger only
   * confirms what cannot be brought back.
   */
  variant?: ButtonVariant;
  /** It works: disabled, a light runs along it. The label says at what. */
  isPending?: boolean;
  /**
   * It worked, and the page stays: a tick takes the place of the label for a
   * moment. Not enough alone, say it in words too.
   */
  isDone?: boolean;
}

export const Button = ({
  variant = 'secondary',
  type = 'button',
  isPending = false,
  isDone,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) => (
  <button
    // oxlint-disable-next-line react/button-has-type -- 'button' by default
    type={type}
    className={buttonClass(variant, className)}
    disabled={disabled || isPending}
    data-pending={isPending || undefined}
    data-done={isDone || undefined}
    {...props}
  >
    {isDone === undefined ? (
      children
    ) : (
      <span className={styles.label}>{children}</span>
    )}
    {isDone ? <CheckIcon className={styles.tick} /> : null}
  </button>
);

/** A small action inside a line: a word, not a box. */
export const TextButton = ({
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'type'>) => (
  <button
    type="button"
    className={[styles.text, className].filter(Boolean).join(' ')}
    {...props}
  />
);

/** The look of a TextButton, for a link that leads to a page. */
export const textLinkClass = styles.text;

/** The look of a button, for a link that leads to a page. */
export const buttonClass = (
  variant: ButtonVariant = 'secondary',
  className?: string,
): string =>
  [styles.button, styles[variant], className].filter(Boolean).join(' ');
