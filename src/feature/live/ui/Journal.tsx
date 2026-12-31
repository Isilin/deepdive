import { useState } from 'react';

import { journalLine } from '../model/live.format';
import styles from './Journal.module.css';

import { formatHour } from '@/feature/dive';
import { TextButton } from '@/ui';
import type { SharedLive } from '@server/feature/record/record.schema';

/** Lines shown at first on a phone, where the journal ends the page. */
const SHORT = 8;

export type JournalEvent = Omit<SharedLive['events'][number], 'memberKey'>;

/** What happened, latest first. */
export const Journal = ({
  events,
}: {
  events: ReadonlyArray<JournalEvent>;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <section
      className={styles.journal}
      aria-labelledby="journal"
      data-open={isOpen}
    >
      <h2 id="journal">Journal</h2>
      <div
        className={styles.lines}
        role="log"
        // The alerts are said on their own: see NewAlerts.
        aria-live="off"
        aria-label="Journal"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrolls with the keyboard
        tabIndex={0}
      >
        <ol>
          {events.map((event) => {
            const { text, tone } = journalLine(event);
            return (
              <li key={event.id}>
                <time dateTime={event.at}>{formatHour(event.at)}</time>
                <span data-tone={tone}>{text}</span>
              </li>
            );
          })}
        </ol>
      </div>
      {events.length > SHORT ? (
        <TextButton className={styles.more} onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Réduire le journal' : 'Voir tout le journal'}
        </TextButton>
      ) : null}
    </section>
  );
};
