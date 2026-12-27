import { useNavigate } from '@tanstack/react-router';
import { useRef, useState, type FormEvent } from 'react';

import {
  checkDiverDraft,
  parseUba,
  toDiverDraft,
  type DiverDraft,
  type DiverErrors,
} from '../model/diver.draft';
import { useSaveDiver, type Diver } from '../services/diver.api';
import styles from './Diver.module.css';

import {
  Avatar,
  Button,
  ChoiceGroup,
  Columns,
  Facts,
  Field,
  FieldRow,
  FormActions,
  LeaveGuard,
  Panel,
  TextInput,
} from '@/ui';
import { focusFirstError } from '@/utils/form';
import Routes from '@/utils/routes';
import { diverSheet } from '@/utils/sheets';
import { isHttpsUrl } from '@/utils/text';
import {
  DIVE_ROLE_LABELS,
  DIVE_ROLES,
  diverCpu,
  diverStorage,
  totalUba,
} from '@server/feature/diver/diver.rules';

const ROLE_OPTIONS = DIVE_ROLES.map((value) => ({
  value,
  label: DIVE_ROLE_LABELS[value],
}));

/** The player's own sheet, new or not. */
export const DiverForm = ({ diver }: { diver?: Diver }) => {
  const navigate = useNavigate();
  const save = useSaveDiver();
  const [draft, setDraft] = useState(() => toDiverDraft(diver));
  const [errors, setErrors] = useState<DiverErrors>({});
  const isDirty = useRef(false);

  const change = (part: Partial<DiverDraft>) => {
    isDirty.current = true;
    setDraft((current) => ({ ...current, ...part }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(part)) {
        delete next[key as keyof DiverDraft];
      }
      return next;
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = checkDiverDraft(draft);
    if ('errors' in result) {
      setErrors(result.errors);
      focusFirstError(event.currentTarget);
      return;
    }
    save.mutate(result.payload, {
      onSuccess: ({ diver: saved }) => {
        isDirty.current = false;
        void navigate({
          to: Routes.divers,
          search: diverSheet(saved.dreadcastId),
        });
      },
    });
  };

  const naturalUba = parseUba(draft.naturalUba) ?? 0;
  const equipmentUba = parseUba(draft.equipmentUba) ?? 0;

  return (
    <Columns
      aside={
        <Panel title="Ce que votre UBA permet">
          <Facts
            items={[
              {
                label: 'Stockage',
                value: `${diverStorage({ naturalUba, equipmentUba })} classes`,
              },
              { label: 'CPU', value: `${diverCpu({ naturalUba })} classes` },
            ]}
          />
        </Panel>
      }
    >
      <LeaveGuard isDirty={() => isDirty.current} />
      <Panel title={diver ? 'Votre fiche' : 'Nouvelle fiche'}>
        <form className={styles.form} noValidate onSubmit={submit}>
          <Field
            label="Persona"
            hint="Votre nom dans la Matrice. Dans l’équipe, seul l’opérateur le voit, le temps d’une plongée."
            error={errors.persona}
          >
            {(control) => (
              <TextInput
                {...control}
                value={draft.persona}
                onChange={(event) => change({ persona: event.target.value })}
              />
            )}
          </Field>
          <Field
            label="Avatar de la persona"
            optional
            hint="Adresse d’une image déjà en ligne. Aussi secret que la persona."
            error={errors.avatarUrl}
          >
            {(control) => (
              <span className={styles.portrait}>
                <Avatar
                  name={draft.persona}
                  url={isHttpsUrl(draft.avatarUrl) ? draft.avatarUrl : null}
                />
                <TextInput
                  {...control}
                  type="url"
                  inputMode="url"
                  placeholder="https://"
                  value={draft.avatarUrl}
                  onChange={(event) =>
                    change({ avatarUrl: event.target.value })
                  }
                />
              </span>
            )}
          </Field>
          <ChoiceGroup
            legend="Spécialités"
            hint="Les postes que vous tenez d’habitude. Aucune obligation."
            options={ROLE_OPTIONS}
            selected={draft.specialties}
            onToggle={(role) =>
              change({
                specialties: DIVE_ROLES.filter((value) =>
                  value === role
                    ? !draft.specialties.includes(role)
                    : draft.specialties.includes(value),
                ),
              })
            }
          />
          <FieldRow>
            <Field
              label="UBA naturels"
              hint="Race et implants, sans l’équipement."
              error={errors.naturalUba}
            >
              {(control) => (
                <TextInput
                  {...control}
                  inputMode="numeric"
                  placeholder="0"
                  value={draft.naturalUba}
                  onChange={(event) =>
                    change({ naturalUba: event.target.value })
                  }
                />
              )}
            </Field>
            <Field
              label="Bonus d’équipement"
              hint="Ce que votre équipement ajoute."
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
          </FieldRow>
          <p className={styles.total}>
            UBA total :{' '}
            <output>
              <b>{totalUba({ naturalUba, equipmentUba })}</b>
            </output>
          </p>
          <FormActions error={save.error?.message}>
            <Button type="submit" variant="primary" disabled={save.isPending}>
              {save.isPending ? 'Enregistrement…' : 'Enregistrer ma fiche'}
            </Button>
          </FormActions>
        </form>
      </Panel>
    </Columns>
  );
};
