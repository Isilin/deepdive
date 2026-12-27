import { useQuery } from '@tanstack/react-query';

import { capacityOf } from '../model/dive.team';
import {
  usableProgramsQuery,
  useChangeDive,
  type DiveDetail,
  type DiveMember,
} from '../services/dive.api';
import { Loadout } from './Loadout';
import styles from './LoadoutEditor.module.css';
import { ProgramPicker } from './ProgramPicker';

import { Columns, Gauge, Panel } from '@/ui';

interface LoadoutEditorProps {
  dive: DiveDetail;
  member: DiveMember;
  isOwn: boolean;
}

/** The catalogue of a diver beside what they already take along. */
export const LoadoutEditor = ({ dive, member, isOwn }: LoadoutEditorProps) => {
  const change = useChangeDive(dive.id);
  const { used, storage } = capacityOf(member);
  const { dreadcastId, programs } = member;
  const usable = useQuery(usableProgramsQuery(dive.id, dreadcastId));

  return (
    <Columns
      asideFirst
      aside={
        <div className={styles.implant}>
          <Panel title="Chargement">
            <Loadout diveId={dive.id} member={member} canLoad />
          </Panel>
        </div>
      }
    >
      <ProgramPicker
        usable={usable}
        isOwn={isOwn}
        loaded={new Map(programs.map(({ id, location }) => [id, location]))}
        isBusy={(programId) =>
          change.isPending &&
          'programId' in change.variables &&
          change.variables.programId === programId
        }
        onLoad={({ id }, location) =>
          change.mutate({
            action: 'load',
            dreadcastId,
            programId: id,
            location,
          })
        }
      >
        <div className={styles.gauge}>
          <Gauge label="Stockage" used={used} max={storage} />
        </div>
        {change.error ? (
          <p className={styles.error} role="alert">
            {change.error.message}
          </p>
        ) : null}
      </ProgramPicker>
    </Columns>
  );
};
