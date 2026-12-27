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
import type { InvitationRepo } from './invitation.repo.js';
import {
  AnswerPayload,
  Invitations,
  TrustedResponse,
} from './invitation.schema.js';

const Asked = z.object({ id: z.uuid() });
const Trust = z.object({ dreadcastId: DreadcastId });

/** Invitations to dives and teams, and who needs not send any. */
export const invitationRoutes = (
  { requireUser }: Auth,
  invitationsOf: (user: User) => InvitationRepo,
) => {
  const guards = middlewares(noStore, requireUser);
  const tags = ['invitations'];

  const listRoute = createRoute({
    method: 'get',
    path: '/invitations',
    tags,
    description: 'Dives and teams that wait for an answer of the player.',
    middleware: guards,
    responses: {
      200: jsonContent(Invitations, 'Invitations'),
      ...errorResponses(401, 500),
    },
  });
  const answer = {
    method: 'put' as const,
    tags,
    middleware: guards,
    request: { params: Asked, body: jsonBody(AnswerPayload) },
    responses: {
      204: { description: 'Done' },
      ...errorResponses(400, 401, 409, 500),
    },
  };
  const diveRoute = createRoute({
    ...answer,
    path: '/invitations/dives/{id}',
    description: 'Joins a dive, or declines it.',
  });
  const crewRoute = createRoute({
    ...answer,
    path: '/invitations/crews/{id}',
    description: 'Joins a team, or declines it.',
  });

  const trusted = {
    200: jsonContent(TrustedResponse, 'The list as it now stands'),
  };
  const trustedRoute = createRoute({
    method: 'get',
    path: '/trusted',
    tags,
    description:
      'Players who add the player to their dives without asking. Nobody else reads it.',
    middleware: guards,
    responses: { ...trusted, ...errorResponses(401, 500) },
  });
  const trustRoute = createRoute({
    method: 'put',
    path: '/trusted/{dreadcastId}',
    tags,
    description: 'Adds a player to the list.',
    middleware: guards,
    request: { params: Trust },
    responses: { ...trusted, ...errorResponses(400, 401, 422, 500) },
  });
  const distrustRoute = createRoute({
    method: 'delete',
    path: '/trusted/{dreadcastId}',
    tags,
    description: 'Takes a player off the list.',
    middleware: guards,
    request: { params: Trust },
    responses: { ...trusted, ...errorResponses(400, 401, 500) },
  });

  return featureRouter()
    .openapi(listRoute, async (c) =>
      c.json(await invitationsOf(c.var.user).list(), 200),
    )
    .openapi(diveRoute, async (c) => {
      await invitationsOf(c.var.user).answerDive(
        c.req.valid('param').id,
        c.req.valid('json').accepts,
      );
      return c.body(null, 204);
    })
    .openapi(crewRoute, async (c) => {
      await invitationsOf(c.var.user).answerCrew(
        c.req.valid('param').id,
        c.req.valid('json').accepts,
      );
      return c.body(null, 204);
    })
    .openapi(trustedRoute, async (c) =>
      c.json({ trusted: await invitationsOf(c.var.user).trusted() }, 200),
    )
    .openapi(trustRoute, async (c) => {
      const { dreadcastId } = c.req.valid('param');
      const list = await invitationsOf(c.var.user).trust(dreadcastId);
      return c.json({ trusted: list }, 200);
    })
    .openapi(distrustRoute, async (c) => {
      const { dreadcastId } = c.req.valid('param');
      const list = await invitationsOf(c.var.user).distrust(dreadcastId);
      return c.json({ trusted: list }, 200);
    });
};
