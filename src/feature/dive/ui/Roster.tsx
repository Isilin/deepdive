import {
  capacityOf,
  formatPlaces,
  memberGaps,
  placesToFill,
} from '../model/dive.team';
import type { DiveMember } from '../services/dive.api';
import styles from './Roster.module.css';

import { useAuthUser } from '@/feature/auth';
import { Panel, Tag } from '@/ui';
import { isOperator } from '@server/feature/dive/dive.rules';

/** Where the roster leads. */
export const memberCardId = (dreadcastId: string) => `membre-${dreadcastId}`;

const goToCard = (dreadcastId: string) => {
  const card = document.getElementById(memberCardId(dreadcastId));
  card?.scrollIntoView();
  card?.focus({ preventScroll: true });
};

/** "Are we ready?", answered before the cards: a line for each. */
export const Roster = ({ members }: { members: ReadonlyArray<DiveMember> }) => {
  const user = useAuthUser();
  const steps = placesToFill(members);
  const ready = members.filter((member) => memberGaps(member).length === 0);
  return (
    <Panel title={`Prêts : ${ready.length} sur ${members.length}`}>
      <ul className={styles.roster} aria-label="Qui est prêt">
        {members.map((member) => {
          const { dreadcastId, name, roles } = member;
          const gaps = memberGaps(member);
          const { used, storage } = capacityOf(member);
          return (
            <li key={dreadcastId}>
              <button type="button" onClick={() => goToCard(dreadcastId)}>
                <span className={styles.who}>
                  <b>{name}</b>
                  {dreadcastId === user?.dreadcastId ? ' (vous)' : null}
                </span>
                <span className={styles.state}>
                  {gaps.length === 0 ? (
                    <Tag tone="success">Prêt</Tag>
                  ) : (
                    <Tag tone="warning">À préparer</Tag>
                  )}
                </span>
                <span className={styles.what}>
                  {[
                    roles.length > 0 ? formatPlaces(roles) : null,
                    isOperator(roles) || storage === null
                      ? null
                      : `stockage ${used} / ${storage}`,
                    ...gaps,
                  ]
                    .filter((part) => part !== null)
                    .join(' · ')}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {steps.length > 0 ? (
        <div className={styles.steps}>
          <h3>Reste à faire</h3>
          <ul>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </Panel>
  );
};
