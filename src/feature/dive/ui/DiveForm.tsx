import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useRef, useState, type FormEvent } from 'react';

import {
  checkDiveDraft,
  toDiveDraft,
  toSimilarDraft,
  type DiveDraft,
  type DiveErrors,
} from '../model/dive.draft';
import { useSaveDive, type DiveDetail } from '../services/dive.api';
import styles from './DiveForm.module.css';
import { FormerTeam } from './FormerTeam';

import { useAuthUser } from '@/feature/auth';
import { CrewPreview, crewsQuery, ledBy } from '@/feature/crew';
import {
  Button,
  buttonClass,
  Field,
  FormActions,
  LeaveGuard,
  Panel,
  SelectInput,
  TextArea,
  TextInput,
} from '@/ui';
import { focusFirstError } from '@/utils/form';
import Routes from '@/utils/routes';

interface DiveFormProps {
  dive?: DiveDetail;
  /** Team chosen before coming here. */
  initialCrewId?: string;
  /** Former dive to start from, with its team and what each took along. */
  source?: DiveDetail;
}

/** Prepares a dive, or changes its date and briefing. */
export const DiveForm = ({
  dive,
  initialCrewId = '',
  source,
}: DiveFormProps) => {
  const navigate = useNavigate();
  const save = useSaveDive();
  const user = useAuthUser();
  const { data = [] } = useQuery({ ...crewsQuery, enabled: !dive && !source });
  const crews = ledBy(data, user?.dreadcastId);
  const [draft, setDraft] = useState(() =>
    source ? toSimilarDraft(source) : toDiveDraft(dive),
  );
  // Read once: the dive refreshes behind the form, which must be refused if
  // someone else changed it meanwhile.
  const [openedAt] = useState(dive?.updatedAt);
  const [chosenCrewId, setChosenCrewId] = useState(initialCrewId);
  const [errors, setErrors] = useState<DiveErrors>({});
  const isDirty = useRef(false);
  const dateInput = useRef<HTMLInputElement>(null);
  const crew = crews.find(({ id }) => id === chosenCrewId);
  const crewId = crew?.id ?? '';

  const change = (part: Partial<DiveDraft>) => {
    isDirty.current = true;
    setDraft((current) => ({ ...current, ...part }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(part)) {
        delete next[key as keyof DiveDraft];
      }
      return next;
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // A date typed halfway reads as an empty field.
    const isHalfTyped = dateInput.current?.validity.badInput;
    const result = checkDiveDraft(
      isHalfTyped ? { ...draft, date: 'incomplete' } : draft,
    );
    if ('errors' in result) {
      setErrors(result.errors);
      focusFirstError(event.currentTarget);
      return;
    }
    save.mutate(
      dive && openedAt
        ? { id: dive.id, payload: { ...result.payload, updatedAt: openedAt } }
        : {
            payload: {
              ...result.payload,
              crewId: source ? null : crewId || null,
              sourceId: source?.id,
            },
          },
      {
        onSuccess: (saved) => {
          isDirty.current = false;
          void navigate({ to: Routes.dive, params: { id: saved.id } });
        },
      },
    );
  };

  return (
    <form className={styles.form} noValidate onSubmit={submit}>
      <LeaveGuard isDirty={() => isDirty.current} />
      <Panel title="Plongée">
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
          <Field
            label="Date et heure"
            optional
            hint="À l’heure de votre appareil. Chacun la verra dans la sienne."
            error={errors.date}
          >
            {(control) => (
              <TextInput
                {...control}
                ref={dateInput}
                className={styles.date}
                type="datetime-local"
                value={draft.date}
                onChange={(event) => change({ date: event.target.value })}
              />
            )}
          </Field>
          <Field
            label="Objectif"
            optional
            hint="En une phrase : ce que l’équipe doit ramener."
            error={errors.objective}
          >
            {(control) => (
              <TextInput
                {...control}
                value={draft.objective}
                onChange={(event) => change({ objective: event.target.value })}
              />
            )}
          </Field>
          <Field
            label="Briefing"
            optional
            hint="Accès, dangers connus, ordre de passage, repli. L’équipe seule le lit."
            error={errors.briefing}
          >
            {(control) => (
              <TextArea
                {...control}
                rows={8}
                value={draft.briefing}
                onChange={(event) => change({ briefing: event.target.value })}
              />
            )}
          </Field>
          {source ? <FormerTeam dive={source} /> : null}
          {!dive && !source && crews.length > 0 ? (
            <div>
              <Field
                label="Équipe"
                optional
                hint={
                  crewId
                    ? 'Ses membres et leurs postes. Vous pourrez ajuster ensuite.'
                    : 'Sans elle, l’équipe commence avec vous seul.'
                }
              >
                {(control) => (
                  <SelectInput
                    {...control}
                    value={crewId}
                    onChange={(event) => setChosenCrewId(event.target.value)}
                  >
                    <option value="">Aucune</option>
                    {crews.map(({ id, name }) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </SelectInput>
                )}
              </Field>
              {crew ? <CrewPreview crew={crew} /> : null}
            </div>
          ) : null}
        </div>
      </Panel>
      <FormActions error={save.error?.message}>
        <Button type="submit" variant="primary" disabled={save.isPending}>
          {save.isPending
            ? 'Enregistrement…'
            : dive
              ? 'Enregistrer la plongée'
              : 'Créer la plongée'}
        </Button>
        {dive || source ? (
          <Link
            to={Routes.dive}
            params={{ id: (dive ?? source)?.id ?? '' }}
            className={buttonClass()}
          >
            Annuler
          </Link>
        ) : (
          <Link to={Routes.dives} className={buttonClass()}>
            Annuler
          </Link>
        )}
      </FormActions>
    </form>
  );
};
