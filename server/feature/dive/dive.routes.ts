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
import type { DiveRepo } from './dive.repo.js';
import {
  AddMemberPayload,
  ApplyCrewPayload,
  ApplyProfilePayload,
  CreateDivePayload,
  DiveResponse,
  DivesResponse,
  EndQuery,
  LateJoinPayload,
  LeaveQuery,
  LoadPayload,
  OutcomePayload,
  ReportPayload,
  RolesPayload,
  UpdateDivePayload,
  UsableProgramsResponse,
} from './dive.schema.js';

const DiveId = z.object({ id: z.uuid() });
const MemberParams = DiveId.extend({ dreadcastId: DreadcastId });
const ProgramParams = MemberParams.extend({ programId: z.uuid() });

/** Dives and their preparation: team, places, loadouts. */
export const diveRoutes = (
  { requireUser }: Auth,
  divesOf: (user: User) => DiveRepo,
) => {
  const guards = middlewares(noStore, requireUser);
  const tags = ['dives'];
  const done = { 204: { description: 'Done' } };
  const theDive = {
    200: jsonContent(DiveResponse, 'The dive as it now stands'),
  };

  const listRoute = createRoute({
    method: 'get',
    path: '/dives',
    tags,
    description: 'Dives the player created or is a member of.',
    middleware: guards,
    responses: {
      200: jsonContent(DivesResponse, 'Dives'),
      ...errorResponses(401, 500),
    },
  });
  const createRoute_ = createRoute({
    method: 'post',
    path: '/dives',
    tags,
    description:
      'Prepares a dive: with a saved team, like a former dive, or the player alone.',
    middleware: guards,
    request: { body: jsonBody(CreateDivePayload) },
    responses: {
      201: jsonContent(DiveResponse, 'Created dive'),
      ...errorResponses(400, 401, 404, 500),
    },
  });
  const getRoute = createRoute({
    method: 'get',
    path: '/dives/{id}',
    tags,
    description: 'A dive with its team and what each member takes along.',
    middleware: guards,
    request: { params: DiveId },
    responses: { ...theDive, ...errorResponses(400, 401, 404, 500) },
  });
  const updateRoute = createRoute({
    method: 'put',
    path: '/dives/{id}',
    tags,
    description: 'Changes the name, date, objective and briefing.',
    middleware: guards,
    request: { params: DiveId, body: jsonBody(UpdateDivePayload) },
    responses: { ...theDive, ...errorResponses(400, 401, 403, 404, 409, 500) },
  });
  const removeRoute = createRoute({
    method: 'delete',
    path: '/dives/{id}',
    tags,
    description: 'Deletes a dive: its creator only.',
    middleware: guards,
    request: { params: DiveId },
    responses: { ...done, ...errorResponses(400, 401, 403, 404, 500) },
  });
  const addMemberRoute = createRoute({
    method: 'post',
    path: '/dives/{id}/members',
    tags,
    description:
      'Invites a player, in the place of their favorite profile. Those who trust the player join at once.',
    middleware: guards,
    request: { params: DiveId, body: jsonBody(AddMemberPayload) },
    responses: {
      ...theDive,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });
  const cancelRoute = createRoute({
    method: 'delete',
    path: '/dives/{id}/invitations/{dreadcastId}',
    tags,
    description: 'Takes an invitation back.',
    middleware: guards,
    request: { params: MemberParams },
    responses: { ...theDive, ...errorResponses(400, 401, 403, 404, 500) },
  });
  const addObserverRoute = createRoute({
    method: 'post',
    path: '/dives/{id}/observers',
    tags,
    description:
      'Invites a player to watch the dive. Those who trust the player do at once.',
    middleware: guards,
    request: { params: DiveId, body: jsonBody(AddMemberPayload) },
    responses: {
      ...theDive,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });
  const removeObserverRoute = createRoute({
    method: 'delete',
    path: '/dives/{id}/observers/{dreadcastId}',
    tags,
    description: 'Removes an observer, or stops watching.',
    middleware: guards,
    request: { params: MemberParams },
    responses: { ...done, ...errorResponses(400, 401, 403, 404, 500) },
  });
  const lateJoinRoute = createRoute({
    method: 'put',
    path: '/dives/{id}/late-join',
    tags,
    description:
      'Says whether invitations sent before the launch still hold after it.',
    middleware: guards,
    request: { params: DiveId, body: jsonBody(LateJoinPayload) },
    responses: { ...theDive, ...errorResponses(400, 401, 403, 404, 409, 500) },
  });
  const rolesRoute = createRoute({
    method: 'put',
    path: '/dives/{id}/members/{dreadcastId}/roles',
    tags,
    description:
      'Gives a member their place, and the lead. Whoever gives up the lead names who takes it.',
    middleware: guards,
    request: { params: MemberParams, body: jsonBody(RolesPayload) },
    responses: {
      ...theDive,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });
  const removeMemberRoute = createRoute({
    method: 'delete',
    path: '/dives/{id}/members/{dreadcastId}',
    tags,
    description: 'Removes a member, or leaves the dive.',
    middleware: guards,
    request: { params: MemberParams, query: LeaveQuery },
    responses: {
      ...done,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });
  const crewRoute = createRoute({
    method: 'post',
    path: '/dives/{id}/crew',
    tags,
    description:
      'Adds a team of the player and gives its members their places.',
    middleware: guards,
    request: { params: DiveId, body: jsonBody(ApplyCrewPayload) },
    responses: { ...theDive, ...errorResponses(400, 401, 403, 404, 500) },
  });
  const usableRoute = createRoute({
    method: 'get',
    path: '/dives/{id}/members/{dreadcastId}/programs',
    tags,
    description:
      'Programs the member can take along, among those the player can see.',
    middleware: guards,
    request: { params: MemberParams },
    responses: {
      200: jsonContent(UsableProgramsResponse, 'Ids of the programs'),
      ...errorResponses(400, 401, 403, 404, 422, 500),
    },
  });
  const profileRoute = createRoute({
    method: 'put',
    path: '/dives/{id}/members/{dreadcastId}/profile',
    tags,
    description:
      'Replaces what a member takes along by one of their profiles, before the launch.',
    middleware: guards,
    request: { params: MemberParams, body: jsonBody(ApplyProfilePayload) },
    responses: {
      ...theDive,
      ...errorResponses(400, 401, 403, 404, 409, 422, 500),
    },
  });
  const loadRoute = createRoute({
    method: 'put',
    path: '/dives/{id}/members/{dreadcastId}/programs/{programId}',
    tags,
    description: 'Takes a program along, in the implant or beside it.',
    middleware: guards,
    request: { params: ProgramParams, body: jsonBody(LoadPayload) },
    responses: { ...theDive, ...errorResponses(400, 401, 403, 404, 422, 500) },
  });
  const unloadRoute = createRoute({
    method: 'delete',
    path: '/dives/{id}/members/{dreadcastId}/programs/{programId}',
    tags,
    description: 'Leaves a program behind.',
    middleware: guards,
    request: { params: ProgramParams },
    responses: { ...theDive, ...errorResponses(400, 401, 403, 404, 422, 500) },
  });

  const step = {
    tags,
    middleware: guards,
    request: { params: DiveId },
    responses: { ...theDive, ...errorResponses(400, 401, 403, 404, 409, 500) },
  };
  const endRoute = createRoute({
    ...step,
    method: 'post',
    path: '/dives/{id}/end',
    description:
      'Closes the dive: the clock stops, the journal is kept. `outcome` says how it turned out.',
    request: { params: DiveId, query: EndQuery },
  });
  const reopenRoute = createRoute({
    ...step,
    method: 'delete',
    path: '/dives/{id}/end',
    description: 'Undoes a closing made too soon.',
  });
  const outcomeRoute = createRoute({
    ...step,
    method: 'put',
    path: '/dives/{id}/outcome',
    description: 'Says how a closed dive turned out.',
    request: { params: DiveId, body: jsonBody(OutcomePayload) },
  });
  const reportRoute = createRoute({
    ...step,
    method: 'put',
    path: '/dives/{id}/report',
    description: 'Writes the report of a closed dive.',
    request: { params: DiveId, body: jsonBody(ReportPayload) },
  });
  const shareRoute = createRoute({
    ...step,
    method: 'post',
    path: '/dives/{id}/share',
    description: 'Opens a read-only link: the dive under way, then its record.',
  });
  const unshareRoute = createRoute({
    ...step,
    method: 'delete',
    path: '/dives/{id}/share',
    description: 'Cuts the read-only link.',
  });

  return featureRouter()
    .openapi(listRoute, async (c) =>
      c.json({ dives: await divesOf(c.var.user).list() }, 200),
    )
    .openapi(createRoute_, async (c) => {
      const dive = await divesOf(c.var.user).create(c.req.valid('json'));
      return c.json({ dive }, 201);
    })
    .openapi(getRoute, async (c) => {
      const dive = await divesOf(c.var.user).get(c.req.valid('param').id);
      return c.json({ dive }, 200);
    })
    .openapi(updateRoute, async (c) => {
      const dive = await divesOf(c.var.user).update(
        c.req.valid('param').id,
        c.req.valid('json'),
      );
      return c.json({ dive }, 200);
    })
    .openapi(removeRoute, async (c) => {
      await divesOf(c.var.user).remove(c.req.valid('param').id);
      return c.body(null, 204);
    })
    .openapi(addMemberRoute, async (c) => {
      const dive = await divesOf(c.var.user).addMember(
        c.req.valid('param').id,
        c.req.valid('json').dreadcastId,
      );
      return c.json({ dive }, 200);
    })
    .openapi(cancelRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      const dive = await divesOf(c.var.user).cancelInvitation(id, dreadcastId);
      return c.json({ dive }, 200);
    })
    .openapi(addObserverRoute, async (c) => {
      const dive = await divesOf(c.var.user).addObserver(
        c.req.valid('param').id,
        c.req.valid('json').dreadcastId,
      );
      return c.json({ dive }, 200);
    })
    .openapi(removeObserverRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      await divesOf(c.var.user).removeObserver(id, dreadcastId);
      return c.body(null, 204);
    })
    .openapi(lateJoinRoute, async (c) => {
      const dive = await divesOf(c.var.user).setLateJoin(
        c.req.valid('param').id,
        c.req.valid('json').lateJoin,
      );
      return c.json({ dive }, 200);
    })
    .openapi(rolesRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      const { roles, successor } = c.req.valid('json');
      const dive = await divesOf(c.var.user).setRoles(
        id,
        dreadcastId,
        roles,
        successor,
      );
      return c.json({ dive }, 200);
    })
    .openapi(removeMemberRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      await divesOf(c.var.user).removeMember(
        id,
        dreadcastId,
        c.req.valid('query').successor,
      );
      return c.body(null, 204);
    })
    .openapi(crewRoute, async (c) => {
      const dive = await divesOf(c.var.user).applyCrew(
        c.req.valid('param').id,
        c.req.valid('json').crewId,
      );
      return c.json({ dive }, 200);
    })
    .openapi(usableRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      const programIds = await divesOf(c.var.user).usablePrograms(
        id,
        dreadcastId,
      );
      return c.json({ programIds }, 200);
    })
    .openapi(profileRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      const dive = await divesOf(c.var.user).applyProfile(
        id,
        dreadcastId,
        c.req.valid('json').profileId,
      );
      return c.json({ dive }, 200);
    })
    .openapi(loadRoute, async (c) => {
      const { id, dreadcastId, programId } = c.req.valid('param');
      const dive = await divesOf(c.var.user).load(
        id,
        dreadcastId,
        programId,
        c.req.valid('json').location,
      );
      return c.json({ dive }, 200);
    })
    .openapi(unloadRoute, async (c) => {
      const { id, dreadcastId, programId } = c.req.valid('param');
      const dive = await divesOf(c.var.user).unload(id, dreadcastId, programId);
      return c.json({ dive }, 200);
    })
    .openapi(endRoute, async (c) => {
      const dive = await divesOf(c.var.user).end(
        c.req.valid('param').id,
        c.req.valid('query').outcome,
      );
      return c.json({ dive }, 200);
    })
    .openapi(reopenRoute, async (c) => {
      const dive = await divesOf(c.var.user).reopen(c.req.valid('param').id);
      return c.json({ dive }, 200);
    })
    .openapi(outcomeRoute, async (c) => {
      const dive = await divesOf(c.var.user).setOutcome(
        c.req.valid('param').id,
        c.req.valid('json').outcome,
      );
      return c.json({ dive }, 200);
    })
    .openapi(reportRoute, async (c) => {
      const dive = await divesOf(c.var.user).saveReport(
        c.req.valid('param').id,
        c.req.valid('json'),
      );
      return c.json({ dive }, 200);
    })
    .openapi(shareRoute, async (c) => {
      const dive = await divesOf(c.var.user).share(c.req.valid('param').id);
      return c.json({ dive }, 200);
    })
    .openapi(unshareRoute, async (c) => {
      const dive = await divesOf(c.var.user).unshare(c.req.valid('param').id);
      return c.json({ dive }, 200);
    });
};
