import styles from './RoleSelects.module.css';

import { SelectInput } from '@/ui';
import { isLeader, isOperator, placeOf } from '@server/feature/dive/dive.rules';
import {
  DIVE_ROLE_LABELS,
  DIVE_ROLES,
  type DiveRole,
} from '@server/feature/diver/diver.rules';

const PLACES = DIVE_ROLES.filter((role) => role !== 'chef');

interface RoleSelectsProps {
  /** Whose places: the controls stand without a visible label. */
  name: string;
  roles: ReadonlyArray<DiveRole>;
  onChange: (roles: DiveRole[]) => void;
  disabled?: boolean;
}

/** The place of a player in a team, and the lead on top of it. */
export const RoleSelects = ({
  name,
  roles,
  onChange,
  disabled,
}: RoleSelectsProps) => {
  const place = placeOf(roles);
  const change = (lead: boolean, next: DiveRole | null) =>
    onChange([
      // The operator is not a diver: they do nothing else.
      ...(lead && next !== 'operateur' ? (['chef'] as const) : []),
      ...(next ? [next] : []),
    ]);

  return (
    <span className={styles.roles}>
      <SelectInput
        aria-label={`Poste de ${name}`}
        value={place ?? ''}
        disabled={disabled}
        onChange={({ target }) =>
          change(
            isLeader(roles),
            PLACES.find((role) => role === target.value) ?? null,
          )
        }
      >
        <option value="">Sans poste</option>
        {PLACES.map((role) => (
          <option key={role} value={role}>
            {DIVE_ROLE_LABELS[role]}
          </option>
        ))}
      </SelectInput>
      <label className={styles.lead}>
        <input
          type="checkbox"
          aria-label={`Chef de plongée : ${name}`}
          checked={isLeader(roles)}
          disabled={disabled || isOperator(roles)}
          onChange={({ target }) => change(target.checked, place)}
        />
        Chef
      </label>
    </span>
  );
};
