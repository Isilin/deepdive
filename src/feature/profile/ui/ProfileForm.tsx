import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useId, useState, type FormEvent } from 'react';

import {
  checkProfileDraft,
  toProfileDraft,
  withProgram,
  type ProfileDraft,
  type ProfileErrors,
} from '../model/profile.draft';
import { usableByDiverQuery, useSaveProfile } from '../services/profile.api';
import styles from './ProfileForm.module.css';

import { LoadoutLists, ProgramPicker } from '@/feature/dive';
import { parseUba, type Diver } from '@/feature/diver';
import {
  Button,
  CheckField,
  Columns,
  Field,
  fieldsClass,
  FormActions,
  Gauge,
  LeaveGuard,
  Panel,
  SelectInput,
  StatePanel,
  TextInput,
} from '@/ui';
import { focusFirstError } from '@/utils/form';
import Routes from '@/utils/routes';
import { useUnsaved } from '@/utils/unsaved';
import { storageUsed } from '@server/feature/dive/dive.rules';
import {
  DIVE_ROLE_LABELS,
  diverCpu,
  diverStorage,
  PROFILE_ROLES,
  totalUba,
} from '@server/feature/diver/diver.rules';
import type { DiverProfile } from '@server/feature/diver/profile.schema';

interface ProfileFormProps {
  dreadcastId: string;
  isOwn: boolean;
  diver: Diver;
  /** Absent: a new one. */
  profile?: DiverProfile;
  /** The first profile is the favorite, whatever is ticked. */
  isFirst: boolean;
  /** Where to go once it is saved, rather than to the sheet. */
  diveId?: string;
}

/** A profile, and the catalogue to fill it from. Saved as a whole. */
export const ProfileForm = ({
  dreadcastId,
  isOwn,
  diver,
  profile,
  isFirst,
  diveId,
}: ProfileFormProps) => {
  const navigate = useNavigate();
  const formId = useId();
  const save = useSaveProfile(dreadcastId);
  const usable = useQuery(usableByDiverQuery(dreadcastId));
  const [draft, setDraft] = useState(() => toProfileDraft(profile));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [aimed, setAimed] = useState(0);
  const { isUnsaved, isDirty, touch, settle } = useUnsaved();
  const isAlwaysFavorite = isFirst || (profile?.isFavorite ?? false);

  const change = (part: Partial<ProfileDraft>) => {
    touch();
    setDraft((current) => ({ ...current, ...part }));
    setErrors({});
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = checkProfileDraft(draft);
    if ('errors' in result) {
      setErrors(result.errors);
      focusFirstError(event.currentTarget);
      return;
    }
    save.mutate(
      { id: profile?.id, payload: result.payload },
      {
        onSuccess: () => {
          settle();
          void (diveId
            ? navigate({ to: Routes.dive, params: { id: diveId } })
            : isOwn
              ? navigate({ to: Routes.ownDiver })
              : navigate({ to: Routes.editDiver, params: { dreadcastId } }));
        },
      },
    );
  };

  const uba = {
    naturalUba: diver.naturalUba,
    equipmentUba: parseUba(draft.equipmentUba) ?? 0,
  };
  const storage = diverStorage(uba);
  const { programs } = draft;
  const isOperator = draft.role === 'operateur';

  return (
    <Columns
      asideFirst
      asideFollows
      aside={
        <Panel title="Profil">
          <LeaveGuard isDirty={isDirty} />
          <form
            id={formId}
            className={fieldsClass}
            noValidate
            onSubmit={submit}
          >
            <Field label="Nom" error={errors.name}>
              {(control) => (
                <TextInput
                  {...control}
                  placeholder="Assaut léger"
                  value={draft.name}
                  onChange={(event) => change({ name: event.target.value })}
                />
              )}
            </Field>
            <Field label="Poste">
              {(control) => (
                <SelectInput
                  {...control}
                  value={draft.role ?? ''}
                  onChange={({ target }) =>
                    change({
                      role:
                        PROFILE_ROLES.find((role) => role === target.value) ??
                        null,
                    })
                  }
                >
                  <option value="">N’importe lequel</option>
                  {PROFILE_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {DIVE_ROLE_LABELS[role]}
                    </option>
                  ))}
                </SelectInput>
              )}
            </Field>
            <Field
              label="Bonus d’équipement"
              hint={
                <>
                  UBA total :{' '}
                  <output>
                    <b>{totalUba(uba)}</b>
                  </output>
                  , dont {diver.naturalUba} naturels.
                </>
              }
              error={errors.equipmentUba}
            >
              {(control) => (
                <TextInput
                  {...control}
                  inputMode="numeric"
                  placeholder="0"
                  value={draft.equipmentUba}
                  onChange={(event) =>
                    change({ equipmentUba: event.target.value })
                  }
                />
              )}
            </Field>
            <CheckField
              label="Profil favori"
              hint={
                isAlwaysFavorite
                  ? 'Pour en changer, mettez un autre profil en favori.'
                  : 'Chargé par défaut dans les plongées.'
              }
              checked={isAlwaysFavorite || draft.isFavorite}
              disabled={isAlwaysFavorite}
              onChange={({ target }) => change({ isFavorite: target.checked })}
            />
            {isOperator ? null : (
              <LoadoutLists
                programs={programs}
                storage={storage}
                cpu={diverCpu(uba)}
                aimed={aimed}
                actions={{
                  onMove: (program, location) =>
                    change({
                      programs: programs.map((other) =>
                        other.id === program.id
                          ? { ...other, location }
                          : other,
                      ),
                    }),
                  onRemove: ({ id }) =>
                    change({
                      programs: programs.filter((other) => other.id !== id),
                    }),
                  onRestore: (program) =>
                    change({ programs: [...programs, program] }),
                }}
              />
            )}
            <FormActions isUnsaved={isUnsaved} error={save.error?.message}>
              <Button
                type="submit"
                variant="primary"
                isPending={save.isPending}
              >
                {save.isPending ? 'Enregistrement…' : 'Enregistrer le profil'}
              </Button>
            </FormActions>
          </form>
        </Panel>
      }
    >
      {isOperator ? (
        <StatePanel title="Hors de la Matrice">
          <p>L’opérateur n’embarque aucun programme.</p>
        </StatePanel>
      ) : (
        <ProgramPicker
          usable={usable}
          isOwn={isOwn}
          room={storage - storageUsed(programs)}
          loaded={new Map(programs.map(({ id, location }) => [id, location]))}
          isBusy={() => false}
          onLoad={(program, location) =>
            change({ programs: withProgram(programs, program, location) })
          }
          onRemove={(programId) =>
            change({ programs: programs.filter(({ id }) => id !== programId) })
          }
          onAim={setAimed}
          status={
            // On a phone, the profile scrolled away.
            <div className={styles.bar}>
              <Gauge
                label="Stockage"
                used={storageUsed(programs)}
                max={storage}
                aimed={aimed}
              />
              <Button type="submit" form={formId} isPending={save.isPending}>
                Enregistrer
              </Button>
            </div>
          }
        />
      )}
    </Columns>
  );
};
