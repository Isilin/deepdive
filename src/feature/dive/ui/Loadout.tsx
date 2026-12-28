import { capacityOf } from '../model/dive.team';
import { useChangeDive, type DiveMember } from '../services/dive.api';
import styles from './Loadout.module.css';
import { LoadoutLists } from './LoadoutLists';

interface LoadoutProps {
  diveId: string;
  member: DiveMember;
  canLoad: boolean;
}

/** What a diver takes along. */
export const Loadout = ({ diveId, member, canLoad }: LoadoutProps) => {
  const change = useChangeDive(diveId);
  const { storage, cpu } = capacityOf(member);
  const { dreadcastId, programs } = member;

  return (
    <div>
      <LoadoutLists
        programs={programs}
        storage={storage}
        cpu={cpu}
        actions={
          canLoad
            ? {
                isBusy: ({ id }) =>
                  change.isPending &&
                  'programId' in change.variables &&
                  change.variables.programId === id,
                onMove: ({ id }, location) =>
                  change.mutate({
                    action: 'load',
                    dreadcastId,
                    programId: id,
                    location,
                  }),
                onRemove: ({ id }) =>
                  change.mutate({
                    action: 'unload',
                    dreadcastId,
                    programId: id,
                  }),
                onRestore: ({ id, location }) =>
                  change.mutate({
                    action: 'load',
                    dreadcastId,
                    programId: id,
                    location,
                  }),
              }
            : undefined
        }
      />
      {change.error ? (
        <p className={styles.error} role="alert">
          {change.error.message}
        </p>
      ) : null}
    </div>
  );
};
