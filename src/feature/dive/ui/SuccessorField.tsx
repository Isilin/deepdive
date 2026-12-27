import type { DiveMember } from '../services/dive.api';

import { Field, SelectInput } from '@/ui';
import { isLeader, successorsOf } from '@server/feature/dive/dive.rules';

type Teammate = Pick<DiveMember, 'dreadcastId' | 'name' | 'roles'>;

/** Who can take the lead this member gives up: nobody if they do not lead. */
export const heirsOf = <T extends Teammate>(
  members: ReadonlyArray<T>,
  leaver: Teammate | undefined,
): T[] =>
  leaver && isLeader(leaver.roles)
    ? successorsOf(members, leaver.dreadcastId)
    : [];

interface SuccessorFieldProps {
  heirs: ReadonlyArray<Teammate>;
  /** Empty until someone is chosen. */
  value: string;
  onChange: (dreadcastId: string) => void;
}

/** A dive keeps a leader as long as someone can be one. */
export const SuccessorField = ({
  heirs,
  value,
  onChange,
}: SuccessorFieldProps) => (
  <Field label="Nouveau chef de plongée">
    {(control) => (
      <SelectInput
        {...control}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Choisir dans l’équipe</option>
        {heirs.map(({ dreadcastId, name }) => (
          <option key={dreadcastId} value={dreadcastId}>
            {name}
          </option>
        ))}
      </SelectInput>
    )}
  </Field>
);
