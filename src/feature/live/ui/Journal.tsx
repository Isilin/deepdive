import { useState } from 'react';

import { isOwnEvent, journalLine } from '../model/live.format';
import styles from './Journal.module.css';

import { formatHour } from '@/feature/dive';
import { TextButton } from '@/ui';
import type { LiveEvent } from '@server/feature/live/live.schema';

/** Lines shown at first on a phone, where the journal ends the page. */
const SHORT = 8;

/** What happened, latest first. */
export const Journal = ({ events }: { events: ReadonlyArray<LiveEvent> }) => {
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
        aria-label="Journal"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrolls with the keyboard
        tabIndex={0}
      >
        <ol>
          {events.map((event) => {
            const { text, tone } = journalLine({
              ...event,
              isOwn: isOwnEvent(event),
            });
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
