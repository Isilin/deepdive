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
import { UsableProgramsResponse } from '../dive/dive.schema.js';
import type { DiverRepo } from './diver.repo.js';
import {
  DiverPayload,
  DiversResponse,
  PlayersResponse,
} from './diver.schema.js';
import { DiverSheetResponse, ProfilePayload } from './profile.schema.js';

const DiverId = z.object({ dreadcastId: DreadcastId });
const ProfileId = DiverId.extend({ profileId: z.uuid() });

/**
 * Sheets of the divers: read by every player, written by their owner, the
 * operator of their dives and the admins.
 */
export const diverRoutes = (
  { requireUser }: Auth,
  diversOf: (user: User) => DiverRepo,
) => {
  const guards = middlewares(noStore, requireUser);
  const tags = ['divers'];
  const theSheet = { 200: jsonContent(DiverSheetResponse, 'Sheet') };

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
    description:
      'Sheet of one player, with its profiles for those who may change it.',
    middleware: guards,
    request: { params: DiverId },
    responses: { ...theSheet, ...errorResponses(400, 401, 404, 500) },
  });
  const saveRoute = createRoute({
    method: 'put',
    path: '/divers/{dreadcastId}',
    tags,
    description: 'Creates or replaces a sheet.',
    middleware: guards,
    request: { params: DiverId, body: jsonBody(DiverPayload) },
    responses: { ...theSheet, ...errorResponses(400, 401, 403, 404, 500) },
  });
  const programsRoute = createRoute({
    method: 'get',
    path: '/divers/{dreadcastId}/programs',
    tags,
    description:
      'Programs a profile of the diver can take along, among those the player can see.',
    middleware: guards,
    request: { params: DiverId },
    responses: {
      200: jsonContent(UsableProgramsResponse, 'Ids of the programs'),
      ...errorResponses(400, 401, 403, 500),
    },
  });
  const addProfileRoute = createRoute({
    method: 'post',
    path: '/divers/{dreadcastId}/profiles',
    tags,
    description: 'Adds a profile. The first one is the favorite.',
    middleware: guards,
    request: { params: DiverId, body: jsonBody(ProfilePayload) },
    responses: { ...theSheet, ...errorResponses(400, 401, 403, 404, 422, 500) },
  });
  const saveProfileRoute = createRoute({
    method: 'put',
    path: '/divers/{dreadcastId}/profiles/{profileId}',
    tags,
    description:
      'Replaces a profile. The dives to come that follow it still do.',
    middleware: guards,
    request: { params: ProfileId, body: jsonBody(ProfilePayload) },
    responses: { ...theSheet, ...errorResponses(400, 401, 403, 404, 422, 500) },
  });
  const removeProfileRoute = createRoute({
    method: 'delete',
    path: '/divers/{dreadcastId}/profiles/{profileId}',
    tags,
    description: 'Removes a profile. The oldest one left becomes the favorite.',
    middleware: guards,
    request: { params: ProfileId },
    responses: { ...theSheet, ...errorResponses(400, 401, 403, 404, 500) },
  });
  const playersRoute = createRoute({
    method: 'get',
    path: '/players',
    tags,
    description: 'Every player, to pick one by name.',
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
      const sheet = await diversOf(c.var.user).get(dreadcastId);
      return c.json({ sheet }, 200);
    })
    .openapi(saveRoute, async (c) => {
      const sheet = await diversOf(c.var.user).save(
        c.req.valid('param').dreadcastId,
        c.req.valid('json'),
      );
      return c.json({ sheet }, 200);
    })
    .openapi(programsRoute, async (c) => {
      const programIds = await diversOf(c.var.user).usablePrograms(
        c.req.valid('param').dreadcastId,
      );
      return c.json({ programIds }, 200);
    })
    .openapi(addProfileRoute, async (c) => {
      const sheet = await diversOf(c.var.user).saveProfile(
        c.req.valid('param').dreadcastId,
        null,
        c.req.valid('json'),
      );
      return c.json({ sheet }, 200);
    })
    .openapi(saveProfileRoute, async (c) => {
      const { dreadcastId, profileId } = c.req.valid('param');
      const sheet = await diversOf(c.var.user).saveProfile(
        dreadcastId,
        profileId,
        c.req.valid('json'),
      );
      return c.json({ sheet }, 200);
    })
    .openapi(removeProfileRoute, async (c) => {
      const { dreadcastId, profileId } = c.req.valid('param');
      const sheet = await diversOf(c.var.user).removeProfile(
        dreadcastId,
        profileId,
      );
      return c.json({ sheet }, 200);
    })
    .openapi(playersRoute, async (c) =>
      c.json({ players: await diversOf(c.var.user).players() }, 200),
    );
};
