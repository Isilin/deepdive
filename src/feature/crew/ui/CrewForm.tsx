import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useRef, useState, type FormEvent } from 'react';

import {
  checkCrewDraft,
  toCrewDraft,
  toCrewPayload,
  type CrewDraft,
  type CrewErrors,
} from '../model/crew.draft';
import { useDeleteCrew, useSaveCrew, type Crew } from '../services/crew.api';
import styles from './Crew.module.css';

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
  TextButton,
  TextInput,
} from '@/ui';
import { focusFirstError } from '@/utils/form';
import Routes from '@/utils/routes';
import { defaultRoles } from '@server/feature/dive/dive.rules';

/** A saved team: its name, its divers and their places. */
export const CrewForm = ({ crew }: { crew?: Crew }) => {
  const navigate = useNavigate();
  const save = useSaveCrew();
  const { data: divers = [] } = useQuery(diversQuery);
  const [draft, setDraft] = useState(() => toCrewDraft(crew));
  const [errors, setErrors] = useState<CrewErrors>({});
  const isDirty = useRef(false);

  const change = (part: Partial<CrewDraft>) => {
    isDirty.current = true;
    setDraft((current) => ({ ...current, ...part }));
    setErrors({});
  };
  const { members } = draft;

  const add = ({ dreadcastId, name, persona }: Player) => {
    const sheet = divers.find((diver) => diver.dreadcastId === dreadcastId);
    const roles = defaultRoles(
      sheet?.specialties ?? [],
      members.flatMap((member) => member.roles),
    );
    change({ members: [...members, { dreadcastId, name, persona, roles }] });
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
          isDirty.current = false;
          void navigate({ to: Routes.crews });
        },
      },
    );
  };

  return (
    <form className={styles.form} noValidate onSubmit={submit}>
      <LeaveGuard isDirty={() => isDirty.current} />
      <Panel title="Équipe type">
        <div className={styles.fields}>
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
            <ul className={styles.people} aria-label="Plongeurs">
              {members.map((member) => {
                const shownName = member.persona ?? member.name;
                return (
                  <li key={member.dreadcastId}>
                    <span className={styles.person}>
                      <b>{shownName}</b>
                      {member.persona ? <span>{member.name}</span> : null}
                    </span>
                    <RoleSelects
                      name={shownName}
                      roles={member.roles}
                      onChange={(roles) =>
                        change({
                          members: members.map((other) =>
                            other === member ? { ...member, roles } : other,
                          ),
                        })
                      }
                    />
                    <TextButton
                      aria-label={`Retirer ${shownName} de l’équipe`}
                      onClick={() =>
                        change({
                          members: members.filter((other) => other !== member),
                        })
                      }
                    >
                      Retirer
                    </TextButton>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <div>
            <PlayerPicker
              label="Ajouter un plongeur"
              hint="Il arrive avec ses spécialités comme postes."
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
      <FormActions error={save.error?.message}>
        <Button type="submit" variant="primary" disabled={save.isPending}>
          {save.isPending ? 'Enregistrement…' : 'Enregistrer l’équipe type'}
        </Button>
        <Link to={Routes.crews} className={buttonClass()}>
          Annuler
        </Link>
        {crew ? (
          <Removal
            crew={crew}
            onRemoved={() => {
              isDirty.current = false;
              void navigate({ to: Routes.crews, replace: true });
            }}
          />
        ) : null}
      </FormActions>
    </form>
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
        pendingLabel="Suppression…"
        isPending={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => remove.mutate(crew.id, { onSuccess: onRemoved })}
      >
        <p>
          Les plongées préparées avec elle gardent leur équipe. Rien ne permet
          de récupérer l’équipe type.
        </p>
      </ConfirmDialog>
    </>
  );
};
