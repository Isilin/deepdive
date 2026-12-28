import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { callApi, type ApiCallOptions } from '@/utils/api-client';
import { createRepositoryErrorClass } from '@/utils/repository-error';
import {
  phaseOf,
  type DiveOutcome,
  type ProgramLocation,
} from '@server/feature/dive/dive.rules';
import type {
  CreateDivePayload,
  DiveDetail,
  DiveMember,
  DiveProgram,
  DiveSummary,
  ReportPayload,
  UpdateDivePayload,
} from '@server/feature/dive/dive.schema';
import type { DiveRole } from '@server/feature/diver/diver.rules';

export type { DiveDetail, DiveMember, DiveProgram, DiveSummary };

const DiveError = createRepositoryErrorClass('DiveError');

const options = (message: string) => ({
  ErrorClass: DiveError,
  failed: { code: 'DIVES_FAILED', message },
  invalid: { code: 'DIVES_INVALID', message },
});

const READ_FAILED =
  'Les plongées ne répondent pas. Vérifiez votre connexion, puis réessayez.';
/** The API says why it refuses: its message is shown. */
const WRITE: ApiCallOptions = {
  ...options(
    'L’enregistrement a échoué. Vérifiez votre connexion, puis réessayez.',
  ),
  apiMessage: true,
};

const STALE_TIME = 5_000;
/** The team prepares a dive together: each sees what the others do. */
const TEAM_REFRESH = 5_000;
export const DIVES_KEY = ['dives'] as const;
/** The live screen of a dive (feature/live). */
export const liveKey = (id: string) => [...DIVES_KEY, 'live', id] as const;

export const divesQuery = queryOptions({
  queryKey: [...DIVES_KEY, 'list'],
  staleTime: STALE_TIME,
  queryFn: async ({ signal }) =>
    (
      await callApi((client) => client.api.dives.$get(), {
        ...options(READ_FAILED),
        signal,
      })
    ).dives,
});

/** null: no such dive, or the player is not in it. */
export const diveQuery = (id: string) =>
  queryOptions({
    queryKey: [...DIVES_KEY, 'one', id],
    staleTime: STALE_TIME,
    queryFn: async ({ signal }): Promise<DiveDetail | null> => {
      try {
        const { dive } = await callApi(
          (client) => client.api.dives[':id'].$get({ param: { id } }),
          { ...options(READ_FAILED), signal },
        );
        return dive;
      } catch (error) {
        // 400: the address holds no id at all.
        if (
          error instanceof DiveError &&
          (error.status === 404 || error.status === 400)
        ) {
          return null;
        }
        throw error;
      }
    },
    // While it is under way, the live screen follows it (feature/live).
    refetchInterval: ({ state }) =>
      state.data && phaseOf(state.data) === 'live' ? false : TEAM_REFRESH,
  });

/** Ids of the programs a member can take, among those the player sees. */
export const usableProgramsQuery = (id: string, dreadcastId: string) =>
  queryOptions({
    queryKey: [...DIVES_KEY, 'usable', id, dreadcastId],
    staleTime: STALE_TIME,
    queryFn: async ({ signal }) =>
      (
        await callApi(
          (client) =>
            client.api.dives[':id'].members[':dreadcastId'].programs.$get({
              param: { id, dreadcastId },
            }),
          { ...options(READ_FAILED), signal, apiMessage: true },
        )
      ).programIds,
  });

/** One precise order: two people can act without undoing each other. */
export type DiveChange =
  /** Invites them, or adds them if they agreed beforehand. */
  | { action: 'add'; dreadcastId: string }
  | {
      action: 'roles';
      dreadcastId: string;
      roles: DiveRole[];
      /** Who takes the lead these places give up. */
      successor?: string;
    }
  /** Invites them to watch, or lets them if they agreed beforehand. */
  | { action: 'observer'; dreadcastId: string }
  | { action: 'uninvite'; dreadcastId: string }
  | { action: 'late'; lateJoin: boolean }
  | { action: 'crew'; crewId: string }
  | {
      action: 'load';
      dreadcastId: string;
      programId: string;
      location: ProgramLocation;
    }
  | { action: 'unload'; dreadcastId: string; programId: string }
  /** Takes along what a profile of theirs does, and nothing else. */
  | { action: 'profile'; dreadcastId: string; profileId: string };

