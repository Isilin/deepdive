import { Menu } from '@base-ui/react/menu';
import type { ReactNode } from 'react';

import styles from './Menu.module.css';

/** What a Base UI menu opens: goes inside its Menu.Root. */
export const MenuPopup = ({ children }: { children: ReactNode }) => (
  <Menu.Portal>
    <Menu.Positioner
      className={styles.positioner}
      align="end"
      sideOffset={6}
      collisionPadding={8}
    >
      <Menu.Popup className={styles.popup}>{children}</Menu.Popup>
    </Menu.Positioner>
  </Menu.Portal>
);

/** The look of Menu.Item and Menu.LinkItem. */
export const menuItemClass = styles.item;

/** Last in its menu, apart from what is harmless: it destroys something. */
export const MenuDangerItem = ({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) => (
  <>
    <Menu.Separator className={styles.separator} />
    <Menu.Item className={`${styles.item} ${styles.danger}`} onClick={onClick}>
      {children}
    </Menu.Item>
  </>
);
