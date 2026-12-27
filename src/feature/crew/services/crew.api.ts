import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { callApi, type ApiCallOptions } from '@/utils/api-client';
import { createRepositoryErrorClass } from '@/utils/repository-error';
import type { Crew, CrewPayload } from '@server/feature/crew/crew.schema';

export type { Crew, CrewPayload };

const CrewError = createRepositoryErrorClass('CrewError');

const options = (message: string) => ({
  ErrorClass: CrewError,
  failed: { code: 'CREWS_FAILED', message },
  invalid: { code: 'CREWS_INVALID', message },
});

const WRITE: ApiCallOptions = {
  ...options(
    'L’équipe n’a pas été enregistrée. Vérifiez votre connexion, puis réessayez.',
  ),
  apiMessage: true,
};

/** Their members answer at any time. */
const STALE_TIME = 5_000;

export const crewsQuery = queryOptions({
  queryKey: ['crews'],
  staleTime: STALE_TIME,
  queryFn: async ({ signal }) =>
    (
      await callApi((client) => client.api.crews.$get(), {
        ...options(
          'Les équipes ne répondent pas. Vérifiez votre connexion, puis réessayez.',
        ),
        signal,
      })
    ).crews,
});

/** Creates a crew, or replaces the one of this id. */
export const useSaveCrew = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id?: string;
      payload: CrewPayload;
    }): Promise<Crew> => {
      if (id !== undefined) {
        const changed = await callApi(
          (client) =>
            client.api.crews[':id'].$put({ param: { id }, json: payload }),
          WRITE,
        );
        return changed.crew;
      }
      const created = await callApi(
        (client) => client.api.crews.$post({ json: payload }),
        WRITE,
      );
      return created.crew;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: crewsQuery.queryKey }),
  });
};

/** Asks someone who declined once more. */
export const useInviteAgain = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (param: { id: string; dreadcastId: string }) =>
      callApi(
        (client) =>
          client.api.crews[':id'].members[':dreadcastId'].invitation.$post({
            param,
          }),
        WRITE,
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: crewsQuery.queryKey }),
  });
};

export const useLeaveCrew = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      callApi(
        (client) =>
          client.api.crews[':id'].members.me.$delete({ param: { id } }),
        WRITE,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: crewsQuery.queryKey });
    },
  });
};

export const useDeleteCrew = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      callApi(
        (client) => client.api.crews[':id'].$delete({ param: { id } }),
        WRITE,
      ),
    // Not awaited: the page would close before its own follow-up runs.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: crewsQuery.queryKey });
    },
  });
};
