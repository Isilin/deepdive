import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';

import { NotYours } from './DiverEditor';
import { ProfileForm } from './ProfileForm';

import { useAuthUser } from '@/feature/auth';
import { diverQuery } from '@/feature/diver';
import {
  buttonClass,
  PageBody,
  PageHeader,
  QueryState,
  StatePanel,
} from '@/ui';
import Routes from '@/utils/routes';

interface ProfilePageProps {
  dreadcastId: string;
  /** Absent: a new one. */
  profileId?: string;
  /** Where to go back to, rather than to the sheet. */
  diveId?: string;
}

/** A profile of the player, or of someone whose sheet they may change. */
export const ProfilePage = ({
  dreadcastId,
  profileId,
  diveId,
}: ProfilePageProps) => {
  const query = useQuery(diverQuery(dreadcastId));
  const isOwn = useAuthUser()?.dreadcastId === dreadcastId;
  const sheet = query.data;
  const profile = sheet?.profiles.find(({ id }) => id === profileId);
  const back = diveId ? (
    <Link
      to={Routes.dive}
      params={{ id: diveId }}
      className={buttonClass('secondary')}
    >
      Retour à la plongée
    </Link>
  ) : (
    <Link
      to={isOwn ? Routes.ownDiver : Routes.editDiver}
      params={{ dreadcastId }}
      className={buttonClass('secondary')}
    >
      Retour à la fiche
    </Link>
  );
  return (
    <>
      <PageHeader
        title={profile?.name ?? (profileId ? 'Profil' : 'Nouveau profil')}
        subtitle={isOwn ? undefined : sheet?.name}
        actions={sheet?.access.edit ? back : null}
      />
      <PageBody>
        <QueryState query={query} loading="Lecture de la fiche…">
          {(read) =>
            !read?.access.edit ? (
              <NotYours />
            ) : read.diver && (profile || !profileId) ? (
              <ProfileForm
                key={profileId}
                dreadcastId={dreadcastId}
                isOwn={isOwn}
                diveId={diveId}
                diver={read.diver}
                profile={profile}
                isFirst={read.profiles.length === 0}
              />
            ) : (
              <StatePanel title="Profil introuvable" actions={back}>
                <p>
                  {read.diver
                    ? 'Ce profil a été supprimé.'
                    : 'Enregistrez d’abord la fiche : un profil la complète.'}
                </p>
              </StatePanel>
            )
          }
        </QueryState>
      </PageBody>
    </>
  );
};
