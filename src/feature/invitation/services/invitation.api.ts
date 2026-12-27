import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { callApi, type ApiCallOptions } from '@/utils/api-client';
import { createRepositoryErrorClass } from '@/utils/repository-error';
import type {
  DiveInvitation,
  Invitations,
} from '@server/feature/invitation/invitation.schema';

export type { DiveInvitation, Invitations };

const InvitationError = createRepositoryErrorClass('InvitationError');

const options = (message: string) => ({
  ErrorClass: InvitationError,
  failed: { code: 'INVITATIONS_FAILED', message },
  invalid: { code: 'INVITATIONS_INVALID', message },
});

const WRITE: ApiCallOptions = {
  ...options(
    'La réponse n’a pas été enregistrée. Vérifiez votre connexion, puis réessayez.',
  ),
  apiMessage: true,
};

/** Someone may be waiting for the answer. */
const REFRESH = 20_000;

export const invitationsQuery = queryOptions({
  queryKey: ['invitations'],
  staleTime: REFRESH / 2,
  refetchInterval: REFRESH,
  queryFn: ({ signal }) =>
    callApi((client) => client.api.invitations.$get(), {
      ...options('Les invitations ne répondent pas. Réessayez.'),
      signal,
    }),
});

interface Answer {
  to: 'dives' | 'crews';
  id: string;
  accepts: boolean;
}

export const useAnswer = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ to, id, accepts }: Answer) => {
      const request = { param: { id }, json: { accepts } };
      await callApi(
        (client) => client.api.invitations[to][':id'].$put(request),
        WRITE,
      );
    },
    // Refused too: the invitation may no longer hold.
    onSettled: (_data, _error, { to }) => {
      void queryClient.invalidateQueries({ queryKey: [to] });
      return queryClient.invalidateQueries({
        queryKey: invitationsQuery.queryKey,
      });
    },
  });
};

export const trustedQuery = queryOptions({
  queryKey: ['trusted'],
  queryFn: async ({ signal }) =>
    (
      await callApi((client) => client.api.trusted.$get(), {
        ...options('La liste de confiance ne répond pas. Réessayez.'),
        signal,
      })
    ).trusted,
});

export const useTrust = () => {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'trusted' },
    mutationFn: async ({
      dreadcastId,
      isTrusted,
    }: {
      dreadcastId: string;
      isTrusted: boolean;
    }) => {
      const param = { dreadcastId };
      const { trusted } = await callApi(
        (client) =>
          isTrusted
            ? client.api.trusted[':dreadcastId'].$put({ param })
            : client.api.trusted[':dreadcastId'].$delete({ param }),
        WRITE,
      );
      return trusted;
    },
    onSuccess: (trusted) =>
      queryClient.setQueryData(trustedQuery.queryKey, trusted),
  });
};
