import styles from './RoleSelects.module.css';

import { SelectInput } from '@/ui';
import {
  DIVE_ROLE_LABELS,
  DIVE_ROLES,
  type DiveRole,
} from '@server/feature/diver/diver.rules';

interface RoleSelectsProps {
  /** Whose places: the selects stand without a visible label. */
  name: string;
  roles: ReadonlyArray<DiveRole>;
  onChange: (roles: DiveRole[]) => void;
  disabled?: boolean;
}

const toRole = (value: string) => DIVE_ROLES.find((role) => role === value);

/** The one or two places of a player in a team. */
export const RoleSelects = ({
  name,
  roles,
  onChange,
  disabled,
}: RoleSelectsProps) => {
  const [first, second] = roles;
  const change = (...next: Array<DiveRole | undefined>) =>
    onChange([...new Set(next.flatMap((role) => role ?? []))]);
  const options = (except?: DiveRole) =>
    DIVE_ROLES.filter((role) => role !== except).map((role) => (
      <option key={role} value={role}>
        {DIVE_ROLE_LABELS[role]}
      </option>
    ));

  return (
    <span className={styles.roles}>
      <SelectInput
        aria-label={`Poste de ${name}`}
        value={first ?? ''}
        disabled={disabled}
        onChange={(event) => change(toRole(event.target.value), second)}
      >
        <option value="">Sans poste</option>
        {options()}
      </SelectInput>
      {first ? (
        <SelectInput
          aria-label={`Second poste de ${name}`}
          value={second ?? ''}
          disabled={disabled}
          onChange={(event) => change(first, toRole(event.target.value))}
        >
          <option value="">Un seul poste</option>
          {options(first)}
        </SelectInput>
      ) : null}
    </span>
  );
};
