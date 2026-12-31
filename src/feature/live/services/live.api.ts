import {
  queryOptions,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';

import { applyActions, type LiveAction } from '../model/live.actions';

import { diveQuery, divesQuery, liveKey } from '@/feature/dive';
import { callApi, type ApiCallOptions } from '@/utils/api-client';
import { useHiddenRefresh } from '@/utils/hidden-refresh';
import { createRepositoryErrorClass } from '@/utils/repository-error';
import type { LiveDive } from '@server/feature/live/live.schema';

const LiveError = createRepositoryErrorClass('LiveError');

const options = (message: string) => ({
  ErrorClass: LiveError,
  failed: { code: 'LIVE_FAILED', message },
  invalid: { code: 'LIVE_INVALID', message },
});

const READ = options(
  'La plongée ne répond pas. Vérifiez votre connexion, puis réessayez.',
);
const WRITE: ApiCallOptions = {
  ...options(
    'L’action n’a pas abouti. Vérifiez l’état affiché, puis recommencez.',
  ),
  apiMessage: true,
};

const POLL = 1_000;
/** Behind the game, only the title of the tab is read. */
const HIDDEN_POLL = 2_000;
/** A silent network never answers: past this, the connection is lost. */
const TIMEOUT = 6_000;

/** The dive, with what the clock of this computer lacks (milliseconds). */
export type FollowedDive = LiveDive & { clockOffset: number };

const follow = (live: LiveDive): FollowedDive => ({
  ...live,
  clockOffset: Date.parse(live.now) - Date.now(),
});

/** An answer that took longer than the next one brings nothing back. */
const latest = (
  known: FollowedDive | null | undefined,
  received: LiveDive | null,
): FollowedDive | null => {
  if (!received) {
    return null;
  }
  return known && known.revision > received.revision ? known : follow(received);
};

/** null: the dive is not under way, or no longer. */
const liveQuery = (queryClient: QueryClient, id: string) =>
  queryOptions({
    queryKey: liveKey(id),
    staleTime: 0,
    // See utils/lost.ts.
    meta: { saysLost: true },
    // Offline, it must fail and say so rather than wait in silence.
    networkMode: 'always',
    // One missed answer is a hiccup, two are a lost connection.
    retry: (count, error) =>
      count < 1 && !(error instanceof LiveError && error.status === 401),
    retryDelay: POLL,
    queryFn: async ({ signal }): Promise<FollowedDive | null> => {
      const known = queryClient.getQueryData<FollowedDive | null>(liveKey(id));
      try {
        const body = await callApi(
          (client) =>
            client.api.dives[':id'].live.$get({
              param: { id },
              query: known ? { since: String(known.revision) } : {},
            }),
          {
            ...READ,
            signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]),
          },
        );
        // Read again: an action may have answered in between.
        const current = queryClient.getQueryData<FollowedDive | null>(
          liveKey(id),
        );
        // Nothing new since `known`.
        return body && 'live' in body
          ? latest(current, body.live)
          : (current ?? null);
      } catch (error) {
        // Deleted: the dive itself will say so.
        if (error instanceof LiveError && error.status === 404) {
          return null;
        }
        throw error;
      }
    },
    refetchInterval: POLL,
  });

const actionKey = (id: string) => ['live-action', id] as const;

/**
 * The dive under way, second after second, with the orders of this screen
 * already carried out.
 */
export const useLive = (id: string) => {
  const query = useQuery(liveQuery(useQueryClient(), id));
  useHiddenRefresh(liveKey(id), HIDDEN_POLL);
  const pending = useMutationState({
    filters: { mutationKey: actionKey(id), status: 'pending' },
    select: ({ state }) => state.variables as LiveAction,
  });
  return {
    query,
    live: query.data && applyActions(query.data, pending),
    /** What is shown is the last state received. */
    isLost: query.isError && query.data !== undefined,
    receivedAt: query.dataUpdatedAt,
  };
};

