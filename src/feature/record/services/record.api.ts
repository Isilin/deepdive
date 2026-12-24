import { queryOptions } from '@tanstack/react-query';

import { DIVES_KEY } from '@/feature/dive';
import { callApi } from '@/utils/api-client';
import { createRepositoryErrorClass } from '@/utils/repository-error';
import type { DiveRecord } from '@server/feature/record/record.schema';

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

/** null: no such link, or it was cut. */
export const sharedRecordQuery = (token: string) =>
  queryOptions({
    queryKey: ['shared', token],
    staleTime: 0,
    queryFn: async ({ signal }): Promise<DiveRecord | null> => {
      try {
        const { record } = await callApi(
          (client) => client.api.shared[':token'].$get({ param: { token } }),
          { ...READ, signal },
        );
        return record;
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
  });
