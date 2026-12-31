import { Link, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';

import {
  checkProgramDraft,
  toProgramDraft,
  toSubmission,
  type ProgramDraft,
  type ProgramErrors,
  type ProgramFormMode,
} from '../model/program.draft';
import { formatCost, toRoman } from '../model/program.format';
import { useSubmitProgram, type ProgramDetail } from '../services/program.api';
import styles from './ProgramForm.module.css';

import {
  Button,
  buttonClass,
  CheckField,
  ChoiceGroup,
  Field,
  FieldRow,
  Fields,
  FormActions,
  LeaveGuard,
  Panel,
  SelectInput,
  TextArea,
  TextInput,
} from '@/ui';
import { focusFirstError } from '@/utils/form';
import Routes from '@/utils/routes';
import { programSheet } from '@/utils/sheets';
import { useUnsaved } from '@/utils/unsaved';
import {
  CLASS_MAX,
  PROGRAM_SCOPE_LABELS,
  PROGRAM_SCOPES,
  PROGRAM_TYPES,
  type ProgramVisibility,
} from '@server/feature/program/program.rules';

const CLASSES = Array.from({ length: CLASS_MAX }, (_, index) => index + 1);
const VISIBILITIES: ReadonlyArray<{ value: ProgramVisibility; label: string }> =
  [
    { value: 'perso', label: 'Personnel' },
    { value: 'libre', label: 'Catalogue libre' },
  ];
const SUBMIT: Record<ProgramFormMode, string> = {
  create: 'Créer le programme',
  edit: 'Enregistrer les corrections',
  publish: 'Publier la version',
};

/** Where a program is found: its sheet, open beside its catalogue. */
const sheetIn = ({
  id,
  visibility,
}: Pick<ProgramDetail, 'id' | 'visibility'>) => ({
  to: Routes.programs,
  search: {
    ...programSheet(id),
    ...(visibility === 'perso' && { vue: 'miens' as const }),
  },
});

interface ProgramFormProps {
  mode: ProgramFormMode;
  program?: ProgramDetail;
}

/** Creates a program, corrects it, or publishes its next version. */
export const ProgramForm = ({ mode, program }: ProgramFormProps) => {
  const navigate = useNavigate();
  const submitProgram = useSubmitProgram();
  const [draft, setDraft] = useState(() => toProgramDraft(mode, program));
  const [errors, setErrors] = useState<ProgramErrors>({});
  const { isUnsaved, isDirty, touch, settle } = useUnsaved();

  const change = (part: Partial<ProgramDraft>) => {
    touch();
    setDraft((current) => ({ ...current, ...part }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(part)) {
        delete next[key as keyof ProgramDraft];
      }
      // Both ends of the range share one message.
      if ('classMin' in part) {
        delete next.classMax;
      }
      return next;
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = checkProgramDraft(draft, mode);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      focusFirstError(event.currentTarget);
      return;
    }
    submitProgram.mutate(toSubmission(draft, mode, program), {
      onSuccess: (saved) => {
        settle();
        void navigate(sheetIn(saved));
      },
    });
  };

  const rangeOptions = (
    <>
      <option value={0}>Aucune</option>
      {CLASSES.map((value) => (
        <option key={value} value={value}>
          {toRoman(value)}
        </option>
      ))}
    </>
  );

  return (
    <form className={styles.form} noValidate onSubmit={submit}>
      <LeaveGuard isDirty={isDirty} />
      {mode === 'publish' ? null : (
        <Panel title="Identité">
          <Fields>
            <FieldRow>
              <Field label="Nom" error={errors.name}>
                {(control) => (
                  <TextInput
                    {...control}
                    value={draft.name}
                    onChange={(event) => change({ name: event.target.value })}
                  />
                )}
              </Field>
              <Field label="Type" error={errors.type}>
                {(control) => (
                  <SelectInput
                    {...control}
                    value={draft.type}
                    onChange={(event) =>
                      change({
                        type:
                          PROGRAM_TYPES.find(
                            (type) => type === event.target.value,
                          ) ?? '',
                      })
                    }
                  >
                    <option value="">Choisir</option>
                    {PROGRAM_TYPES.map((type) => (
                      <option key={type}>{type}</option>
                    ))}
                  </SelectInput>
                )}
              </Field>
            </FieldRow>
            <Field
              label="Image"
              optional
              hint="Adresse d’une image déjà en ligne."
              error={errors.imageUrl}
            >
              {(control) => (
                <TextInput
                  {...control}
                  type="url"
                  placeholder="https://"
                  value={draft.imageUrl}
                  onChange={(event) => change({ imageUrl: event.target.value })}
                />
              )}
            </Field>
            <Field
              label="Lien source"
              optional
              hint="Où lire le programme d’origine : forum, document."
              error={errors.sourceUrl}
            >
              {(control) => (
                <TextInput
                  {...control}
                  type="url"
                  placeholder="https://"
                  value={draft.sourceUrl}
                  onChange={(event) =>
                    change({ sourceUrl: event.target.value })
                  }
                />
              )}
            </Field>
            {mode === 'create' ? (
              <ChoiceGroup
                type="radio"
                legend="Diffusion"
                hint={
                  draft.visibility === 'libre'
                    ? 'Tous les plongeurs pourront le lire et l’embarquer.'
                    : 'Vous seul, puis les plongeurs à qui vous le donnerez.'
                }
                options={VISIBILITIES}
                selected={[draft.visibility]}
                onToggle={(visibility) => change({ visibility })}
              />
            ) : null}
          </Fields>
        </Panel>
      )}

      <Panel title={mode === 'create' ? 'Première version' : 'Version'}>
        <Fields>
          <FieldRow>
            <Field label="Numéro de version" error={errors.label}>
              {(control) => (
                <TextInput
                  {...control}
                  value={draft.label}
                  onChange={(event) => change({ label: event.target.value })}
                />
              )}
            </Field>
            <Field
              label="Classe"
              hint={`Coûte ${formatCost(draft.class)} de stockage${
                draft.variableCpu ? '' : ' et de CPU'
              }.`}
            >
              {(control) => (
                <SelectInput
                  {...control}
                  value={draft.class}
                  onChange={(event) =>
                    change({ class: Number(event.target.value) })
                  }
                >
                  {CLASSES.map((value) => (
                    <option key={value} value={value}>
                      {toRoman(value)}
                    </option>
                  ))}
                </SelectInput>
              )}
            </Field>
            <Field label="Portée" optional>
              {(control) => (
                <SelectInput
                  {...control}
                  value={draft.scope}
                  onChange={(event) =>
                    change({
                      scope:
                        PROGRAM_SCOPES.find(
                          (scope) => scope === event.target.value,
                        ) ?? '',
                    })
                  }
                >
                  <option value="">Non précisée</option>
                  {PROGRAM_SCOPES.map((scope) => (
                    <option key={scope} value={scope}>
                      {PROGRAM_SCOPE_LABELS[scope]}
                    </option>
                  ))}
                </SelectInput>
              )}
            </Field>
          </FieldRow>
          <FieldRow>
            <Field label="Fourchette, de" optional>
              {(control) => (
                <SelectInput
                  {...control}
                  value={draft.classMin}
                  onChange={(event) =>
                    change({ classMin: Number(event.target.value) })
                  }
                >
                  {rangeOptions}
                </SelectInput>
              )}
            </Field>
            <Field
              label="à"
              hint="Indicative : seule la classe compte dans les calculs."
              error={errors.classMax}
            >
              {(control) => (
                <SelectInput
                  {...control}
                  aria-label="Fourchette, à"
                  value={draft.classMax}
                  onChange={(event) =>
                    change({ classMax: Number(event.target.value) })
                  }
                >
                  {rangeOptions}
                </SelectInput>
              )}
            </Field>
          </FieldRow>
          <CheckField
            label="CPU variable"
            hint="Le plongeur choisit le CPU engagé quand il l’active. Le stockage ne change pas."
            checked={draft.variableCpu}
            onChange={(event) => change({ variableCpu: event.target.checked })}
          />
          {mode === 'create' ? null : (
            <Field
              label="Ce que cette version change"
              optional
              error={errors.changes}
            >
              {(control) => (
                <TextArea
                  {...control}
                  rows={3}
                  value={draft.changes}
                  onChange={(event) => change({ changes: event.target.value })}
                />
              )}
            </Field>
          )}
          <Field
            label="Description"
            optional
            hint="Ce que l’on voit dans la Matrice."
            error={errors.description}
          >
            {(control) => (
              <TextArea
                {...control}
                value={draft.description}
                onChange={(event) =>
                  change({ description: event.target.value })
                }
              />
            )}
          </Field>
          <Field
            label="Effet"
            optional
            hint="Ce qu’il fait, chiffres compris."
            error={errors.effect}
          >
            {(control) => (
              <TextArea
                {...control}
                value={draft.effect}
                onChange={(event) => change({ effect: event.target.value })}
              />
            )}
          </Field>
          <Field
            label="Mode d’emploi"
            optional
            hint="Comment l’activer, et les pièges à éviter."
            error={errors.usage}
          >
            {(control) => (
              <TextArea
                {...control}
                value={draft.usage}
                onChange={(event) => change({ usage: event.target.value })}
              />
            )}
          </Field>
          <CheckField
            label="Validé par le Compilateur"
            hint="Sans cela, le programme reste utilisable mais il est signalé."
            checked={draft.validated}
            onChange={(event) => change({ validated: event.target.checked })}
          />
        </Fields>
      </Panel>

      <FormActions isUnsaved={isUnsaved} error={submitProgram.error?.message}>
        <Button
          type="submit"
          variant="primary"
          isPending={submitProgram.isPending}
        >
          {submitProgram.isPending ? 'Enregistrement…' : SUBMIT[mode]}
        </Button>
        {program ? (
          <Link {...sheetIn(program)} className={buttonClass()}>
            Annuler
          </Link>
        ) : (
          <Link to={Routes.programs} className={buttonClass()}>
            Annuler
          </Link>
        )}
      </FormActions>
    </form>
  );
};
