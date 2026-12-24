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

export type { Diver };
export type Player = PlayersResponse['players'][number];

const DiverError = createRepositoryErrorClass('DiverError');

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

/** null: the player has no sheet. */
export const diverQuery = (dreadcastId: string) =>
  queryOptions({
    queryKey: ['divers', 'one', dreadcastId],
    staleTime: STALE_TIME,
    queryFn: async ({ signal }): Promise<Diver | null> => {
      try {
        const { diver } = await callApi(
          (client) =>
            client.api.divers[':dreadcastId'].$get({ param: { dreadcastId } }),
          { ...options(READ_FAILED), signal },
        );
        return diver;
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

export const useSaveDiver = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: DiverPayload) =>
      callApi((client) => client.api.divers.me.$put({ json: payload }), {
        ...options(
          'La fiche n’a pas été enregistrée. Vérifiez votre connexion, puis réessayez.',
        ),
        apiMessage: true,
      }),
    onSuccess: ({ diver }) => {
      queryClient.setQueryData(diverQuery(diver.dreadcastId).queryKey, diver);
      void queryClient.invalidateQueries({ queryKey: diversQuery.queryKey });
      return queryClient.invalidateQueries({ queryKey: playersQuery.queryKey });
    },
  });
};
