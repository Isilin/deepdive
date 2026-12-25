import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import type { ProgramSubmission } from '../model/program.draft';

import { callApi, type ApiCallOptions } from '@/utils/api-client';
import { createRepositoryErrorClass } from '@/utils/repository-error';
import type { ProgramVisibility } from '@server/feature/program/program.rules';
import type {
  AuthorEntry,
  ProgramDetail,
  ProgramSummary,
} from '@server/feature/program/program.schema';

export type { ProgramDetail, ProgramSummary };

const ProgramError = createRepositoryErrorClass('ProgramError');

const options = (message: string) => ({
  ErrorClass: ProgramError,
  failed: { code: 'PROGRAMS_FAILED', message },
  invalid: { code: 'PROGRAMS_INVALID', message },
});

const READ_FAILED =
  'Le catalogue ne répond pas. Vérifiez votre connexion, puis réessayez.';
/** The API says why it refuses: its message is shown. */
const WRITE: ApiCallOptions = {
  ...options(
    'L’enregistrement a échoué. Vérifiez votre connexion, puis réessayez.',
  ),
  apiMessage: true,
};

/** Other players change these at any time: short-lived. */
const STALE_TIME = 30_000;
const PROGRAMS_KEY = ['programs'] as const;

export const programsQuery = queryOptions({
  queryKey: [...PROGRAMS_KEY, 'list'],
  staleTime: STALE_TIME,
  queryFn: async ({ signal }) =>
    (
      await callApi((client) => client.api.programs.$get(), {
        ...options(READ_FAILED),
        signal,
      })
    ).programs,
});

/** null: no such program, or not for this player. */
export const programQuery = (id: string) =>
  queryOptions({
    queryKey: [...PROGRAMS_KEY, 'one', id],
    staleTime: STALE_TIME,
    queryFn: async ({ signal }): Promise<ProgramDetail | null> => {
      try {
        const { program } = await callApi(
          (client) => client.api.programs[':id'].$get({ param: { id } }),
          { ...options(READ_FAILED), signal },
        );
        return program;
      } catch (error) {
        // 400: the address holds no id at all.
        if (
          error instanceof ProgramError &&
          (error.status === 404 || error.status === 400)
        ) {
          return null;
        }
        throw error;
      }
    },
  });

export const unlinkedAuthorsQuery = queryOptions({
  queryKey: [...PROGRAMS_KEY, 'unlinked-authors'],
  staleTime: STALE_TIME,
  queryFn: async ({ signal }) =>
    (
      await callApi((client) => client.api.admin['unlinked-authors'].$get(), {
        ...options('La liste des auteurs ne répond pas. Réessayez.'),
        signal,
      })
    ).authors,
});

const useRefreshPrograms = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: PROGRAMS_KEY });
};

/** Creates, corrects or publishes: answers with the program. */
export const useSubmitProgram = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      submission: ProgramSubmission,
    ): Promise<ProgramDetail> => {
      switch (submission.mode) {
        case 'create': {
          const { program } = await callApi(
            (client) => client.api.programs.$post({ json: submission.payload }),
            WRITE,
          );
          return program;
        }
        case 'edit': {
          const { program } = await callApi(
            (client) =>
              client.api.programs[':id'].$put({
                param: { id: submission.id },
                json: submission.payload,
              }),
            WRITE,
          );
          return program;
        }
        case 'publish': {
          const { program } = await callApi(
            (client) =>
              client.api.programs[':id'].versions.$post({
                param: { id: submission.id },
                json: submission.payload,
              }),
            WRITE,
          );
          return program;
        }
      }
    },
    onSuccess: async (program) => {
      await queryClient.invalidateQueries({ queryKey: PROGRAMS_KEY });
      queryClient.setQueryData(programQuery(program.id).queryKey, program);
    },
  });
};

export const useSetVisibility = (id: string) => {
  const refresh = useRefreshPrograms();
  return useMutation({
    mutationFn: (visibility: ProgramVisibility) =>
      callApi(
        (client) =>
          client.api.programs[':id'].visibility.$put({
            param: { id },
            json: { visibility },
          }),
        WRITE,
      ),
    onSuccess: refresh,
  });
};

export const useSetAuthors = (id: string) => {
  const refresh = useRefreshPrograms();
  return useMutation({
    mutationFn: (authors: AuthorEntry[]) =>
      callApi(
        (client) =>
          client.api.programs[':id'].authors.$put({
            param: { id },
            json: { authors },
          }),
        WRITE,
      ),
    onSuccess: refresh,
  });
};

/** Gives a personal program to a diver, or takes it back. */
export const useSetGrant = (id: string) => {
  const refresh = useRefreshPrograms();
  return useMutation({
    mutationFn: ({
      dreadcastId,
      given,
    }: {
      dreadcastId: string;
      given: boolean;
    }) =>
      callApi((client) => {
        const grant = client.api.programs[':id'].grants[':dreadcastId'];
        const param = { id, dreadcastId };
        return given ? grant.$put({ param }) : grant.$delete({ param });
      }, WRITE),
    onSuccess: refresh,
  });
};

export const useDeleteProgram = (id: string) =>
  useMutation({
    mutationFn: () =>
      callApi(
        (client) => client.api.programs[':id'].$delete({ param: { id } }),
        WRITE,
      ),
  });

export const useRefreshProgramList = () => {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: programsQuery.queryKey });
};

export const useLinkAuthor = () => {
  const refresh = useRefreshPrograms();
  return useMutation({
    mutationFn: (link: { name: string; dreadcastId: string }) =>
      callApi(
        (client) => client.api.admin['author-links'].$post({ json: link }),
        WRITE,
      ),
    onSuccess: refresh,
  });
};
