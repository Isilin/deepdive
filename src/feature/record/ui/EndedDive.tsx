import { useQuery } from '@tanstack/react-query';

import { recordQuery } from '../services/record.api';
import { RecordMenu } from './RecordMenu';
import { RecordSheet } from './RecordSheet';
import { ReportEditor, ReportPanel } from './Report';

import {
  formatDiveDate,
  ObservationPanel,
  OutcomeSelect,
  type DiveDetail,
} from '@/feature/dive';
import { PageBody, PageHeader, QueryState } from '@/ui';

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
        subtitle={`Terminée, ${formatDiveDate(endedAt)}`}
        actions={dive.access.manage ? <RecordMenu dive={dive} /> : null}
      />
      <PageBody>
        <QueryState query={query} loading="Lecture du journal…">
          {(record) => (
            <RecordSheet
              // The dive is read again every few seconds, its record is not.
              record={{
                ...record,
                objective: dive.objective,
                outcome: dive.outcome,
              }}
              outcome={
                dive.access.manage ? <OutcomeSelect dive={dive} /> : null
              }
              report={
                dive.access.manage ? (
                  <ReportEditor dive={dive} />
                ) : (
                  <ReportPanel report={dive.report} />
                )
              }
              tools={<ObservationPanel dive={dive} />}
            />
          )}
        </QueryState>
      </PageBody>
    </>
  );
};
