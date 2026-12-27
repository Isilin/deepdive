import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { callApi } from '@/utils/api-client';
import { createRepositoryErrorClass } from '@/utils/repository-error';
import type {
  Diver,
  DiverPayload,
  PlayersResponse,
} from '@server/feature/diver/diver.schema';
import type { DiverSheet } from '@server/feature/diver/profile.schema';

export type { Diver, DiverSheet };
export type Player = PlayersResponse['players'][number];

export const DiverError = createRepositoryErrorClass('DiverError');

const options = (message: string) => ({
  ErrorClass: DiverError,
  failed: { code: 'DIVERS_FAILED', message },
  invalid: { code: 'DIVERS_INVALID', message },
});

const READ_FAILED =
  'Les fiches de plongeurs ne répondent pas. Vérifiez votre connexion, puis réessayez.';

/** Other players change these at any time: short-lived. */
const STALE_TIME = 30_000;

export const diversQuery = queryOptions({
  queryKey: ['divers', 'list'],
  staleTime: STALE_TIME,
  queryFn: async ({ signal }) =>
    (
      await callApi((client) => client.api.divers.$get(), {
        ...options(READ_FAILED),
        signal,
      })
    ).divers,
});

/** null: no such player. Their sheet may still be empty. */
export const diverQuery = (dreadcastId: string) =>
  queryOptions({
    queryKey: ['divers', 'one', dreadcastId],
    staleTime: STALE_TIME,
    queryFn: async ({ signal }): Promise<DiverSheet | null> => {
      try {
        const { sheet } = await callApi(
          (client) =>
            client.api.divers[':dreadcastId'].$get({ param: { dreadcastId } }),
          { ...options(READ_FAILED), signal },
        );
        return sheet;
      } catch (error) {
        // 400: the address holds no id at all.
        if (
          error instanceof DiverError &&
          (error.status === 404 || error.status === 400)
        ) {
          return null;
        }
        throw error;
      }
    },
  });

export const playersQuery = queryOptions({
  queryKey: ['players'],
  staleTime: STALE_TIME,
  queryFn: async ({ signal }) =>
    (
      await callApi((client) => client.api.players.$get(), {
        ...options('La liste des joueurs ne répond pas. Réessayez.'),
        signal,
      })
    ).players,
});

/**
 * The answer is the sheet as it now stands. The dives follow it: the UBA of
 * the team, and the loadouts that come from a profile.
 */
export const useKeepSheet = () => {
  const queryClient = useQueryClient();
  return (sheet: DiverSheet) => {
    queryClient.setQueryData(diverQuery(sheet.dreadcastId).queryKey, sheet);
    void queryClient.invalidateQueries({ queryKey: diversQuery.queryKey });
    void queryClient.invalidateQueries({ queryKey: ['dives'] });
  };
};

export const WRITE = {
  ...options(
    'La fiche n’a pas été enregistrée. Vérifiez votre connexion, puis réessayez.',
  ),
  apiMessage: true,
};

export const useSaveDiver = (dreadcastId: string) => {
  const keep = useKeepSheet();
  return useMutation({
    mutationFn: async (payload: DiverPayload) =>
      (
        await callApi(
          (client) =>
            client.api.divers[':dreadcastId'].$put({
              param: { dreadcastId },
              json: payload,
            }),
          WRITE,
        )
      ).sheet,
    onSuccess: keep,
  });
};
