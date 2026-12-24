import { createRoute, z } from '@hono/zod-openapi';

import type { Auth, User } from '../../platform/auth.js';
import { noStore } from '../../platform/cache.js';
import { mapDbError, notFoundOrInternal } from '../../platform/db-error.js';
import { DreadcastId } from '../../platform/fields.js';
import { errorResponses } from '../../platform/http-errors.js';
import {
  featureRouter,
  jsonBody,
  jsonContent,
  middlewares,
} from '../../platform/router.js';
import type { DiverRepo } from './diver.repo.js';
import {
  DiverPayload,
  DiverResponse,
  DiversResponse,
  PlayersResponse,
} from './diver.schema.js';

/** Sheets of the divers: read by every player, written by their owner. */
export const diverRoutes = (
  { requireUser }: Auth,
  diversOf: (user: User) => DiverRepo,
) => {
  const guards = middlewares(noStore, requireUser);
  const tags = ['divers'];

  const listRoute = createRoute({
    method: 'get',
    path: '/divers',
    tags,
    description: 'Every diver’s sheet.',
    middleware: guards,
    responses: {
      200: jsonContent(DiversResponse, 'Divers'),
      ...errorResponses(401, 500),
    },
  });
  const getOneRoute = createRoute({
    method: 'get',
    path: '/divers/{dreadcastId}',
    tags,
    description: 'Sheet of one diver.',
    middleware: guards,
    request: { params: z.object({ dreadcastId: DreadcastId }) },
    responses: {
      200: jsonContent(DiverResponse, 'Diver'),
      ...errorResponses(400, 401, 404, 500),
    },
  });
  const saveRoute = createRoute({
    method: 'put',
    path: '/divers/me',
    tags,
    description: 'Creates or replaces the sheet of the signed-in player.',
    middleware: guards,
    request: { body: jsonBody(DiverPayload) },
    responses: {
      200: jsonContent(DiverResponse, 'Saved sheet'),
      ...errorResponses(400, 401, 500),
    },
  });
  const playersRoute = createRoute({
    method: 'get',
    path: '/players',
    tags,
    description: 'Every player, to pick one by name or persona.',
    middleware: guards,
    responses: {
      200: jsonContent(PlayersResponse, 'Players'),
      ...errorResponses(401, 500),
    },
  });

  return featureRouter()
    .openapi(listRoute, async (c) =>
      c.json({ divers: await diversOf(c.var.user).list() }, 200),
    )
    .openapi(getOneRoute, async (c) => {
      const { dreadcastId } = c.req.valid('param');
      const diver = await mapDbError(
        diversOf(c.var.user).get(dreadcastId),
        notFoundOrInternal('Ce joueur n’a pas de fiche de plongeur.'),
      );
      return c.json({ diver }, 200);
    })
    .openapi(saveRoute, async (c) => {
      const diver = await diversOf(c.var.user).saveOwn(c.req.valid('json'));
      return c.json({ diver }, 200);
    })
    .openapi(playersRoute, async (c) =>
      c.json({ players: await diversOf(c.var.user).players() }, 200),
    );
};
