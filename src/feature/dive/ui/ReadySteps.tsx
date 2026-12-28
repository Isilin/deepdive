import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { formatPlaces, hasNothingLoaded } from '../model/dive.team';
import type { DiveDetail, DiveMember } from '../services/dive.api';
import styles from './ReadySteps.module.css';

import { buttonClass, CheckIcon, Panel, SheetLink } from '@/ui';
import Routes from '@/utils/routes';

/**
 * What a diver still has to do before the dive, in order. The first one left
 * is the button; nothing stops them from diving without.
 */
export const ReadySteps = ({
  dive,
  own,
}: {
  dive: DiveDetail;
  own: DiveMember;
}) => {
  const { diver, dreadcastId, roles } = own;
  return (
    <Panel title="Pour être prêt">
      <ol className={styles.steps}>
        <Step
          title="Votre fiche"
          isDone={diver !== null}
          action={
            <Link
              to={Routes.ownDiver}
              search={{ plongee: dive.id }}
              className={buttonClass('primary')}
            >
              Créer ma fiche
            </Link>
          }
        >
          Vos UBA disent combien de programmes vous pouvez embarquer.
        </Step>
        <Step
          title="Vos programmes"
          isDone={!hasNothingLoaded(own)}
          action={
            diver ? (
              <Link
                to={Routes.loadout}
                params={{ id: dive.id, dreadcastId }}
                className={buttonClass('primary')}
              >
                Choisir mes programmes
              </Link>
            ) : null
          }
        >
          Embarquez ceux dont vous aurez besoin, et gardez les autres stockés.
        </Step>
        <Step title="Votre poste" isDone={roles.length > 0}>
          {roles.length > 0
            ? formatPlaces(roles)
            : dive.access.manage
              ? 'À choisir sur votre carte.'
              : 'Celui qui organise la plongée vous le donne.'}
        </Step>
      </ol>
      <p className={styles.words}>
        Un mot vous échappe ? <SheetLink glossary>Ouvrir le lexique</SheetLink>
      </p>
    </Panel>
  );
};

const Step = ({
  title,
  isDone,
  action,
  children,
}: {
  title: string;
  isDone: boolean;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <li data-done={isDone || undefined}>
    <span className={styles.mark} aria-hidden="true">
      {isDone ? <CheckIcon width={14} height={14} /> : null}
    </span>
    <div className={styles.step}>
      <h3>
        {title}
        {isDone ? <span className={styles.done}> : fait</span> : null}
      </h3>
      <p>{children}</p>
      {isDone ? null : action}
    </div>
  </li>
);
