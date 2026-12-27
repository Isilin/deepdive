import { createRoute, z } from '@hono/zod-openapi';

import type { Auth, User } from '../../platform/auth.js';
import { noStore } from '../../platform/cache.js';
import { DreadcastId } from '../../platform/fields.js';
import { errorResponses } from '../../platform/http-errors.js';
import {
  featureRouter,
  jsonBody,
  jsonContent,
  middlewares,
} from '../../platform/router.js';
import type { CrewRepo } from './crew.repo.js';
import { CrewPayload, CrewResponse, CrewsResponse } from './crew.schema.js';

const CrewId = z.object({ id: z.uuid() });

/** Teams led by a player, who invites the others. */
export const crewRoutes = (
  { requireUser }: Auth,
  crewsOf: (user: User) => CrewRepo,
) => {
  const guards = middlewares(noStore, requireUser);
  const tags = ['crews'];

  const listRoute = createRoute({
    method: 'get',
    path: '/crews',
    tags,
    description: 'Teams the player leads or is in.',
    middleware: guards,
    responses: {
      200: jsonContent(CrewsResponse, 'Crews'),
      ...errorResponses(401, 500),
    },
  });
  const createRoute_ = createRoute({
    method: 'post',
    path: '/crews',
    tags,
    description: 'Creates a team and invites its members.',
    middleware: guards,
    request: { body: jsonBody(CrewPayload) },
    responses: {
      201: jsonContent(CrewResponse, 'Kept crew'),
      ...errorResponses(400, 401, 422, 500),
    },
  });
  const updateRoute = createRoute({
    method: 'put',
    path: '/crews/{id}',
    tags,
    description:
      'Replaces the name and members of a crew, and invites the newcomers.',
    middleware: guards,
    request: { params: CrewId, body: jsonBody(CrewPayload) },
    responses: {
      200: jsonContent(CrewResponse, 'Changed crew'),
      ...errorResponses(400, 401, 404, 422, 500),
    },
  });
  const removeRoute = createRoute({
    method: 'delete',
    path: '/crews/{id}',
    tags,
    description: 'Deletes a crew. The dives it served keep their team.',
    middleware: guards,
    request: { params: CrewId },
    responses: {
      204: { description: 'Done' },
      ...errorResponses(400, 401, 404, 500),
    },
  });
  const inviteRoute = createRoute({
    method: 'post',
    path: '/crews/{id}/members/{dreadcastId}/invitation',
    tags,
    description: 'Invites someone who declined once more.',
    middleware: guards,
    request: { params: CrewId.extend({ dreadcastId: DreadcastId }) },
    responses: {
      200: jsonContent(CrewResponse, 'Changed crew'),
      ...errorResponses(400, 401, 409, 500),
    },
  });
  const leaveRoute = createRoute({
    method: 'delete',
    path: '/crews/{id}/members/me',
    tags,
    description: 'Leaves a team. Its dives under preparation are not left.',
    middleware: guards,
    request: { params: CrewId },
    responses: {
      204: { description: 'Done' },
      ...errorResponses(400, 401, 404, 500),
    },
  });

  return featureRouter()
    .openapi(listRoute, async (c) =>
      c.json({ crews: await crewsOf(c.var.user).list() }, 200),
    )
    .openapi(createRoute_, async (c) => {
      const crew = await crewsOf(c.var.user).create(c.req.valid('json'));
      return c.json({ crew }, 201);
    })
    .openapi(updateRoute, async (c) => {
      const crew = await crewsOf(c.var.user).update(
        c.req.valid('param').id,
        c.req.valid('json'),
      );
      return c.json({ crew }, 200);
    })
    .openapi(removeRoute, async (c) => {
      await crewsOf(c.var.user).remove(c.req.valid('param').id);
      return c.body(null, 204);
    })
    .openapi(inviteRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      const crew = await crewsOf(c.var.user).inviteAgain(id, dreadcastId);
      return c.json({ crew }, 200);
    })
    .openapi(leaveRoute, async (c) => {
      await crewsOf(c.var.user).leave(c.req.valid('param').id);
      return c.body(null, 204);
    });
};
