import { createRoute, z } from '@hono/zod-openapi';

import { requireAdmin, type Auth, type User } from '../../platform/auth.js';
import { noStore } from '../../platform/cache.js';
import { DreadcastId } from '../../platform/fields.js';
import { errorResponses, notFound } from '../../platform/http-errors.js';
import {
  featureRouter,
  jsonBody,
  jsonContent,
  middlewares,
} from '../../platform/router.js';
import type { ProgramRepo } from './program.repo.js';
import {
  AuthorsPayload,
  CreateProgramPayload,
  LinkAuthorPayload,
  LinkAuthorResponse,
  ProgramResponse,
  ProgramsResponse,
  PublishVersionPayload,
  UnlinkedAuthorsResponse,
  UpdateProgramPayload,
  VisibilityPayload,
} from './program.schema.js';

const ProgramId = z.object({ id: z.uuid() });
const GrantParams = z.object({ id: z.uuid(), dreadcastId: DreadcastId });

/** Programs: the shared catalogue, and each player's own. */
export const programRoutes = (
  { requireUser }: Auth,
  programsOf: (user: User) => ProgramRepo,
) => {
  const guards = middlewares(noStore, requireUser);
  const adminGuards = middlewares(noStore, requireUser, requireAdmin);
  const tags = ['programs'];
  const done = { 204: { description: 'Done' } };

  const listRoute = createRoute({
    method: 'get',
    path: '/programs',
    tags,
    description:
      'Programs the player can use: shared, their own, given to them.',
    middleware: guards,
    responses: {
      200: jsonContent(ProgramsResponse, 'Programs'),
      ...errorResponses(401, 500),
    },
  });
  const createRoute_ = createRoute({
    method: 'post',
    path: '/programs',
    tags,
    description: 'Creates a program, whose first author is the player.',
    middleware: guards,
    request: { body: jsonBody(CreateProgramPayload) },
    responses: {
      201: jsonContent(ProgramResponse, 'Created program'),
      ...errorResponses(400, 401, 500),
    },
  });
  const getRoute = createRoute({
    method: 'get',
    path: '/programs/{id}',
    tags,
    description: 'A program with its versions.',
    middleware: guards,
    request: { params: ProgramId },
    responses: {
      200: jsonContent(ProgramResponse, 'Program'),
      ...errorResponses(400, 401, 404, 500),
    },
  });
  const updateRoute = createRoute({
    method: 'put',
    path: '/programs/{id}',
    tags,
    description: 'Corrects a program and its current version.',
    middleware: guards,
    request: { params: ProgramId, body: jsonBody(UpdateProgramPayload) },
    responses: {
      200: jsonContent(ProgramResponse, 'Corrected program'),
      ...errorResponses(400, 401, 403, 404, 409, 500),
    },
  });
  const publishRoute = createRoute({
    method: 'post',
    path: '/programs/{id}/versions',
    tags,
    description: 'Publishes a new version, which becomes the current one.',
    middleware: guards,
    request: { params: ProgramId, body: jsonBody(PublishVersionPayload) },
    responses: {
      201: jsonContent(ProgramResponse, 'Program with its new version'),
      ...errorResponses(400, 401, 403, 404, 500),
    },
  });
  const visibilityRoute = createRoute({
    method: 'put',
    path: '/programs/{id}/visibility',
    tags,
    description: 'Shares a program with everyone, or keeps it personal.',
    middleware: guards,
    request: { params: ProgramId, body: jsonBody(VisibilityPayload) },
    responses: { ...done, ...errorResponses(400, 401, 403, 404, 500) },
  });
  const authorsRoute = createRoute({
    method: 'put',
    path: '/programs/{id}/authors',
    tags,
    description: 'Replaces the authors: players, or mere names.',
    middleware: guards,
    request: { params: ProgramId, body: jsonBody(AuthorsPayload) },
    responses: { ...done, ...errorResponses(400, 401, 403, 404, 422, 500) },
  });
  const giveRoute = createRoute({
    method: 'put',
    path: '/programs/{id}/grants/{dreadcastId}',
    tags,
    description: 'Gives a personal program to a diver.',
    middleware: guards,
    request: { params: GrantParams },
    responses: { ...done, ...errorResponses(400, 401, 403, 404, 422, 500) },
  });
  const takeBackRoute = createRoute({
    method: 'delete',
    path: '/programs/{id}/grants/{dreadcastId}',
    tags,
    description: 'Takes a program back from a diver.',
    middleware: guards,
    request: { params: GrantParams },
    responses: { ...done, ...errorResponses(400, 401, 403, 404, 500) },
  });
  const removeRoute = createRoute({
    method: 'delete',
    path: '/programs/{id}',
    tags,
    description: 'Deletes a program and its versions.',
    middleware: guards,
    request: { params: ProgramId },
    responses: { ...done, ...errorResponses(400, 401, 403, 404, 500) },
  });
  const unlinkedRoute = createRoute({
    method: 'get',
    path: '/admin/unlinked-authors',
    // Not in the public documentation: see requireAdmin.
    hide: true,
    tags,
    description: 'Authors of the shared catalogue without an account.',
    middleware: adminGuards,
    responses: {
      200: jsonContent(UnlinkedAuthorsResponse, 'Authors'),
      ...errorResponses(401, 500),
    },
  });
  const linkRoute = createRoute({
    method: 'post',
    path: '/admin/author-links',
    hide: true,
    tags,
    description: 'Gives the shared programs signed by a name to a player.',
    middleware: adminGuards,
    request: { body: jsonBody(LinkAuthorPayload) },
    responses: {
      200: jsonContent(LinkAuthorResponse, 'Programs linked'),
      ...errorResponses(400, 401, 404, 422, 500),
    },
  });

  return featureRouter()
    .openapi(listRoute, async (c) =>
      c.json({ programs: await programsOf(c.var.user).list() }, 200),
    )
    .openapi(createRoute_, async (c) => {
      const program = await programsOf(c.var.user).create(c.req.valid('json'));
      return c.json({ program }, 201);
    })
    .openapi(getRoute, async (c) => {
      const program = await programsOf(c.var.user).get(c.req.valid('param').id);
      return c.json({ program }, 200);
    })
    .openapi(updateRoute, async (c) => {
      const program = await programsOf(c.var.user).update(
        c.req.valid('param').id,
        c.req.valid('json'),
      );
      return c.json({ program }, 200);
    })
    .openapi(publishRoute, async (c) => {
      const program = await programsOf(c.var.user).publish(
        c.req.valid('param').id,
        c.req.valid('json').version,
      );
      return c.json({ program }, 201);
    })
    .openapi(visibilityRoute, async (c) => {
      await programsOf(c.var.user).setVisibility(
        c.req.valid('param').id,
        c.req.valid('json').visibility,
      );
      return c.body(null, 204);
    })
    .openapi(authorsRoute, async (c) => {
      await programsOf(c.var.user).setAuthors(
        c.req.valid('param').id,
        c.req.valid('json').authors,
      );
      return c.body(null, 204);
    })
    .openapi(giveRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      await programsOf(c.var.user).give(id, dreadcastId);
      return c.body(null, 204);
    })
    .openapi(takeBackRoute, async (c) => {
      const { id, dreadcastId } = c.req.valid('param');
      await programsOf(c.var.user).takeBack(id, dreadcastId);
      return c.body(null, 204);
    })
    .openapi(removeRoute, async (c) => {
      await programsOf(c.var.user).remove(c.req.valid('param').id);
      return c.body(null, 204);
    })
    .openapi(unlinkedRoute, async (c) =>
      c.json({ authors: await programsOf(c.var.user).unlinkedAuthors() }, 200),
    )
    .openapi(linkRoute, async (c) => {
      const { name, dreadcastId } = c.req.valid('json');
      const linked = await programsOf(c.var.user).linkAuthor(name, dreadcastId);
      if (linked === 0) {
        throw notFound('Aucun programme libre à ce nom : rechargez la page.');
      }
      return c.json({ linked }, 200);
    });
};
