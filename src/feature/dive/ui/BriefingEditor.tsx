import { useState, type FormEvent } from 'react';

import {
  checkDiveDraft,
  toDiveDraft,
  type DiveDraft,
  type DiveErrors,
} from '../model/dive.draft';
import { useSaveDive, type DiveDetail } from '../services/dive.api';
import { BriefingFields } from './BriefingFields';

import { Button, fieldsClass, FormActions } from '@/ui';
import { focusFirstError } from '@/utils/form';

interface BriefingEditorProps {
  dive: DiveDetail;
  onChange: () => void;
  onSaved: () => void;
}

/** The objective and the briefing alone: the dive under way stays in sight. */
export const BriefingEditor = ({
  dive,
  onChange,
  onSaved,
}: BriefingEditorProps) => {
  const save = useSaveDive();
  // Read once, as in DiveForm.
  const [opened] = useState(dive);
  const [draft, setDraft] = useState(() => toDiveDraft(opened));
  const [errors, setErrors] = useState<DiveErrors>({});

  const change = (part: Partial<DiveDraft>) => {
    setDraft((current) => ({ ...current, ...part }));
    setErrors({});
    onChange();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = checkDiveDraft(draft);
    if ('errors' in result) {
      setErrors(result.errors);
      focusFirstError(event.currentTarget);
      return;
    }
    const { id, scheduledAt, updatedAt } = opened;
    save.mutate(
      { id, payload: { ...result.payload, scheduledAt, updatedAt } },
      { onSuccess: onSaved },
    );
  };

  return (
    <form className={fieldsClass} noValidate onSubmit={submit}>
      <BriefingFields draft={draft} errors={errors} onChange={change} />
      <FormActions error={save.error?.message}>
        <Button type="submit" variant="primary" isPending={save.isPending}>
          {save.isPending ? 'Enregistrement…' : 'Enregistrer le briefing'}
        </Button>
      </FormActions>
    </form>
  );
};
