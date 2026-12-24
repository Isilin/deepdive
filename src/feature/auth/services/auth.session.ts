import { useAuthStore } from '../model';
import { fetchUser } from './auth.api';

import { onUnauthorized } from '@/utils/api-client';

let pending: Promise<void> | undefined;

/**
 * Reads the session of the cookie (GET /api/auth/me): at startup, then when
 * the player tries again after a failure. One call at a time.
 */
export const loadSession = (): Promise<void> => {
  pending ??= (async () => {
    const { setAuth } = useAuthStore.getState();
    try {
      const user = await fetchUser();
      setAuth(
        user
          ? { status: 'signedIn', user }
          : { status: 'guest', expired: false },
      );
    } catch {
      setAuth({ status: 'unreachable' });
    } finally {
      pending = undefined;
    }
  })();
  return pending;
};

/** A 401 while signed in means the session ended: back to the sign-in page. */
export const watchSession = (): void => {
  onUnauthorized(() => {
    const { auth, setAuth } = useAuthStore.getState();
    if (auth.status === 'signedIn') {
      setAuth({ status: 'guest', expired: true });
    }
  });
};
