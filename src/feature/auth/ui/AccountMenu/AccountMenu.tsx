import { Menu } from '@base-ui/react/menu';
import { signOut } from '@isilin/dc-auth-client/browser';
import { useState } from 'react';

import styles from './AccountMenu.module.css';

import { useAuthUser } from '@/feature/auth/model';
import { UpDownIcon } from '@/ui';

/** dc-auth's page of the account (password), shared by the Dreadcast tools. */
const DC_AUTH_ACCOUNT_URL = 'https://dc-auth.isilinbn.fr/compte';

/** Who is signed in, and what they can do with their account. */
export const AccountMenu = () => {
  const user = useAuthUser();
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (!user) {
    return null;
  }

  return (
    <Menu.Root>
      <Menu.Trigger
        className={styles.trigger}
        aria-label={`Compte de ${user.name}`}
      >
        <span className={styles.name}>{user.name}</span>
        <UpDownIcon width={16} height={16} className={styles.chevron} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          className={styles.positioner}
          align="end"
          sideOffset={6}
          collisionPadding={8}
        >
          <Menu.Popup className={styles.popup}>
            <p className={styles.identity}>
              <span className={styles.fullName}>{user.name}</span>
              ID matriciel {user.dreadcastId}
            </p>
            <Menu.LinkItem
              className={styles.item}
              href={DC_AUTH_ACCOUNT_URL}
              target="_blank"
              rel="noreferrer"
            >
              Changer de mot de passe
            </Menu.LinkItem>
            <Menu.Item
              className={styles.item}
              closeOnClick={false}
              disabled={isSigningOut}
              onClick={() => {
                setIsSigningOut(true);
                void signOut();
              }}
            >
              {isSigningOut ? 'Déconnexion…' : 'Se déconnecter'}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
};