const send = async (id: string, change: DiveChange): Promise<DiveDetail> => {
  const { dive } = await callApi((client) => {
    const api = client.api.dives[':id'];
    switch (change.action) {
      case 'add':
        return api.members.$post({
          param: { id },
          json: { dreadcastId: change.dreadcastId },
        });
      case 'observer':
        return api.observers.$post({
          param: { id },
          json: { dreadcastId: change.dreadcastId },
        });
      case 'roles':
        return api.members[':dreadcastId'].roles.$put({
          param: { id, dreadcastId: change.dreadcastId },
          json: { roles: change.roles, successor: change.successor },
        });
      case 'uninvite':
        return api.invitations[':dreadcastId'].$delete({
          param: { id, dreadcastId: change.dreadcastId },
        });
      case 'late':
        return api['late-join'].$put({
          param: { id },
          json: { lateJoin: change.lateJoin },
        });
      case 'crew':
        return api.crew.$post({
          param: { id },
          json: { crewId: change.crewId },
        });
      case 'profile':
        return api.members[':dreadcastId'].profile.$put({
          param: { id, dreadcastId: change.dreadcastId },
          json: { profileId: change.profileId },
        });
      case 'load':
        return api.members[':dreadcastId'].programs[':programId'].$put({
          param: {
            id,
            dreadcastId: change.dreadcastId,
            programId: change.programId,
          },
          json: { location: change.location },
        });
      case 'unload':
        return api.members[':dreadcastId'].programs[':programId'].$delete({
          param: {
            id,
            dreadcastId: change.dreadcastId,
            programId: change.programId,
          },
        });
    }
  }, WRITE);
  return dive;
};

/** The answer is the dive as it now stands. */
const useKeepDive = () => {
  const queryClient = useQueryClient();
  return (dive: DiveDetail) => {
    queryClient.setQueryData(diveQuery(dive.id).queryKey, dive);
    void queryClient.invalidateQueries({ queryKey: liveKey(dive.id) });
    void queryClient.invalidateQueries({ queryKey: divesQuery.queryKey });
  };
};

export const useChangeDive = (id: string) => {
  const queryClient = useQueryClient();
  const keep = useKeepDive();
  return useMutation({
    // One at a time: the last answer is then the latest state.
    scope: { id: `dive-${id}` },
    mutationFn: async (change: DiveChange) => {
      // A read under way would bring back the state before the change.
      await queryClient.cancelQueries({ queryKey: diveQuery(id).queryKey });
      return send(id, change);
    },
    onSuccess: keep,
  });
};

/** What happens to a dive besides its preparation: see DiveRepo. */
export type DiveStep =
  | { step: 'reopen' | 'share' | 'unshare' }
  /** Closes it; null: nobody says yet how it turned out. */
  | { step: 'end'; outcome: DiveOutcome | null }
  | { step: 'outcome'; outcome: DiveOutcome | null }
  | { step: 'report'; payload: ReportPayload };

const take = async (id: string, order: DiveStep): Promise<DiveDetail> => {
  const { dive } = await callApi((client) => {
    const api = client.api.dives[':id'];
    const param = { id };
    switch (order.step) {
      case 'end':
        return api.end.$post({
          param,
          query: { outcome: order.outcome ?? undefined },
        });
      case 'outcome':
        return api.outcome.$put({ param, json: { outcome: order.outcome } });
      case 'reopen':
        return api.end.$delete({ param });
      case 'report':
        return api.report.$put({ param, json: order.payload });
      case 'share':
        return api.share.$post({ param });
      case 'unshare':
        return api.share.$delete({ param });
    }
  }, WRITE);
  return dive;
};

export const useDiveStep = (id: string) => {
  const queryClient = useQueryClient();
  const keep = useKeepDive();
  return useMutation({
    scope: { id: `dive-${id}` },
    mutationFn: async (order: DiveStep) => {
      // As useChangeDive.
      await queryClient.cancelQueries({ queryKey: diveQuery(id).queryKey });
      return take(id, order);
    },
    onSuccess: keep,
  });
};

export type DiveSubmission =
  | { payload: CreateDivePayload }
  | { id: string; payload: UpdateDivePayload };

export const useSaveDive = () => {
  const keep = useKeepDive();
  return useMutation({
    mutationFn: async (submission: DiveSubmission): Promise<DiveDetail> => {
      if ('id' in submission) {
        const { id, payload } = submission;
        const { dive } = await callApi(
          (client) =>
            client.api.dives[':id'].$put({ param: { id }, json: payload }),
          WRITE,
        );
        return dive;
      }
      const { dive } = await callApi(
        (client) => client.api.dives.$post({ json: submission.payload }),
        WRITE,
      );
      return dive;
    },
    onSuccess: keep,
  });
};

/** Removes a member; the player themself leaves the dive. */
export const useRemoveMember = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `dive-${id}` },
    mutationFn: ({
      dreadcastId,
      successor,
    }: {
      dreadcastId: string;
      successor?: string;
    }) =>
      callApi(
        (client) =>
          client.api.dives[':id'].members[':dreadcastId'].$delete({
            param: { id, dreadcastId },
            query: { successor },
          }),
        WRITE,
      ),
    // Not awaited: the page would close before its own follow-up runs.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DIVES_KEY });
    },
  });
};

/** Removes an observer; the player themself stops watching. */
export const useRemoveObserver = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `dive-${id}` },
    mutationFn: (dreadcastId: string) =>
      callApi(
        (client) =>
          client.api.dives[':id'].observers[':dreadcastId'].$delete({
            param: { id, dreadcastId },
          }),
        WRITE,
      ),
    // As useRemoveMember.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DIVES_KEY });
    },
  });
};

export const useDeleteDive = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      callApi(
        (client) => client.api.dives[':id'].$delete({ param: { id } }),
        WRITE,
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: divesQuery.queryKey }),
  });
};
