import { useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';

import {
  useDeleteProgram,
  useRefreshProgramList,
  useSetAuthors,
  useSetGrant,
  useSetVisibility,
  type ProgramDetail,
} from '../services/program.api';
import styles from './ProgramSheet.module.css';

import { useAuthUser } from '@/feature/auth';
import { PlayerPicker } from '@/feature/diver';
import {
  Button,
  ConfirmDialog,
  ErrorText,
  Field,
  Note,
  Panel,
  TextButton,
  TextInput,
} from '@/ui';
import Routes from '@/utils/routes';
import { AUTHORS_MAX } from '@server/feature/program/program.rules';

type Author = ProgramDetail['authors'][number];

/** Who can use the program, who signs it, and its end. Editors only. */
export const ProgramSharing = ({ program }: { program: ProgramDetail }) => {
  const isAuthor = program.relation === 'author';
  return (
    <Panel title="Gérer">
      <div className={styles.blocks}>
        {isAuthor ? <Visibility program={program} /> : null}
        {isAuthor && program.visibility === 'perso' ? (
          <Grants program={program} />
        ) : null}
        <AuthorList program={program} />
        <Removal program={program} />
      </div>
    </Panel>
  );
};

const Visibility = ({ program }: { program: ProgramDetail }) => {
  const [isOpen, setIsOpen] = useState(false);
  const setVisibility = useSetVisibility(program.id);
  const isShared = program.visibility === 'libre';
  const label = isShared
    ? 'Retirer du catalogue libre'
    : 'Verser au catalogue libre';

  return (
    <div className={styles.block}>
      <h3>Diffusion</h3>
      <Note className={styles.about}>
        {isShared
          ? 'Catalogue libre : tous les plongeurs peuvent l’embarquer.'
          : 'Personnel : ses auteurs, et ceux à qui vous le donnez.'}
      </Note>
      <Button
        onClick={() => {
          setVisibility.reset();
          setIsOpen(true);
        }}
      >
        {label}
      </Button>
      <ConfirmDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={`${label} ?`}
        confirmLabel={isShared ? 'Retirer' : 'Verser'}
        pendingLabel="Enregistrement…"
        isPending={setVisibility.isPending}
        error={setVisibility.error?.message}
        onConfirm={() =>
          setVisibility.mutate(isShared ? 'perso' : 'libre', {
            onSuccess: () => setIsOpen(false),
          })
        }
      >
        {isShared ? (
          <p>
            Les autres plongeurs ne verront plus {program.name}, sauf ceux à qui
            vous le donnez.
          </p>
        ) : (
          <p>
            Tous les plongeurs pourront lire {program.name}, ses versions
            comprises, et l’embarquer.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
};

const Grants = ({ program }: { program: ProgramDetail }) => {
  const setGrant = useSetGrant(program.id);
  const grants = program.grants ?? [];

  return (
    <div className={styles.block}>
      <h3>Donné à</h3>
      {grants.length > 0 ? (
        <ul className={styles.people}>
          {grants.map(({ dreadcastId, name }) => (
            <li key={dreadcastId}>
              {name}
              <TextButton
                aria-label={`Reprendre à ${name}`}
                disabled={setGrant.isPending}
                onClick={() => setGrant.mutate({ dreadcastId, given: false })}
              >
                Reprendre
              </TextButton>
            </li>
          ))}
        </ul>
      ) : null}
      <PlayerPicker
        label="Donner à un plongeur"
        hint="Il l’aura dans son catalogue, sans pouvoir le modifier."
        excluded={[
          ...grants.map(({ dreadcastId }) => dreadcastId),
          ...program.authors.flatMap(({ dreadcastId }) => dreadcastId ?? []),
        ]}
        disabled={setGrant.isPending}
        onPick={({ dreadcastId }) =>
          setGrant.mutate({ dreadcastId, given: true })
        }
      />
      <ErrorText className={styles.error}>{setGrant.error?.message}</ErrorText>
    </div>
  );
};

const toEntry = ({ name, dreadcastId }: Author) =>
  dreadcastId ? { dreadcastId } : { name };

const AuthorList = ({ program }: { program: ProgramDetail }) => {
  const user = useAuthUser();
  const navigate = useNavigate();
  const setAuthors = useSetAuthors(program.id);
  const [name, setName] = useState('');
  const [leaving, setLeaving] = useState<Author | null>(null);
  /** Chosen, not an author yet. */
  const [joining, setJoining] = useState<Pick<
    Author,
    'name' | 'dreadcastId'
  > | null>(null);
  const { authors } = program;

  const save = (next: ReadonlyArray<Author>, onSuccess?: () => void) =>
    setAuthors.mutate(next.map(toEntry), { onSuccess });
  const without = (author: Author) =>
    authors.filter((other) => other !== author);

  const addName = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() !== '') {
      save([...authors, { name: name.trim(), dreadcastId: null }], () =>
        setName(''),
      );
    }
  };

  return (
    <div className={styles.block}>
      <h3>Auteurs</h3>
      <ul className={styles.people}>
        {authors.map((author) => (
          <li key={author.dreadcastId ?? author.name}>
            <span>
              {author.name}
              {author.dreadcastId ? null : <small>Sans compte rattaché</small>}
            </span>
            {authors.length > 1 ? (
              <TextButton
                aria-label={`Retirer ${author.name} des auteurs`}
                disabled={setAuthors.isPending}
                onClick={() =>
                  author.dreadcastId === user?.dreadcastId
                    ? setLeaving(author)
                    : save(without(author))
                }
              >
                Retirer
              </TextButton>
            ) : null}
          </li>
        ))}
      </ul>
      {authors.length < AUTHORS_MAX ? (
        <>
          <PlayerPicker
            label="Ajouter un joueur"
            hint="Un auteur peut tout modifier, comme vous."
            excluded={authors.flatMap(({ dreadcastId }) => dreadcastId ?? [])}
            disabled={setAuthors.isPending}
            onPick={({ name: player, dreadcastId }) => {
              setAuthors.reset();
              setJoining({ name: player, dreadcastId });
            }}
          />
          <form className={styles.byName} onSubmit={addName}>
            <Field label="Ou un nom, sans compte">
              {(control) => (
                <TextInput
                  {...control}
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              )}
            </Field>
            <Button type="submit" disabled={setAuthors.isPending}>
              Ajouter
            </Button>
          </form>
        </>
      ) : null}
      {setAuthors.error && !leaving && !joining ? (
        <ErrorText className={styles.error}>
          {setAuthors.error.message}
        </ErrorText>
      ) : null}
      <ConfirmDialog
        open={joining !== null}
        onOpenChange={(open) => {
          if (!open) {
            setJoining(null);
          }
        }}
        title={`Ajouter ${joining?.name ?? ''} aux auteurs ?`}
        confirmLabel="Ajouter"
        pendingLabel="Enregistrement…"
        isPending={setAuthors.isPending}
        error={setAuthors.error?.message}
        onConfirm={() => {
          if (joining) {
            save([...authors, joining], () => setJoining(null));
          }
        }}
      >
        <p>
          {joining?.name} pourra tout modifier dans {program.name}, comme vous :
          ses versions, ses auteurs, et jusqu’à le supprimer.
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={leaving !== null}
        onOpenChange={(open) => {
          if (!open) {
            setLeaving(null);
          }
        }}
        title="Ne plus être auteur ?"
        confirmLabel="Me retirer"
        pendingLabel="Enregistrement…"
        isPending={setAuthors.isPending}
        error={setAuthors.error?.message}
        onConfirm={() => {
          if (leaving) {
            save(without(leaving), () => {
              setLeaving(null);
              if (program.visibility === 'perso') {
                void navigate({ to: Routes.programs });
              }
            });
          }
        }}
      >
        <p>
          Vous ne pourrez plus modifier {program.name}. Seul un autre auteur
          pourra vous remettre dans la liste.
        </p>
      </ConfirmDialog>
    </div>
  );
};

const Removal = ({ program }: { program: ProgramDetail }) => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const remove = useDeleteProgram(program.id);
  const refreshList = useRefreshProgramList();

  return (
    <div className={styles.block}>
      <h3>Suppression</h3>
      <Button
        onClick={() => {
          remove.reset();
          setIsOpen(true);
        }}
      >
        Supprimer le programme
      </Button>
      <ConfirmDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={`Supprimer ${program.name} ?`}
        confirmLabel="Supprimer"
        isDestructive
        pendingLabel="Suppression…"
        isPending={remove.isPending}
        error={remove.error?.message}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              void refreshList();
              void navigate({
                to: Routes.programs,
                search: program.visibility === 'perso' ? { vue: 'miens' } : {},
                replace: true,
              });
            },
          })
        }
      >
        <p>
          {program.versions.length > 1
            ? `Ses ${program.versions.length} versions disparaissent avec lui, pour tout le monde.`
            : 'Il disparaît pour tout le monde.'}{' '}
          Rien ne permet de le récupérer.
        </p>
      </ConfirmDialog>
    </div>
  );
};
