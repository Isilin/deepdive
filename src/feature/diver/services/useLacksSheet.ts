import { useQuery } from '@tanstack/react-query';

import { diverQuery } from './diver.api';

import { useAuthUser } from '@/feature/auth';

/** Whether the player has no sheet yet; false while nobody knows. */
export const useLacksSheet = (): boolean => {
  const user = useAuthUser();
  const { data } = useQuery({
    ...diverQuery(user?.dreadcastId ?? ''),
    enabled: user !== null && user !== undefined,
  });
  return data?.diver === null;
};
