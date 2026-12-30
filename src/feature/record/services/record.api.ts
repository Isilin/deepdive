import { queryOptions, type QueryClient } from '@tanstack/react-query';

import { DIVES_KEY } from '@/feature/dive';
import { callApi } from '@/utils/api-client';
import { createRepositoryErrorClass } from '@/utils/repository-error';
import type {
  DiveRecord,
  SharedDive,
  SharedLive,
} from '@server/feature/record/record.schema';

export type { DiveRecord };

const RecordError = createRepositoryErrorClass('RecordError');

const message =
  'Le journal ne répond pas. Vérifiez votre connexion, puis réessayez.';
const READ = {
  ErrorClass: RecordError,
  failed: { code: 'RECORD_FAILED', message },
  invalid: { code: 'RECORD_INVALID', message },
};

/** `endedAt` tells two closings apart: a dive can be reopened in between. */
export const recordQuery = (id: string, endedAt: string) =>
  queryOptions({
    queryKey: [...DIVES_KEY, 'record', id, endedAt],
    queryFn: async ({ signal }) =>
      (
        await callApi(
          (client) => client.api.dives[':id'].record.$get({ param: { id } }),
          { ...READ, signal },
        )
      ).record,
  });

/** Watched from afar: a little behind the team is fine. */
export const LIVE_REFRESH = 2_000;
const WAITING_REFRESH = 10_000;
/** A silent network never answers: past this, the connection is lost. */
const TIMEOUT = 6_000;

/** What a link shows, with what the clock of this computer lacks. */
export type SharedView = Omit<SharedDive, 'live'> & {
  live: (SharedLive & { clockOffset: number }) | null;
};

const view = ({ live, ...shared }: SharedDive): SharedView => ({
  ...shared,
  live: live && {
    ...live,
    clockOffset: Date.parse(live.now) - Date.now(),
  },
});

/** null: no such link, or it was cut. */
export const sharedKey = (token: string) => ['shared', token] as const;

export const sharedDiveQuery = (queryClient: QueryClient, token: string) =>
  queryOptions({
    queryKey: sharedKey(token),
    staleTime: 0,
    // As the live screen of the team: offline, it says so.
    networkMode: 'always',
    retry: 1,
    retryDelay: 1_000,
    queryFn: async ({ signal }): Promise<SharedView | null> => {
      const known = queryClient.getQueryData<SharedView | null>(
        sharedKey(token),
      );
      try {
        const body = await callApi(
          (client) =>
            client.api.shared[':token'].$get({
              param: { token },
              // A record may change without a new revision: its report.
              query:
                known && !known.record ? { since: String(known.revision) } : {},
            }),
          {
            ...READ,
            signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]),
          },
        );
        return body && 'revision' in body ? view(body) : (known ?? null);
      } catch (error) {
        // 400: the address was cut short on its way.
        if (
          error instanceof RecordError &&
          (error.status === 404 || error.status === 400)
        ) {
          return null;
        }
        throw error;
      }
    },
    refetchInterval: ({ state: { data } }) => {
      if (!data || data.record) {
        return false;
      }
      return data.live ? LIVE_REFRESH : WAITING_REFRESH;
    },
  });
