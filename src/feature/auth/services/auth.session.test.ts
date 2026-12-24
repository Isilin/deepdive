import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vite-plus/test';

import { useAuthStore } from '../model';
import { fetchUser } from './auth.api';
import { loadSession, watchSession } from './auth.session';

const user = { dreadcast_id: '10001', name: 'Alice', role: 'user' };

const answer = (status: number, body: unknown) =>
  vi.fn(() => Promise.resolve(Response.json(body, { status })));

const auth = () => useAuthStore.getState().auth;

beforeEach(() => {
  useAuthStore.setState({ auth: { status: 'loading' } });
});

afterEach(() => vi.unstubAllGlobals());

describe('loadSession', () => {
  it('signs in with the player of the cookie', async () => {
    vi.stubGlobal('fetch', answer(200, { user }));
    await loadSession();
    expect(auth()).toEqual({
      status: 'signedIn',
      user: { dreadcastId: '10001', name: 'Alice', role: 'user' },
    });
  });

  it('reads a 401 as a visitor, whose session did not expire', async () => {
    watchSession();
    vi.stubGlobal('fetch', answer(401, { error: 'Session absente.' }));
    await loadSession();
    expect(auth()).toEqual({ status: 'guest', expired: false });
  });

  it('tells a silent server from a visitor, then recovers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('off'))),
    );
    await loadSession();
    expect(auth()).toEqual({ status: 'unreachable' });

    vi.stubGlobal('fetch', answer(502, {}));
    await loadSession();
    expect(auth()).toEqual({ status: 'unreachable' });

    vi.stubGlobal('fetch', answer(200, { user }));
    await loadSession();
    expect(auth().status).toBe('signedIn');
  });

  it('asks once for simultaneous calls', async () => {
    const fetch = answer(200, { user });
    vi.stubGlobal('fetch', fetch);
    await Promise.all([loadSession(), loadSession()]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('watchSession', () => {
  it('goes back to the sign-in page when a call answers 401', async () => {
    watchSession();
    vi.stubGlobal('fetch', answer(200, { user }));
    await loadSession();

    vi.stubGlobal('fetch', answer(401, { error: 'Session expirée.' }));
    expect(await fetchUser()).toBeNull();
    expect(auth()).toEqual({ status: 'guest', expired: true });
  });
});
