import { formatRoles, shownName } from '../model/live.format';
import { cpuOver } from '../model/live.view';
import { MemberAvatar } from './MemberAvatar';
import { PvBadge } from './Pv';
import styles from './TeamSummary.module.css';

import { Panel } from '@/ui';
import { cpuUsed } from '@server/feature/dive/dive.rules';
import type { LiveMember } from '@server/feature/live/live.schema';

/** The others, for a diver who looks at their own panel first. */
export const TeamSummary = ({
  members,
}: {
  members: ReadonlyArray<LiveMember>;
}) => (
  <Panel title="Équipe">
    <ul className={styles.members} aria-label="Équipe">
      {members.map((member) => {
        const active = member.programs.filter(
          ({ activeCpu }) => activeCpu !== null,
        );
        const used = cpuUsed(active);
        const over = cpuOver(member);
        return (
          <li key={member.dreadcastId} aria-label={shownName(member)}>
            <MemberAvatar member={member} />
            <span className={styles.identity}>
              <span>
                <b>{shownName(member)}</b>
                {member.persona ? (
                  <span className={styles.roles}> {member.name}</span>
                ) : null}
              </span>
              <span className={styles.roles}>{formatRoles(member)}</span>
            </span>
            <PvBadge pv={member.pv} />
            <span className={styles.active}>
              {active.length > 0
                ? active.map(({ name }) => name).join(', ')
                : 'Aucun programme actif'}
              <span className={styles.cpu}>
                CPU {used}
                {member.cpu === null ? '' : ` sur ${member.cpu}`}
                {over > 0 ? (
                  <strong className={styles.over}>Dépassé de {over}</strong>
                ) : null}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  </Panel>
);
