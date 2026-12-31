import { useDiveStep, type DiveDetail } from '../services/dive.api';
import styles from './Outcome.module.css';

import { ChoiceGroup, ChoiceSelect, Field, Tag } from '@/ui';
import {
  DIVE_OUTCOME_LABELS,
  DIVE_OUTCOMES,
  type DiveOutcome,
} from '@server/feature/dive/dive.rules';

const UNKNOWN = 'Issue à préciser';

/** What tells one outcome from the next. */
const MEANINGS: Readonly<Record<DiveOutcome, string>> = {
  reussite: 'L’objectif est atteint.',
  partielle: 'Une partie de l’objectif est atteinte.',
  echec: 'L’équipe a tenté l’objectif et l’a manqué.',
  repli: 'L’équipe est sortie d’elle-même avant d’aboutir.',
  interrompue:
    'Une cause extérieure a coupé la plongée : une panne, une absence.',
  sans_objectif: 'Exploration ou entraînement : il n’y avait rien à atteindre.',
};

const TONES: Partial<Record<DiveOutcome, 'success' | 'warning' | 'danger'>> = {
  reussite: 'success',
  partielle: 'warning',
  echec: 'danger',
};

/** How a closed dive turned out. */
export const OutcomeTag = ({ outcome }: { outcome: DiveOutcome | null }) => (
  <Tag tone={outcome ? TONES[outcome] : undefined}>
    {outcome ? DIVE_OUTCOME_LABELS[outcome] : UNKNOWN}
  </Tag>
);

/** Asked while closing; nobody has to answer. */
export const OutcomeChoice = ({
  outcome,
  onChange,
}: {
  outcome: DiveOutcome | null;
  onChange: (outcome: DiveOutcome | null) => void;
}) => (
  <ChoiceGroup<DiveOutcome | ''>
    type="radio"
    legend="Issue de la plongée"
    options={[
      { value: '', label: 'À préciser' },
      ...DIVE_OUTCOMES.map((value) => ({
        value,
        label: DIVE_OUTCOME_LABELS[value],
      })),
    ]}
    selected={[outcome ?? '']}
    onToggle={(value) => onChange(value || null)}
    hint={
      outcome
        ? MEANINGS[outcome]
        : 'Facultatif : vous pourrez aussi la préciser dans le bilan.'
    }
  />
);

/** Corrected in place by those who run the dive. */
export const OutcomeSelect = ({
  dive,
}: {
  dive: Pick<DiveDetail, 'id' | 'outcome'>;
}) => {
  const step = useDiveStep(dive.id);
  const sent =
    step.isPending && step.variables.step === 'outcome' ? step.variables : dive;
  const { outcome } = sent;
  return (
    <div className={styles.outcome}>
      <Field
        label="Issue"
        hint={outcome ? MEANINGS[outcome] : undefined}
        error={step.error?.message}
      >
        {(control) => (
          <ChoiceSelect
            {...control}
            value={outcome ?? ''}
            onChoose={(chosen) =>
              step.mutate({
                step: 'outcome',
                outcome:
                  DIVE_OUTCOMES.find((value) => value === chosen) ?? null,
              })
            }
          >
            <option value="">À préciser</option>
            {DIVE_OUTCOMES.map((value) => (
              <option key={value} value={value}>
                {DIVE_OUTCOME_LABELS[value]}
              </option>
            ))}
          </ChoiceSelect>
        )}
      </Field>
    </div>
  );
};
