import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { DiverSheet } from '@/feature/diver';
import { GlossarySheet } from '@/feature/glossary';
import { ProgramList, programsQuery, ProgramSheet } from '@/feature/program';
import { Panel, QueryState, SidePanel } from '@/ui';
import { NO_SHEET } from '@/utils/sheets';

/** What the diver wrote; on one's own sheet, also what one was given. */
const DiverPrograms = ({ dreadcastId }: { dreadcastId: string }) => {
  const query = useQuery(programsQuery);
  const isOwn = useAuthUser()?.dreadcastId === dreadcastId;
  return (
    <Panel title="Programmes">
      <QueryState query={query} loading="Lecture des programmes…">
        {(programs) => {
          const shown = programs.filter((program) =>
            isOwn
              ? program.relation !== null
              : program.authors.some(
                  (author) => author.dreadcastId === dreadcastId,
                ),
          );
          return shown.length > 0 ? (
            <ProgramList programs={shown} />
          ) : (
            <p>
              {isOwn
                ? 'Vous n’avez encore ni écrit ni reçu de programme.'
                : 'Aucun programme de ce plongeur que vous puissiez lire.'}
            </p>
          );
        }}
      </QueryState>
    </Panel>
  );
};

/** The sheet the address asks for, beside whatever page is open. */
export const Sheets = () => {
  const { programme, plongeur, lexique } = useSearch({ from: '__root__' });
  const navigate = useNavigate();
  const dreadcastId = plongeur === undefined ? undefined : String(plongeur);
  return (
    <SidePanel
      open={
        programme !== undefined || dreadcastId !== undefined || Boolean(lexique)
      }
      onClose={() =>
        void navigate({
          to: '.',
          search: (current) => ({ ...current, ...NO_SHEET }),
          replace: true,
          resetScroll: false,
        })
      }
    >
      {programme !== undefined ? (
        <ProgramSheet key={programme} id={programme} />
      ) : dreadcastId !== undefined ? (
        <DiverSheet
          key={dreadcastId}
          dreadcastId={dreadcastId}
          programs={<DiverPrograms dreadcastId={dreadcastId} />}
        />
      ) : lexique ? (
        <GlossarySheet />
      ) : null}
    </SidePanel>
  );
};
