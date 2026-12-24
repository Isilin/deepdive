export interface TestAccount {
  dreadcastId: string;
  name: string;
  role: 'admin' | 'user';
  description: string;
}

const BASE = '/api/auth/test-accounts';

/**
 * The test accounts, when the API has them: on the previews and the local
 * API only (server/platform/test-accounts.ts). Anywhere else the route does
 * not exist: null.
 */
export const fetchTestAccounts = async (): Promise<TestAccount[] | null> => {
  try {
    const response = await fetch(BASE, { credentials: 'same-origin' });
    if (!response.ok) {
      return null;
    }
    const body = (await response.json()) as { accounts?: TestAccount[] };
    return Array.isArray(body.accounts) ? body.accounts : null;
  } catch {
    return null;
  }
};

/** Signs the browser in as a test account. Throws the API's message. */
export const signInAsTestAccount = async (
  dreadcastId: string,
): Promise<void> => {
  const response = await fetch(`${BASE}/${dreadcastId}/session`, {
    method: 'POST',
    credentials: 'same-origin',
  }).catch(() => null);
  if (!response?.ok) {
    const body = (await response?.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(body?.error ?? 'Connexion impossible : réessayez.');
  }
};
