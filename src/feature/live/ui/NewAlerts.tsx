import { useState } from 'react';

import { alertsOf } from '../model/live.view';

import { Announcement } from '@/ui';
import type { LiveMember } from '@server/feature/live/live.schema';

/** Says aloud each alert as it comes; those already there are on the page. */
export const NewAlerts = ({
  members,
  ownId,
}: {
  members: ReadonlyArray<LiveMember>;
  /** The diver who reads. */
  ownId?: string;
}) => {
  const alerts = alertsOf(members, ownId);
  const keys = [...alerts.keys()].join();
  const [last, setLast] = useState({ keys, alerts, said: '' });
  if (keys !== last.keys) {
    setLast({
      keys,
      alerts,
      // Emptied once all is over: the same alert will be said again.
      said: [...alerts]
        .filter(([key]) => !last.alerts.has(key))
        .map(([, text]) => text)
        .join('. '),
    });
  }
  return <Announcement>{last.said}</Announcement>;
};
