import { queryOptions, useMutation } from '@tanstack/react-query';

import { DiverError, useKeepSheet, WRITE } from '@/feature/diver';
import { callApi } from '@/utils/api-client';
import type { ProfilePayload } from '@server/feature/diver/profile.schema';

const READ_FAILED =
  'Le catalogue ne répond pas. Vérifiez votre connexion, puis réessayez.';

/** Ids of the programs a diver can take, among those the player sees. */
export const usableByDiverQuery = (dreadcastId: string) =>
  queryOptions({
    queryKey: ['divers', 'usable', dreadcastId],
    staleTime: 30_000,
    queryFn: async ({ signal }) =>
      (
        await callApi(
          (client) =>
            client.api.divers[':dreadcastId'].programs.$get({
              param: { dreadcastId },
            }),
          {
            ErrorClass: DiverError,
            failed: { code: 'DIVERS_FAILED', message: READ_FAILED },
            invalid: { code: 'DIVERS_INVALID', message: READ_FAILED },
            signal,
            apiMessage: true,
          },
        )
      ).programIds,
  });

export const useSaveProfile = (dreadcastId: string) => {
  const keep = useKeepSheet();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      /** Absent: a new profile. */
      id?: string;
      payload: ProfilePayload;
    }) =>
      (
        await callApi((client) => {
          const { profiles } = client.api.divers[':dreadcastId'];
          return id === undefined
            ? profiles.$post({ param: { dreadcastId }, json: payload })
            : profiles[':profileId'].$put({
                param: { dreadcastId, profileId: id },
                json: payload,
              });
        }, WRITE)
      ).sheet,
    onSuccess: keep,
  });
};

export const useRemoveProfile = (dreadcastId: string) => {
  const keep = useKeepSheet();
  return useMutation({
    mutationFn: async (profileId: string) =>
      (
        await callApi(
          (client) =>
            client.api.divers[':dreadcastId'].profiles[':profileId'].$delete({
              param: { dreadcastId, profileId },
            }),
          WRITE,
        )
      ).sheet,
    onSuccess: keep,
  });
};