const send = async (
  id: string,
  order: LiveAction,
): Promise<LiveDive | null> => {
  const { dreadcastId } = order;
  const { live } = await callApi(
    (client) => {
      const api = client.api.dives[':id'].live.members[':dreadcastId'];
      switch (order.action) {
        case 'pv':
          return api.pv.$put({
            param: { id, dreadcastId },
            json: { pv: order.pv },
          });
        case 'activation':
          return api.programs[':programId'].activation.$put({
            param: { id, dreadcastId, programId: order.programId },
            json: { cpu: order.cpu },
          });
        case 'swap':
          return api.swap.$post({
            param: { id, dreadcastId },
            json: { entering: order.entering, leaving: order.leaving },
          });
        case 'load':
          return api.programs[':programId'].$put({
            param: { id, dreadcastId, programId: order.program.id },
            json: { location: order.program.location },
          });
        case 'unload':
          return api.programs[':programId'].$delete({
            param: { id, dreadcastId, programId: order.programId },
          });
      }
    },
    { ...WRITE, signal: AbortSignal.timeout(TIMEOUT) },
  );
  return live;
};

/** Gives orders for one diver. A refused order is undone, and said. */
export const useLiveAction = (id: string) => {
  const queryClient = useQueryClient();
  // Kept here: the next order would hide the failure of the previous one.
  const [error, setError] = useState<string | null>(null);
  const { mutate } = useMutation({
    mutationKey: actionKey(id),
    // In the order they were given.
    scope: { id: `live-${id}` },
    networkMode: 'always',
    mutationFn: (order: LiveAction) => send(id, order),
    onSuccess: (live) => {
      queryClient.setQueryData<FollowedDive | null>(liveKey(id), (known) =>
        latest(known, live),
      );
    },
    onError: ({ message }) => {
      setError(message);
      void queryClient.invalidateQueries({ queryKey: liveKey(id) });
    },
  });
  return {
    error,
    act: (order: LiveAction) => {
      setError(null);
      mutate(order);
    },
  };
};

/** The preparation page becomes the live screen for everyone. */
export const useStartDive = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await queryClient.cancelQueries({ queryKey: liveKey(id) });
      const { live } = await callApi(
        (client) => client.api.dives[':id'].live.$post({ param: { id } }),
        {
          ...options(
            'Le lancement a échoué. Vérifiez votre connexion, puis réessayez.',
          ),
          apiMessage: true,
        },
      );
      return live;
    },
    onSuccess: (live) => {
      queryClient.setQueryData(liveKey(id), live && follow(live));
      queryClient.setQueryData(
        diveQuery(id).queryKey,
        (dive) => dive && { ...dive, startedAt: live?.startedAt ?? null },
      );
      void queryClient.invalidateQueries({ queryKey: divesQuery.queryKey });
    },
  });
};

/** The clock follows, for everyone. */
export const useSetStart = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (startedAt: string) => {
      const { live } = await callApi(
        (client) =>
          client.api.dives[':id'].live.start.$put({
            param: { id },
            json: { startedAt },
          }),
        WRITE,
      );
      return live;
    },
    onSuccess: (live) => {
      queryClient.setQueryData<FollowedDive | null>(liveKey(id), (known) =>
        latest(known, live),
      );
      void queryClient.invalidateQueries({ queryKey: diveQuery(id).queryKey });
      void queryClient.invalidateQueries({ queryKey: divesQuery.queryKey });
    },
  });
};

export const useResetDive = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await queryClient.cancelQueries({ queryKey: liveKey(id) });
      await callApi(
        (client) => client.api.dives[':id'].live.$delete({ param: { id } }),
        {
          ...options(
            'Le retour en préparation a échoué. Vérifiez votre connexion, puis réessayez.',
          ),
          apiMessage: true,
        },
      );
    },
    onSuccess: () => {
      queryClient.setQueryData(liveKey(id), null);
      queryClient.setQueryData(
        diveQuery(id).queryKey,
        (dive) => dive && { ...dive, startedAt: null },
      );
      // The loadouts may have been corrected during the dive.
      void queryClient.invalidateQueries({ queryKey: diveQuery(id).queryKey });
      void queryClient.invalidateQueries({ queryKey: divesQuery.queryKey });
    },
  });
};
