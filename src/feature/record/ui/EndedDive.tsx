import { useQuery } from '@tanstack/react-query';

import { recordQuery } from '../services/record.api';
import { RecordMenu } from './RecordMenu';
import { RecordSheet } from './RecordSheet';
import { ReportEditor, ReportPanel } from './Report';
import { SharePanel } from './SharePanel';

import { formatDiveDate, type DiveDetail } from '@/feature/dive';
import { PageBody, PageHeader, Panel, QueryState } from '@/ui';

interface EndedDiveProps {
  dive: DiveDetail;
  endedAt: string;
}

/** A closed dive, for its team. */
export const EndedDive = ({ dive, endedAt }: EndedDiveProps) => {
  const query = useQuery(recordQuery(dive.id, endedAt));
  return (
    <>
      <PageHeader
        title={dive.name}
        subtitle={`Terminée, ${formatDiveDate(dive.startedAt)}`}
        actions={dive.access.manage ? <RecordMenu dive={dive} /> : null}
      />
      <PageBody>
        <QueryState query={query} loading="Lecture du journal…">
          {(record) => (
            <RecordSheet
              // The dive is read again every few seconds, its record is not.
              record={{ ...record, objective: dive.objective }}
              report={
                dive.access.manage ? (
                  <ReportEditor dive={dive} />
                ) : (
                  <ReportPanel report={dive.report} />
                )
              }
              tools={<Tools dive={dive} />}
            />
          )}
        </QueryState>
      </PageBody>
    </>
  );
};

const Tools = ({ dive }: { dive: DiveDetail }) => {
  if (dive.access.manage) {
    return <SharePanel dive={dive} />;
  }
  return dive.isShared ? (
    <Panel title="Partage">
      Cette plongée se lit aussi par un lien, sans compte. Le briefing reste à
      l’équipe.
    </Panel>
  ) : null;
};
