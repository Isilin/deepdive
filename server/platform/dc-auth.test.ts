import { memorySessionStore } from '@isilin/dc-auth-client';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { makeDcAuth, SIGN_IN_FAILED_PATH } from './dc-auth.js';

const issuer = 'https://dc-auth.test/api/auth';

/** A dc-auth that refuses every code, as for one used twice. */
const refusingProvider = async (input: Request | URL | string) => {
  const url = input instanceof Request ? input.url : String(input);
  return url.includes('/.well-known/')
    ? Response.json({
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        jwks_uri: `${issuer}/jwks`,
      })
    : Response.json({ error: 'invalid_grant' }, { status: 400 });
};

afterEach(() => vi.unstubAllGlobals());

describe('a refused sign-in', () => {
  it('goes back to the sign-in page, without a session', async () => {
    vi.stubGlobal('fetch', refusingProvider);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { routes } = makeDcAuth({
      config: {
        issuer,
        clientId: 'client',
        clientSecret: 'secret',
        secret: 'x'.repeat(32),
        origin: 'http://app.test',
      },
      sessions: memorySessionStore(),
      players: {
        signedIn: () => Promise.reject(new Error('unreachable')),
        find: async () => null,
      },
    });

    const login = await routes.request('http://app.test/api/auth/login');
    expect(login.status).toBe(302);
    const state = new URL(login.headers.get('Location')!).searchParams.get(
      'state',
    );
    const callback = await routes.request(
      `http://app.test/api/auth/callback?code=used&state=${state}`,
      { headers: { Cookie: login.headers.get('Set-Cookie')!.split(';')[0]! } },
    );

    expect(callback.status).toBe(303);
    expect(callback.headers.get('Location')).toBe(SIGN_IN_FAILED_PATH);
    expect(callback.headers.get('Set-Cookie') ?? '').not.toContain(
      'dc_session',
    );
    expect(log).toHaveBeenCalledExactlyOnceWith(
      'Sign-in failed:',
      expect.objectContaining({ error: 'invalid_grant' }),
    );
    log.mockRestore();
  });
});
