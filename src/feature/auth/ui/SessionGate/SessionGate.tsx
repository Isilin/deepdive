import { signIn } from '@isilin/dc-auth-client/browser';
import {
  useEffect,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from 'react';

import { TestAccountSwitcher } from '../TestAccountSwitcher';
import styles from './SessionGate.module.css';

import { useAuthState } from '@/feature/auth/model';
import { loadSession, watchSession } from '@/feature/auth/services';
import { Button, LogoMark } from '@/ui';
import { useDocumentTitle } from '@/utils/document-title';

interface GatePageProps {
  title: string;
  action: ReactNode;
  role?: 'alert';
}

/** Full page without the menu: nobody is signed in yet. */
const GatePage = ({
  title,
  action,
  role,
  children,
}: PropsWithChildren<GatePageProps>) => {
  useDocumentTitle(title);
  return (
    <main className={styles.page}>
      <div className={styles.panel}>
        <p className={styles.brand}>
          <LogoMark />
          DC DeepDive
        </p>
        <div role={role}>
          <h1 className={styles.title}>{title}</h1>
          {children}
        </div>
        <div className={styles.actions}>
          {action}
          <TestAccountSwitcher />
        </div>
      </div>
    </main>
  );
};

/** Set by the API when dc-auth refused the sign-in (platform/dc-auth.ts). */
const hasSignInFailed = () =>
  new URLSearchParams(window.location.search).get('connexion') === 'echec';

const forgetSignInFailure = () => {
  const url = new URL(window.location.href);
  url.searchParams.delete('connexion');
  window.history.replaceState(window.history.state, '', url);
};

const SignInPage = ({
  expired,
  failed,
}: {
  expired: boolean;
  failed: boolean;
}) => {
  const [isLeaving, setIsLeaving] = useState(false);

  // Back from dc-auth with the browser's button: the page comes out of the
  // cache as it was left.
  useEffect(() => {
    const handleShow = () => setIsLeaving(false);
    window.addEventListener('pageshow', handleShow);
    return () => window.removeEventListener('pageshow', handleShow);
  }, []);

  return (
    <GatePage
      title={
        failed
          ? 'Connexion refusée'
          : expired
            ? 'Session expirée'
            : 'Identifiez-vous'
      }
      role={failed ? 'alert' : undefined}
      action={
        <Button
          variant="primary"
          disabled={isLeaving}
          onClick={() => {
            setIsLeaving(true);
            signIn();
          }}
        >
          {isLeaving ? 'Connexion…' : 'Se connecter'}
        </Button>
      }
    >
      {failed ? (
        <p>
          dc-auth n’a pas confirmé votre identité : la demande a peut-être
          expiré. Recommencez.
        </p>
      ) : expired ? (
        <p>Reconnectez-vous : vous reviendrez sur cette page.</p>
      ) : (
        <p>
          Préparez vos plongées dans la Matrice à plusieurs, puis suivez
          programmes, CPU et PV en direct.
        </p>
      )}
      <p>Votre compte est celui de vos autres outils Dreadcast (dc-auth).</p>
    </GatePage>
  );
};

const UnreachablePage = () => {
  const [isTrying, setIsTrying] = useState(false);

  const retry = async () => {
    setIsTrying(true);
    await loadSession();
    setIsTrying(false);
  };

  return (
    <GatePage
      title="Liaison coupée"
      role="alert"
      action={
        <Button
          variant="primary"
          disabled={isTrying}
          onClick={() => void retry()}
        >
          {isTrying ? 'Nouvel essai…' : 'Réessayer'}
        </Button>
      }
    >
      <p>
        Le serveur de DC DeepDive ne répond pas. Vérifiez votre connexion, puis
        réessayez.
      </p>
    </GatePage>
  );
};

/**
 * The app needs an account: shows the page when someone is signed in, else
 * how to sign in or what went wrong. The address stays, so signing in comes
 * back to it.
 */
export const SessionGate = ({ children }: PropsWithChildren) => {
  const auth = useAuthState();
  const [failed] = useState(hasSignInFailed);

  useEffect(() => {
    if (failed) {
      forgetSignInFailure();
    }
  }, [failed]);

  useEffect(() => {
    watchSession();
    void loadSession();
  }, []);

  switch (auth.status) {
    case 'signedIn':
      return children;
    case 'guest':
      return <SignInPage expired={auth.expired} failed={failed} />;
    case 'unreachable':
      return <UnreachablePage />;
    case 'loading':
      return (
        <main className={styles.page} aria-busy="true">
          <output className={styles.loading}>
            <LogoMark />
            Ouverture de la liaison…
          </output>
        </main>
      );
  }
};
