import { createRoute, z } from '@hono/zod-openapi';

import type { Auth } from '../../platform/auth.js';
import { noStore } from '../../platform/cache.js';
import { errorResponses } from '../../platform/http-errors.js';
import {
  featureRouter,
  jsonContent,
  middlewares,
} from '../../platform/router.js';
import { LiveQuery } from '../live/live.schema.js';
import type { RecordRepo } from './record.repo.js';
import { RecordResponse, SharedDive } from './record.schema.js';

/** As dive.repo.postgres.ts makes it: 24 bytes in base64url. */
const ShareToken = z.string().regex(/^[\w-]{32}$/);

/** Closed dives, and what the link of a dive shows. */
export const recordRoutes = (
  { requireUser }: Auth,
  records: () => RecordRepo,
) => {
  const tags = ['records'];
  const theRecord = {
    200: jsonContent(RecordResponse, 'What is left of the dive'),
  };

  const teamRoute = createRoute({
    method: 'get',
    path: '/dives/{id}/record',
    tags,
    description: 'A closed dive, for its team.',
    middleware: middlewares(noStore, requireUser),
    request: { params: z.object({ id: z.uuid() }) },
    responses: { ...theRecord, ...errorResponses(400, 401, 404, 500) },
  });
  const linkRoute = createRoute({
    method: 'get',
    path: '/shared/{token}',
    tags,
    description:
      'A dive for whoever holds its link: under way, then its record. No account, no player id, no persona, no briefing. Empty (204) while `since` is still its revision.',
    middleware: middlewares(noStore),
    request: { params: z.object({ token: ShareToken }), query: LiveQuery },
    responses: {
      200: jsonContent(SharedDive, 'The dive as its link shows it'),
      204: { description: 'Nothing changed' },
      ...errorResponses(400, 404, 500),
    },
  });

  return featureRouter()
    .openapi(teamRoute, async (c) => {
      const record = await records().ofTeam(
        c.var.user,
        c.req.valid('param').id,
      );
      return c.json({ record }, 200);
    })
    .openapi(linkRoute, async (c) => {
      const shared = await records().byLink(
        c.req.valid('param').token,
        c.req.valid('query').since,
      );
      return shared === 'unchanged' ? c.body(null, 204) : c.json(shared, 200);
    });
};
