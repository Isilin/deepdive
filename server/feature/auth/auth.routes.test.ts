import { describe, expect, it, vi } from 'vite-plus/test';

import {
  ADMIN_TOKEN,
  makeTestApi,
  TEST_USER,
  VALID_TOKEN,
} from '../../testing/test-api.js';

const request = makeTestApi({});

describe('GET /api/auth/me', () => {
  it('returns the player of the session cookie, never cached', async () => {
    const response = await request('/api/auth/me', { token: VALID_TOKEN });

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toMatch(/^no-store/);
    expect(await response.json()).toEqual({
      user: {
        dreadcast_id: TEST_USER.dreadcastId,
        name: TEST_USER.name,
        role: 'user',
      },
    });
  });

  it('tells admins apart', async () => {
    const response = await request('/api/auth/me', { token: ADMIN_TOKEN });

    expect(await response.json()).toMatchObject({ user: { role: 'admin' } });
  });

  it('answers 401 without session, or with a dead one', async () => {
    const missing = await request('/api/auth/me');
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({
      error: 'Session absente ou expirée : connectez-vous.',
    });

    const dead = await request('/api/auth/me', { token: 'unknown' });
    expect(dead.status).toBe(401);
    expect(dead.headers.get('Set-Cookie')).toMatch(/^dc_session=;/);
  });
});

describe('GET /api/auth/login', () => {
  it('goes back to the sign-in page when dc-auth does not answer', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // dc-auth does not answer (dc-auth.test exists nowhere).
    const response = await request('/api/auth/login?return=/programmes');

    expect(response.status).toBe(303);
    expect(response.headers.get('Location')).toBe('/?connexion=echec');
    expect(response.headers.get('Set-Cookie') ?? '').not.toContain(
      'dc_session',
    );
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
