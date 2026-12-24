import type { AuthUser } from '../model';

import { callApi } from '@/utils/api-client';
import { RepositoryError } from '@/utils/repository-error';

/** Player of the session cookie, null when signed out or expired. */
export const fetchUser = async (): Promise<AuthUser | null> => {
  try {
    const { user } = await callApi((client) => client.api.auth.me.$get(), {
      ErrorClass: RepositoryError,
      failed: { code: 'SESSION_FAILED', message: 'Session indisponible.' },
      invalid: { code: 'INVALID_SESSION', message: 'Session indisponible.' },
    });
    return {
      dreadcastId: user.dreadcast_id,
      name: user.name,
      role: user.role,
    };
  } catch (error) {
    if (error instanceof RepositoryError && error.status === 401) {
      return null;
    }
    throw error;
  }
};
