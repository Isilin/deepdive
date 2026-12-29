import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { unlinkedAuthorsQuery, useLinkAuthor } from '../services/program.api';
import styles from './AuthorLinks.module.css';

import { PlayerPicker, type Player } from '@/feature/diver';
import { ConfirmDialog, ListPanel, QueryState, StatePanel } from '@/ui';

interface Link {
  name: string;
  count: number;
  player: Player;
}

/** Gives the programs signed by a mere name to its player's account. */
export const AuthorLinks = () => {
  const query = useQuery(unlinkedAuthorsQuery);
  const linkAuthor = useLinkAuthor();
  const [link, setLink] = useState<Link | null>(null);
  const [done, setDone] = useState<string | null>(null);

  return (
    <>
      <output className={styles.done}>{done}</output>
      <QueryState query={query} loading="Lecture des auteurs…">
        {(authors) =>
          authors.length === 0 ? (
            <StatePanel title="Tous les auteurs ont leur compte">
              <p>Aucun nom du catalogue libre n’attend de rattachement.</p>
            </StatePanel>
          ) : (
            <ListPanel className={styles.list}>
              {authors.map(({ name, programs }) => (
                <li key={name}>
                  <div>
                    <h2>{name}</h2>
                    <p>{programs.join(', ')}</p>
                  </div>
                  <PlayerPicker
                    label={`Compte de ${name}`}
                    onPick={(player) => {
                      linkAuthor.reset();
                      setLink({ name, count: programs.length, player });
                    }}
                  />
                </li>
              ))}
            </ListPanel>
          )
        }
      </QueryState>
      <ConfirmDialog
        open={link !== null}
        onOpenChange={(open) => {
          if (!open) {
            setLink(null);
          }
        }}
        title={`Rattacher ${link?.name ?? ''} ?`}
        confirmLabel="Rattacher"
        pendingLabel="Rattachement…"
        isPending={linkAuthor.isPending}
        error={linkAuthor.error?.message}
        onConfirm={() => {
          if (link) {
            linkAuthor.mutate(
              { name: link.name, dreadcastId: link.player.dreadcastId },
              {
                onSuccess: ({ linked }) => {
                  setDone(
                    `${link.name} est rattaché à ${link.player.name} : ${linked} ${
                      linked > 1 ? 'programmes' : 'programme'
                    }.`,
                  );
                  setLink(null);
                },
              },
            );
          }
        }}
      >
        <p>
          {link?.player.name} (ID {link?.player.dreadcastId}) pourra modifier{' '}
          {link && link.count > 1
            ? `ces ${link.count} programmes`
            : 'ce programme'}{' '}
          et décider de leur diffusion.
        </p>
      </ConfirmDialog>
    </>
  );
};
