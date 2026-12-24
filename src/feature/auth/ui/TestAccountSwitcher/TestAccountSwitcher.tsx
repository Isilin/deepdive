import { Dialog } from '@base-ui/react/dialog';
import { signOut } from '@isilin/dc-auth-client/browser';
import { useEffect, useState } from 'react';

import styles from './TestAccountSwitcher.module.css';

import { useAuthUser } from '@/feature/auth/model';
import {
  fetchTestAccounts,
  signInAsTestAccount,
  type TestAccount,
} from '@/feature/auth/services/test-accounts.api';
import { Modal } from '@/ui';

const VISITOR = 'visitor';

interface TestAccountSwitcherProps {
  /** "Test" alone on a phone: the top bar is short. */
  compact?: boolean;
}

/**
 * Signs in as one of the test accounts, or out, in one click: previews and
 * local API only, nothing shows elsewhere. The page then reloads, so the
 * session and every cached query start again.
 */
export const TestAccountSwitcher = ({
  compact = false,
}: TestAccountSwitcherProps) => {
  const user = useAuthUser();
  const [accounts, setAccounts] = useState<TestAccount[] | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchTestAccounts().then((list) => {
      if (active) {
        setAccounts(list);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (!accounts) {
    return null;
  }

  const switchTo = async (dreadcastId: string) => {
    setPending(dreadcastId);
    setError(null);
    try {
      await signInAsTestAccount(dreadcastId);
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setPending(null);
    }
  };

  return (
    <Dialog.Root>
      <Dialog.Trigger className={styles.trigger} aria-label="Comptes de test">
        <span className={compact ? styles.long : undefined}>
          Comptes de test
        </span>
        {compact ? <span className={styles.short}>Test</span> : null}
      </Dialog.Trigger>
      <Modal size="sm">
        <Modal.Header>
          <Modal.Title>Comptes de test</Modal.Title>
        </Modal.Header>
        <Modal.Content>
          <Modal.Description className={styles.note}>
            Seulement en local et sur les previews : la production n’a pas ces
            comptes.
          </Modal.Description>
          <ul className={styles.list}>
            {accounts.map(({ dreadcastId, name, description }) => (
              <li key={dreadcastId}>
                <button
                  type="button"
                  className={styles.account}
                  aria-current={
                    dreadcastId === user?.dreadcastId ? 'true' : undefined
                  }
                  disabled={pending !== null}
                  onClick={() => void switchTo(dreadcastId)}
                >
                  <span className={styles.name}>
                    {name}
                    <span className={styles.id}>{dreadcastId}</span>
                  </span>
                  <span className={styles.description}>
                    {pending === dreadcastId ? 'Connexion…' : description}
                  </span>
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className={styles.account}
                aria-current={user ? undefined : 'true'}
                disabled={pending !== null || !user}
                onClick={() => {
                  setPending(VISITOR);
                  void signOut();
                }}
              >
                <span className={styles.name}>Visiteur</span>
                <span className={styles.description}>
                  {pending === VISITOR ? 'Déconnexion…' : 'Sans compte'}
                </span>
              </button>
            </li>
          </ul>
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
        </Modal.Content>
      </Modal>
    </Dialog.Root>
  );
};
