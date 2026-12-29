import type { ComponentProps } from 'react';

import styles from './Button.module.css';

type ButtonVariant = 'primary' | 'secondary' | 'danger';

interface ButtonProps extends ComponentProps<'button'> {
  /**
   * One primary action per screen, secondary for the others. Danger only
   * confirms what cannot be brought back.
   */
  variant?: ButtonVariant;
}

export const Button = ({
  variant = 'secondary',
  type = 'button',
  className,
  ...props
}: ButtonProps) => (
  <button
    // oxlint-disable-next-line react/button-has-type -- 'button' by default
    type={type}
    className={buttonClass(variant, className)}
    {...props}
  />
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
