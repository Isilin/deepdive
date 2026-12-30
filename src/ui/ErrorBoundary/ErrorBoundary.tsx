import { Component, type ErrorInfo, type PropsWithChildren } from 'react';

import { Button } from '../Button';
import { ErrorDetail } from '../ErrorDetail';
import { StatePanel } from '../StatePanel';
import styles from './ErrorBoundary.module.css';

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Last resort, around the whole app: a page that fails is caught before, by
 * the router (RouteError).
 */
export class ErrorBoundary extends Component<
  PropsWithChildren,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    if (import.meta.env.DEV) {
      // oxlint-disable-next-line no-console -- development log
      console.error('ErrorBoundary caught an error:', error, errorInfo);
    }
  }

  override render() {
    const { error } = this.state;
    if (!error) {
      return this.props.children;
    }
    return (
      <main className={styles.page}>
        <StatePanel
          title="DC DeepDive a décroché"
          role="alert"
          actions={
            <Button variant="primary" onClick={() => window.location.reload()}>
              Recharger la page
            </Button>
          }
        >
          <p>Une erreur inattendue a coupé l’affichage. Rechargez la page.</p>
          <ErrorDetail message={error.message} />
        </StatePanel>
      </main>
    );
  }
}
