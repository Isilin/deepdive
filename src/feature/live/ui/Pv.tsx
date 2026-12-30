import type { LiveAction } from '../model/live.actions';
import { shownName } from '../model/live.format';
import styles from './Pv.module.css';

import { MinusIcon, PlusIcon, Unseen } from '@/ui';
import { useChanged } from '@/utils/changed';
import { PV_MAX } from '@server/feature/dive/dive.rules';
import type { LiveMember } from '@server/feature/live/live.schema';

/** Wounds: a figure, and the colour of how bad it is. */
export const PvBadge = ({
  pv,
  compact = false,
}: {
  pv: number;
  /** Where the width is short: "2 / 3". */
  compact?: boolean;
}) => {
  const change = useChanged(pv);
  return (
    <span
      // Another badge for another figure: its flash starts again.
      key={pv}
      className={styles.badge}
      data-pv={pv}
      data-size={compact ? 'compact' : undefined}
      data-change={change}
    >
      {pv} / {PV_MAX}
      {compact ? <Unseen> PV</Unseen> : ' PV'}
    </span>
  );
};

interface PvControlProps {
  member: LiveMember;
  disabled: boolean;
  compact?: boolean;
  /** B and S do the same: see live.keys. */
  hasKeys?: boolean;
  onAct: (order: LiveAction) => void;
}

export const PvControl = ({
  member,
  disabled,
  compact,
  hasKeys = false,
  onAct,
}: PvControlProps) => {
  const { dreadcastId, pv } = member;
  const name = shownName(member);
  const set = (next: number) => onAct({ action: 'pv', dreadcastId, pv: next });
  return (
    <span className={styles.control}>
      <button
        type="button"
        aria-label={`Retirer 1 PV à ${name}`}
        aria-keyshortcuts={hasKeys ? 'B' : undefined}
        title={hasKeys ? 'Touche B' : undefined}
        disabled={disabled || pv === 0}
        onClick={() => set(pv - 1)}
      >
        <MinusIcon width={18} height={18} />
      </button>
      <PvBadge pv={pv} compact={compact} />
      <button
        type="button"
        aria-label={`Rendre 1 PV à ${name}`}
        aria-keyshortcuts={hasKeys ? 'S' : undefined}
        title={hasKeys ? 'Touche S' : undefined}
        disabled={disabled || pv === PV_MAX}
        onClick={() => set(pv + 1)}
      >
        <PlusIcon width={18} height={18} />
      </button>
    </span>
  );
};
