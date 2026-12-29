import type { ReactNode } from 'react';

import { formatDuration } from '../model/record.format';
import type { DiveRecord } from '../services/record.api';
import { RecordJournal } from './RecordJournal';
import styles from './RecordSheet.module.css';

import { formatHour, isOperator, OutcomeTag } from '@/feature/dive';
import { formatRoles, PvBadge } from '@/feature/live';
import { Facts, Panel } from '@/ui';

interface RecordSheetProps {
  record: DiveRecord;
  /** The panel of the report: read, or written. */
  report: ReactNode;
  /** Where those who run the dive say how it turned out. */
  outcome?: ReactNode;
  /** What those who run the dive can still do. */
  tools?: ReactNode;
}

/** A closed dive, for its team as for whoever holds the link. */
export const RecordSheet = ({
  record,
  report,
  outcome,
  tools,
}: RecordSheetProps) => (
  <div className={styles.sheet}>
    <div className={styles.aside}>
      <div className={styles.summary}>
        <Panel title="Bilan" action={<OutcomeTag outcome={record.outcome} />}>
          {record.objective ? (
            <p className={styles.objective}>{record.objective}</p>
          ) : null}
          {outcome}
          <Facts
            items={[
              {
                label: 'Durée',
                value: formatDuration(
                  Date.parse(record.endedAt) - Date.parse(record.startedAt),
                ),
              },
              { label: 'Lancée à', value: formatHour(record.startedAt) },
              { label: 'Clôturée à', value: formatHour(record.endedAt) },
            ]}
          />
          <h3 className={styles.heading}>Équipe à la clôture</h3>
          <ul className={styles.team}>
            {record.members.map((member) => (
              <li key={member.key}>
                <span className={styles.identity}>
                  <b>{member.name}</b>
                  <span>{formatRoles(member)}</span>
                </span>
                {isOperator(member.roles) ? null : <PvBadge pv={member.pv} />}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      {tools ? <div className={styles.tools}>{tools}</div> : null}
    </div>
    <div className={styles.main}>
      <div className={styles.report}>{report}</div>
      <div className={styles.journal}>
        <RecordJournal record={record} />
      </div>
    </div>
  </div>
);
