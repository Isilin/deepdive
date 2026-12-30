import type { DiveDraft, DiveErrors } from '../model/dive.draft';

import { Field, TextArea, TextInput } from '@/ui';

interface BriefingFieldsProps {
  draft: Pick<DiveDraft, 'objective' | 'briefing'>;
  errors: Pick<DiveErrors, 'objective' | 'briefing'>;
  onChange: (part: Partial<DiveDraft>) => void;
}

/** What the team reads before diving, and during the dive. */
export const BriefingFields = ({
  draft,
  errors,
  onChange,
}: BriefingFieldsProps) => (
  <>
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
          onChange={(event) => onChange({ objective: event.target.value })}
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
          onChange={(event) => onChange({ briefing: event.target.value })}
        />
      )}
    </Field>
  </>
);
