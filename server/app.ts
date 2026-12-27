import { OpenAPIHono } from '@hono/zod-openapi';
import { HTTPException } from 'hono/http-exception';

import { registerDocs } from './api.docs.js';
import type { Deps } from './deps.js';
import { authRoutes } from './feature/auth/auth.routes.js';
import { crewRoutes } from './feature/crew/crew.routes.js';
import { diveRoutes } from './feature/dive/dive.routes.js';
import { diverRoutes } from './feature/diver/diver.routes.js';
import { invitationRoutes } from './feature/invitation/invitation.routes.js';
import { liveRoutes } from './feature/live/live.routes.js';
import { programRoutes } from './feature/program/program.routes.js';
import { recordRoutes } from './feature/record/record.routes.js';
import { isDbError } from './platform/db-error.js';
import { healthRoutes } from './platform/health.js';
import { isHttpError } from './platform/http-errors.js';
import { unreadableBodyError } from './platform/request-validation.js';
import { testAccountRoutes } from './platform/test-accounts.js';

/**
 * HTTP API under /api, over the given services (real ones in production,
 * fakes in tests). Errors all have the same body: `{ error, code? }`.
 */
export const createApp = (deps: Deps) => {
  const { auth } = deps;

  const api = new OpenAPIHono()
    .route('/', authRoutes(auth))
    .route('/', diverRoutes(auth, deps.diversOf))
    .route('/', programRoutes(auth, deps.programsOf))
    .route('/', diveRoutes(auth, deps.divesOf))
    .route('/', liveRoutes(auth, deps.livesOf))
    .route('/', recordRoutes(auth, deps.records))
    .route('/', crewRoutes(auth, deps.crewsOf))
    .route('/', invitationRoutes(auth, deps.invitationsOf))
    .route('/', healthRoutes(deps.checkDatabase));

  // The account switcher's routes go first: they take over the sign-out of
  // a test session (platform/test-accounts.ts).
  const base = new OpenAPIHono();
  if (deps.testAccounts) {
    base.route('/', testAccountRoutes(deps.testAccounts));
  }
  // dc-auth's routes carry their full path (/api/auth/login...).
  const app = base.route('/', auth.routes).route('/api', api);
  registerDocs(app);

  app.onError((error, c) => {
    if (isHttpError(error)) {
      return c.json(error.body, error.status);
    }
    // Unexpected database failure: 500 with the raw message.
    if (isDbError(error)) {
      return c.json({ error: error.message }, 500);
    }
    // Malformed JSON or unsupported media type, rejected before validation.
    if (error instanceof HTTPException && error.status < 500) {
      const invalid = unreadableBodyError(c);
      return c.json(invalid.body, invalid.status);
    }
    // oxlint-disable-next-line no-console -- server log of unexpected errors
    console.error(error);
    return c.json({ error: 'Erreur interne.' }, 500);
  });

  return app;
};

/** Type of the API, for the typed client of the front (hono/client). */
export type AppType = ReturnType<typeof createApp>;
