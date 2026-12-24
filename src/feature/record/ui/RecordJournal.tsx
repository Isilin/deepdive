import { useState } from 'react';

import { eventsOf } from '../model/record.format';
import type { DiveRecord } from '../services/record.api';
import styles from './RecordJournal.module.css';

import { formatHour } from '@/feature/dive';
import { formatElapsed, journalLine } from '@/feature/live';
import { Panel, SelectInput } from '@/ui';

/** The whole journal in the order it happened, on the clock of the dive. */
export const RecordJournal = ({ record }: { record: DiveRecord }) => {
  const [memberKey, setMemberKey] = useState<number | null>(null);
  const start = Date.parse(record.startedAt);
  const events = eventsOf(record.events, memberKey);
  return (
    <Panel
      title="Journal"
      action={
        <SelectInput
          className={styles.filter}
          aria-label="Lignes du journal"
          value={memberKey ?? ''}
          onChange={({ target }) =>
            setMemberKey(target.value === '' ? null : Number(target.value))
          }
        >
          <option value="">Toute l’équipe</option>
          {record.members.map(({ key, name }) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </SelectInput>
      }
    >
      {events.length > 0 ? (
        <ol className={styles.lines} aria-label="Journal">
          {events.map((event, index) => {
            const { text, tone } = journalLine(event);
            return (
              // oxlint-disable-next-line react/no-array-index-key -- the journal is closed
              <li key={index}>
                <time dateTime={event.at} title={formatHour(event.at)}>
                  {formatElapsed(Date.parse(event.at) - start)}
                </time>
                <span data-tone={tone}>{text}</span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className={styles.empty}>Rien au journal pour ce plongeur.</p>
      )}
    </Panel>
  );
};
