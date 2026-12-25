import { createDcAuth, type SessionStore } from '@isilin/dc-auth-client';
import { Hono } from 'hono';

import type { PlayerRepo } from '../feature/player/player.repo.js';
import type { Auth, User } from './auth.js';
import type { DcAuthConfig } from './config.js';
import { badRequest } from './http-errors.js';

const DREADCAST_ID = /^[0-9]{5}$/;

/** Where a failed sign-in lands: the sign-in page, which says so. */
export const SIGN_IN_FAILED_PATH = '/?connexion=echec';

/**
 * Sign-in through dc-auth (@isilin/dc-auth-client): dc-auth proves who
 * signs in, DeepDive keeps its sessions (private.session) and its
 * players. A player is created at their first sign-in; their name follows
 * dc-auth at each one. Their role stays DeepDive’s own.
 */
export const makeDcAuth = ({
  config,
  sessions,
  players,
}: {
  config: DcAuthConfig;
  sessions: SessionStore;
  players: PlayerRepo;
}): Auth => {
  const auth = createDcAuth<User>({
    issuer: config.issuer,
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    secret: config.secret,
    ...(config.origin && { origin: config.origin }),
    sessions,
    onLogin: async ({ dreadcastId, name }) => {
      if (!DREADCAST_ID.test(dreadcastId) || name.trim() === '') {
        throw badRequest('Compte dc-auth sans ID matriciel.');
      }
      return (await players.signedIn({ dreadcastId, name: name.trim() }))
        .dreadcastId;
    },
    loadUser: (dreadcastId) => players.find(dreadcastId),
    // Same error body as the rest of the API.
    unauthorized: (c) =>
      c.json({ error: 'Session absente ou expirée : connectez-vous.' }, 401),
  });

  // dc-auth refused the code (expired, used twice) or did not answer. The
  // browser is on this address: it needs a page, not a JSON error.
  const routes = new Hono();
  routes.onError((error, c) => {
    if (!/\/(login|callback)$/.test(c.req.path)) {
      throw error;
    }
    // oxlint-disable-next-line no-console -- server log of failed sign-ins
    console.error('Sign-in failed:', error);
    return c.redirect(SIGN_IN_FAILED_PATH, 303);
  });
  routes.route('/', auth.routes);

  return {
    routes,
    requireUser: auth.requireUser,
    optionalUser: auth.optionalUser,
  };
};
