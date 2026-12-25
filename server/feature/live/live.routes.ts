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
import { LoadPayload } from '../dive/dive.schema.js';
import type { LiveRepo } from './live.repo.js';
import {
  ActivationPayload,
  LiveQuery,
  LiveResponse,
  PvPayload,
  StartPayload,
  SwapPayload,
} from './live.schema.js';

const DiveId = z.object({ id: z.uuid() });
const MemberParams = DiveId.extend({ dreadcastId: DreadcastId });
const ProgramParams = MemberParams.extend({ programId: z.uuid() });

/** The dive under way: clock, wounds, programs, journal. */
export const liveRoutes = (
  { requireUser }: Auth,
  livesOf: (user: User) => LiveRepo,
) => {
  const guards = middlewares(noStore, requireUser);
  const tags = ['live'];
  const theLive = {
    200: jsonContent(LiveResponse, 'The dive as it now stands'),
  };

  const getRoute = createRoute({
    method: 'get',
    path: '/dives/{id}/live',
    tags,
    description:
      'The dive under way. Asked every second: empty (204) while `since` is still its revision.',
    middleware: guards,
    request: { params: DiveId, query: LiveQuery },
    responses: {
      ...theLive,
      204: { description: 'Nothing changed' },
      ...errorResponses(400, 401, 404, 500),
    },
  });
  const startRoute = createRoute({
    method: 'post',
    path: '/dives/{id}/live',
    tags,
    description: 'Freezes the team and its loadouts, and starts the clock.',
    middleware: guards,
    request: { params: DiveId },
    responses: { ...theLive, ...errorResponses(400, 401, 403, 404, 422, 500) },
  });
  const setStartRoute = createRoute({
    method: 'put',
    path: '/dives/{id}/live/start',
    tags,
    description: 'Corrects when the dive started: the clock follows.',
    middleware: guards,
    request: { params: DiveId, body: jsonBody(StartPayload) },
    responses: {
      ...theLive,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });
  const resetRoute = createRoute({
    method: 'delete',
    path: '/dives/{id}/live',
    tags,
    description: 'Back to the preparation: the journal is lost.',
    middleware: guards,
    request: { params: DiveId },
    responses: {
      204: { description: 'Done' },
      ...errorResponses(400, 401, 403, 404, 500),
    },
  });
  const pvRoute = createRoute({
    method: 'put',
    path: '/dives/{id}/live/members/{dreadcastId}/pv',
    tags,
    description: 'PV left to a diver.',
    middleware: guards,
    request: { params: MemberParams, body: jsonBody(PvPayload) },
    responses: {
      ...theLive,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });
  const activationRoute = createRoute({
    method: 'put',
    path: '/dives/{id}/live/members/{dreadcastId}/programs/{programId}/activation',
    tags,
    description: 'Turns a program on, with its CPU, or off.',
    middleware: guards,
    request: { params: ProgramParams, body: jsonBody(ActivationPayload) },
    responses: {
      ...theLive,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });
  const swapRoute = createRoute({
    method: 'post',
    path: '/dives/{id}/live/members/{dreadcastId}/swap',
    tags,
    description:
      'Puts a stored program in the implant, in the place of another one.',
    middleware: guards,
    request: { params: MemberParams, body: jsonBody(SwapPayload) },
    responses: {
      ...theLive,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });
  const loadRoute = createRoute({
    method: 'put',
    path: '/dives/{id}/live/members/{dreadcastId}/programs/{programId}',
    tags,
    description:
      'Adds a forgotten program; in the implant, for the operator only.',
    middleware: guards,
    request: { params: ProgramParams, body: jsonBody(LoadPayload) },
    responses: {
      ...theLive,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });
  const unloadRoute = createRoute({
    method: 'delete',
    path: '/dives/{id}/live/members/{dreadcastId}/programs/{programId}',
    tags,
    description: 'Takes a program out of the dive.',
    middleware: guards,
    request: { params: ProgramParams },
    responses: {
      ...theLive,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });

  return featureRouter()
    .openapi(getRoute, async (c) => {
      const live = await livesOf(c.var.user).get(
        c.req.valid('param').id,
        c.req.valid('query').since,
      );
      return live === 'unchanged' ? c.body(null, 204) : c.json({ live }, 200);
    })
    .openapi(startRoute, async (c) => {
      const live = await livesOf(c.var.user).start(c.req.valid('param').id);
      return c.json({ live }, 200);
    })
    .openapi(setStartRoute, async (c) => {
      const live = await livesOf(c.var.user).setStart(
        c.req.valid('param').id,
        c.req.valid('json').startedAt,
      );
      return c.json({ live }, 200);
    })
    .openapi(resetRoute, async (c) => {
      await livesOf(c.var.user).reset(c.req.valid('param').id);
      return c.body(null, 204);
    })
    .openapi(pvRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      const live = await livesOf(c.var.user).setPv(
        id,
        dreadcastId,
        c.req.valid('json').pv,
      );
      return c.json({ live }, 200);
    })
    .openapi(activationRoute, async (c) => {
      const { id, dreadcastId, programId } = c.req.valid('param');
      const live = await livesOf(c.var.user).activate(
        id,
        dreadcastId,
        programId,
        c.req.valid('json').cpu,
      );
      return c.json({ live }, 200);
    })
    .openapi(swapRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      const { entering, leaving } = c.req.valid('json');
      const live = await livesOf(c.var.user).swap(
        id,
        dreadcastId,
        entering,
        leaving,
      );
      return c.json({ live }, 200);
    })
    .openapi(loadRoute, async (c) => {
      const { id, dreadcastId, programId } = c.req.valid('param');
      const live = await livesOf(c.var.user).load(
        id,
        dreadcastId,
        programId,
        c.req.valid('json').location,
      );
      return c.json({ live }, 200);
    })
    .openapi(unloadRoute, async (c) => {
      const { id, dreadcastId, programId } = c.req.valid('param');
      const live = await livesOf(c.var.user).unload(id, dreadcastId, programId);
      return c.json({ live }, 200);
    });
};
