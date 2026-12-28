import { teamLine } from '../model/live.view';
import { DiverPanel } from './DiverPanel';
import { Journal } from './Journal';
import { LiveLayout } from './LiveLayout';

import { formatHour } from '@/feature/dive';
import type { SharedLive } from '@server/feature/record/record.schema';

interface SharedLiveScreenProps {
  live: SharedLive & {
    /** What the clock of this computer lacks (milliseconds). */
    clockOffset: number;
  };
  /** When the state shown was received, once the connection is lost. */
  lostSince: number | null;
}

/** The dive under way for whoever holds its link: nothing to press. */
export const SharedLiveScreen = ({
  live,
  lostSince,
}: SharedLiveScreenProps) => {
  // The link tells no id and no persona: a place in the team names each.
  const followed = {
    ...live,
    members: live.members.map(({ key, ...member }) => ({
      ...member,
      programs: member.programs.map((program) => ({
        ...program,
        readable: false,
      })),
      dreadcastId: String(key),
      persona: null,
      avatarUrl: null,
    })),
  };
  return (
    <LiveLayout
      isPublic
      live={followed}
      subtitle={`En cours depuis ${formatHour(live.startedAt)}, ${teamLine(followed)}`}
      lostSince={lostSince}
      lostNote="La suite viendra avec elle."
      panel={(member) => (
        <DiverPanel
          key={member.dreadcastId}
          diveId=""
          member={member}
          isOwn={false}
          canAct={false}
          canSwap={false}
          isLost={false}
        />
      )}
      aside={<Journal events={live.events} />}
    />
  );
};
