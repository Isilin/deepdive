import { Link, useLocation } from '@tanstack/react-router';
import type { ComponentType, PropsWithChildren, ReactNode } from 'react';

import { LogoMark } from '../Icon';
import { Unseen } from '../Unseen';
import styles from './AppShell.module.css';

import Routes from '@/utils/routes';

export interface AppShellNavLink {
  to: Routes;
  label: string;
  /** Shown in the bottom bar of the phones. */
  icon: ComponentType;
  /** Active on this very address only (the home page). */
  exact?: boolean;
  /** Also active under this path: the home page's own section. */
  section?: string;
  /** Invitations that wait for an answer there. */
  waiting?: number;
}

interface AppShellProps {
  nav: ReadonlyArray<AppShellNavLink>;
  /** Who is signed in: foot of the menu, top right on a phone. */
  account: ReactNode;
}

const CONTENT_ID = 'contenu';

/**
 * Menu on the left and work area on the right; on a phone, the menu splits
 * into a top bar (mark, account) and a bottom bar (the entries).
 */
export const AppShell = ({
  nav,
  account,
  children,
}: PropsWithChildren<AppShellProps>) => {
  const pathname = useLocation({ select: (location) => location.pathname });
  return (
    <div className={styles.shell}>
      <a href={`#${CONTENT_ID}`} className={styles.skip}>
        Aller au contenu
      </a>
      <div className={styles.menu}>
        <Link to={Routes.dives} className={styles.brand}>
          <LogoMark />
          <span className={styles.brandName}>DC DeepDive</span>
        </Link>
        <nav className={styles.nav} aria-label="Menu principal">
          {nav.map(
            ({
              to,
              label,
              icon: EntryIcon,
              exact = false,
              section,
              waiting = 0,
            }) => (
              <Link
                key={to}
                to={to}
                className={styles.entry}
                activeOptions={{ exact, includeSearch: false }}
                aria-current={
                  section && pathname.startsWith(section) ? 'page' : undefined
                }
              >
                <span className={styles.mark} />
                <span className={styles.entryIcon}>
                  <EntryIcon />
                </span>
                {label}
                {waiting > 0 ? (
                  <>
                    <span className={styles.waiting} aria-hidden="true">
                      {waiting}
                    </span>
                    <Unseen>
                      {waiting > 1 ? `${waiting} invitations` : '1 invitation'}
                    </Unseen>
                  </>
                ) : null}
              </Link>
            ),
          )}
        </nav>
        <div className={styles.account}>{account}</div>
      </div>
      <main id={CONTENT_ID} className={styles.main} tabIndex={-1}>
        {children}
      </main>
    </div>
  );
};
