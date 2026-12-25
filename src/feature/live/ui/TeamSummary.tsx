import { formatRoles } from '../model/live.format';
import { PvBadge } from './Pv';
import styles from './TeamSummary.module.css';

import { Avatar, Panel } from '@/ui';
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
        return (
          <li key={member.dreadcastId} aria-label={member.name}>
            <Avatar name={member.name} url={member.avatarUrl} />
            <span className={styles.identity}>
              <span>
                <b>{member.name}</b>
                {member.playerName === member.name ? null : (
                  <span className={styles.roles}> {member.playerName}</span>
                )}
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
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  </Panel>
);
