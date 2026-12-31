import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';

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

import { Columns, ErrorText, Gauge, Panel } from '@/ui';
import { useIsPast } from '@/utils/scroll';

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
  // The panel says the room left: said again only once it has scrolled away.
  const end = useRef<HTMLSpanElement>(null);
  const isPast = useIsPast(end);
  const [aimed, setAimed] = useState(0);

  return (
    <Columns
      asideFirst
      asideFollows
      aside={
        <Panel title="Chargement">
          <Loadout diveId={dive.id} member={member} canLoad aimed={aimed} />
          <span ref={end} />
        </Panel>
      }
    >
      <ProgramPicker
        usable={usable}
        isOwn={isOwn}
        room={storage === null ? null : storage - used}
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
        onRemove={(programId) =>
          change.mutate({ action: 'unload', dreadcastId, programId })
        }
        onAim={setAimed}
        status={
          <div className={styles.gauge} data-shown={isPast}>
            <Gauge label="Stockage" used={used} max={storage} aimed={aimed} />
          </div>
        }
      >
        <ErrorText>{change.error?.message}</ErrorText>
      </ProgramPicker>
    </Columns>
  );
};
