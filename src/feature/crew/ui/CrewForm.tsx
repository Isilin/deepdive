import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';

import {
  checkCrewDraft,
  givePlaces,
  toCrewDraft,
  toCrewPayload,
  type CrewDraft,
  type CrewErrors,
} from '../model/crew.draft';
import {
  useDeleteCrew,
  useInviteAgain,
  useSaveCrew,
  type Crew,
} from '../services/crew.api';
import styles from './Crew.module.css';
import { CrewAnswer } from './CrewPreview';

import { useAuthUser } from '@/feature/auth';
import {
  diversQuery,
  PlayerPicker,
  RoleSelects,
  type Player,
} from '@/feature/diver';
import {
  Button,
  buttonClass,
  ConfirmDialog,
  Field,
  FormActions,
  LeaveGuard,
  Panel,
  Tag,
  TextButton,
  TextInput,
} from '@/ui';
import { useLineFocus } from '@/utils/focus';
import { focusFirstError } from '@/utils/form';
import Routes from '@/utils/routes';
import { useUnsaved } from '@/utils/unsaved';
import { defaultRoles } from '@server/feature/dive/dive.rules';

/** A team the player leads: its name, its members and their places. */
export const CrewForm = ({ crew }: { crew?: Crew }) => {
  const navigate = useNavigate();
  const save = useSaveCrew();
  const inviteAgain = useInviteAgain();
  const own = useAuthUser()?.dreadcastId;
  const { data: divers = [] } = useQuery(diversQuery);
  const lists = useLineFocus<HTMLDivElement>();
  const [draft, setDraft] = useState(() => toCrewDraft(crew));
  const [errors, setErrors] = useState<CrewErrors>({});
  const { isUnsaved, isDirty, touch, settle } = useUnsaved();

  const change = (part: Partial<CrewDraft>) => {
    touch();
    setDraft((current) => ({ ...current, ...part }));
    setErrors({});
  };
  const { members } = draft;

  const add = ({ dreadcastId, name }: Player) => {
    const sheet = divers.find((diver) => diver.dreadcastId === dreadcastId);
    const roles = defaultRoles(
      sheet?.role,
      members.flatMap((member) => member.roles),
    );
    change({ members: [...members, { dreadcastId, name, roles }] });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = checkCrewDraft(draft);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      focusFirstError(event.currentTarget);
      return;
    }
    save.mutate(
      { id: crew?.id, payload: toCrewPayload(draft) },
      {
        onSuccess: () => {
          settle();
          void navigate({ to: Routes.crews });
        },
      },
    );
  };

  return (
    <form className={styles.form} noValidate onSubmit={submit}>
      <LeaveGuard isDirty={isDirty} />
      <Panel title="Équipe">
        <div className={styles.fields} ref={lists}>
          <Field label="Nom" error={errors.name}>
            {(control) => (
              <TextInput
                {...control}
                value={draft.name}
                onChange={(event) => change({ name: event.target.value })}
              />
            )}
          </Field>
          {members.length > 0 ? (
            <ul
              className={styles.people}
              aria-label="Membres"
              data-lines=""
              tabIndex={-1}
            >
              {members.map((member) => (
                <li key={member.dreadcastId}>
                  <span className={styles.person}>
                    {member.name}{' '}
                    <Answer
                      member={member}
                      isOwn={member.dreadcastId === own}
                      isPending={inviteAgain.isPending}
                      onInvite={() => {
                        if (crew) {
                          const { dreadcastId } = member;
                          inviteAgain.mutate(
                            { id: crew.id, dreadcastId },
                            {
                              onSuccess: () =>
                                setDraft((current) => ({
                                  ...current,
                                  members: current.members.map((other) =>
                                    other.dreadcastId === dreadcastId
                                      ? { ...other, status: 'pending' }
                                      : other,
                                  ),
                                })),
                            },
                          );
                        }
                      }}
                    />
                  </span>
                  <RoleSelects
                    name={member.name}
                    roles={member.roles}
                    onChange={(roles) =>
                      change({ members: givePlaces(members, member, roles) })
                    }
                  />
                  <TextButton
                    data-act="remove"
                    aria-label={`Retirer ${member.name} de l’équipe`}
                    onClick={() =>
                      change({
                        members: members.filter((other) => other !== member),
                      })
                    }
                  >
                    Retirer
                  </TextButton>
                </li>
              ))}
            </ul>
          ) : null}
          <div>
            <PlayerPicker
              label="Inviter un plongeur"
              hint="Il accepte une fois, puis entre dans toutes les plongées de l’équipe."
              excluded={members.map(({ dreadcastId }) => dreadcastId)}
              onPick={add}
            />
            {errors.members ? (
              <p className={styles.error} role="alert">
                {errors.members}
              </p>
            ) : null}
          </div>
        </div>
      </Panel>
      <FormActions
        isUnsaved={isUnsaved}
        error={(save.error ?? inviteAgain.error)?.message}
      >
        <Button type="submit" variant="primary" disabled={save.isPending}>
          {save.isPending ? 'Enregistrement…' : 'Enregistrer l’équipe'}
        </Button>
        <Link to={Routes.crews} className={buttonClass()}>
          Annuler
        </Link>
        {crew ? (
          <Removal
            crew={crew}
            onRemoved={() => {
              settle();
              void navigate({ to: Routes.crews, replace: true });
            }}
          />
        ) : null}
      </FormActions>
    </form>
  );
};

const Answer = ({
  member: { name, status },
  isOwn,
  isPending,
  onInvite,
}: {
  member: CrewDraft['members'][number];
  isOwn: boolean;
  isPending: boolean;
  onInvite: () => void;
}) => {
  if (isOwn || status === 'accepted') {
    return null;
  }
  if (!status) {
    return <Tag>Sera invité</Tag>;
  }
  return (
    <>
      <CrewAnswer status={status} />{' '}
      {status === 'declined' ? (
        <TextButton
          aria-label={`Inviter ${name} de nouveau`}
          disabled={isPending}
          onClick={onInvite}
        >
          Inviter de nouveau
        </TextButton>
      ) : null}
    </>
  );
};

const Removal = ({
  crew,
  onRemoved,
}: {
  crew: Crew;
  onRemoved: () => void;
}) => {
  const remove = useDeleteCrew();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button
        className={styles.removal}
        onClick={() => {
          remove.reset();
          setIsOpen(true);
        }}
      >
        Supprimer
      </Button>
      <ConfirmDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={`Supprimer ${crew.name} ?`}
        confirmLabel="Supprimer"
        isDestructive
        pendingLabel="Suppression…"
        isPending={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => remove.mutate(crew.id, { onSuccess: onRemoved })}
      >
        <p>
          Elle disparaît pour tous ses membres, sans retour possible. Les
          plongées préparées avec elle gardent leurs plongeurs.
        </p>
      </ConfirmDialog>
    </>
  );
};
