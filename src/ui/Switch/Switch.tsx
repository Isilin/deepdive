import type { ComponentProps } from 'react';

import styles from './Switch.module.css';

/** On or off, at once. Named by the label around it. */
export const Switch = (
  props: Omit<ComponentProps<'input'>, 'type' | 'role' | 'className'>,
) => (
  // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props -- a native checkbox says it itself
  <input {...props} type="checkbox" role="switch" className={styles.switch} />
);
