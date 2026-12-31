import { Menu } from '@base-ui/react/menu';
import { signOut } from '@isilin/dc-auth-client/browser';
import { Link, useSearch } from '@tanstack/react-router';
import { useState } from 'react';

import styles from './AccountMenu.module.css';

import { useAuthUser } from '@/feature/auth/model';
import { menuItemClass, MenuPopup, UpDownIcon } from '@/ui';
import { glossarySheet, hasSheet, sheetsAfter } from '@/utils/sheets';

/** dc-auth's page of the account (password), shared by the Dreadcast tools. */
const DC_AUTH_ACCOUNT_URL = 'https://dc-auth.isilinbn.fr/compte';

/** Who is signed in, and what they can do with their account. */
export const AccountMenu = () => {
  const user = useAuthUser();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const isSheetOpen = hasSheet(useSearch({ strict: false }));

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
      <MenuPopup>
        <p className={styles.identity}>
          <span className={styles.fullName}>{user.name}</span>
          ID matriciel {user.dreadcastId}
        </p>
        <Menu.LinkItem
          className={menuItemClass}
          closeOnClick
          render={
            <Link
              to="."
              search={(current) => ({ ...current, ...glossarySheet })}
              state={(current) => ({
                ...current,
                sheets: sheetsAfter(current.sheets, isSheetOpen),
              })}
              resetScroll={false}
            />
          }
        >
          Lexique
        </Menu.LinkItem>
        <Menu.LinkItem
          className={menuItemClass}
          href={DC_AUTH_ACCOUNT_URL}
          target="_blank"
          rel="noreferrer"
        >
          Changer de mot de passe
        </Menu.LinkItem>
        <Menu.Item
          className={menuItemClass}
          closeOnClick={false}
          disabled={isSigningOut}
          onClick={() => {
            setIsSigningOut(true);
            void signOut();
          }}
        >
          {isSigningOut ? 'Déconnexion…' : 'Se déconnecter'}
        </Menu.Item>
      </MenuPopup>
    </Menu.Root>
  );
};
