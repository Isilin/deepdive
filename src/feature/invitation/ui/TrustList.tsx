import { useQuery } from '@tanstack/react-query';

import { trustedQuery, useTrust } from '../services/invitation.api';
import styles from './TrustList.module.css';

import { useAuthUser } from '@/feature/auth';
import { PlayerPicker } from '@/feature/diver';
import { Panel, QueryState, TextButton } from '@/ui';

/** Who may add the player to a dive without asking. Saved at once. */
export const TrustList = () => {
  const query = useQuery(trustedQuery);
  const trust = useTrust();
  const own = useAuthUser()?.dreadcastId ?? '';
  return (
    <Panel title="Liste de confiance">
      <div className={styles.trust}>
        <p className={styles.hint}>
          Ces joueurs vous ajoutent à leurs plongées sans attendre votre accord.
          Personne ne sait qui est dans votre liste. Une équipe vous demandera
          toujours.
        </p>
        <QueryState query={query} loading="Lecture de la liste…">
          {(trusted) => (
            <>
              {trusted.length > 0 ? (
                <ul className={styles.list} aria-label="Liste de confiance">
                  {trusted.map(({ dreadcastId, name }) => (
                    <li key={dreadcastId}>
                      <b>{name}</b>
                      <TextButton
                        aria-label={`Retirer ${name} de la liste`}
                        disabled={trust.isPending}
                        onClick={() =>
                          trust.mutate({ dreadcastId, isTrusted: false })
                        }
                      >
                        Retirer
                      </TextButton>
                    </li>
                  ))}
                </ul>
              ) : null}
              <PlayerPicker
                label="Faire confiance à un joueur"
                excluded={[
                  own,
                  ...trusted.map(({ dreadcastId }) => dreadcastId),
                ]}
                onPick={({ dreadcastId }) =>
                  trust.mutate({ dreadcastId, isTrusted: true })
                }
              />
            </>
          )}
        </QueryState>
        {trust.error ? (
          <p className={styles.error} role="alert">
            {trust.error.message}
          </p>
        ) : null}
      </div>
    </Panel>
  );
};
