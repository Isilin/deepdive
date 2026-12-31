import { useState, type FormEvent, type ReactNode } from 'react';

import {
  checkDiverDraft,
  parseUba,
  toDiverDraft,
  type DiverDraft,
  type DiverErrors,
} from '../model/diver.draft';
import { useSaveDiver, type DiverSheet } from '../services/diver.api';
import styles from './Diver.module.css';

import {
  Avatar,
  Button,
  Field,
  fieldsClass,
  FormActions,
  LeaveGuard,
  Note,
  Panel,
  SheetLink,
  TextInput,
} from '@/ui';
import { focusFirstError } from '@/utils/form';
import { isHttpsUrl } from '@/utils/text';
import { useUnsaved } from '@/utils/unsaved';
import { diverCpu } from '@server/feature/diver/diver.rules';

interface DiverFormProps {
  sheet: DiverSheet;
  isOwn: boolean;
  /** Where to go once it is saved. */
  next?: ReactNode;
}

/** What does not depend on a profile: the persona and the natural UBA. */
export const DiverForm = ({ sheet, isOwn, next }: DiverFormProps) => {
  const { diver, access } = sheet;
  const save = useSaveDiver(sheet.dreadcastId);
  const [draft, setDraft] = useState(() => toDiverDraft(diver ?? undefined));
  const [errors, setErrors] = useState<DiverErrors>({});
  const { isUnsaved, isDirty, touch, settle } = useUnsaved();

  const change = (part: Partial<DiverDraft>) => {
    touch();
    save.reset();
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
    const result = checkDiverDraft(draft, access.persona);
    if ('errors' in result) {
      setErrors(result.errors);
      focusFirstError(event.currentTarget);
      return;
    }
    save.mutate(result.payload, {
      onSuccess: settle,
    });
  };

  const naturalUba = parseUba(draft.naturalUba);

  return (
    <Panel title={diver ? 'Fiche' : 'Nouvelle fiche'}>
      <LeaveGuard isDirty={isDirty} />
      <form className={fieldsClass} noValidate onSubmit={submit}>
        {access.persona ? (
          <>
            <Field
              label="Persona"
              optional
              hint={
                isOwn
                  ? 'Votre nom dans la Matrice. Dans l’équipe, seul l’opérateur le voit, le temps d’une plongée.'
                  : 'Son nom dans la Matrice. Un secret : ne le répétez pas.'
              }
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
          </>
        ) : (
          <Note>
            Sa persona est secrète : vous la verrez, et pourrez la corriger,
            pendant la plongée.
          </Note>
        )}
        <Field
          label="UBA naturels"
          hint={
            <>
              Race et implants. L’équipement se note ensuite, dans un profil.
              CPU : {diverCpu({ naturalUba: naturalUba ?? 0 })}.{' '}
              <SheetLink glossary className={styles.words}>
                Voir le lexique
              </SheetLink>
            </>
          }
          error={errors.naturalUba}
        >
          {(control) => (
            <TextInput
              {...control}
              inputMode="numeric"
              placeholder="0"
              value={draft.naturalUba}
              onChange={(event) => change({ naturalUba: event.target.value })}
            />
          )}
        </Field>
        <FormActions isUnsaved={isUnsaved} error={save.error?.message}>
          <Button
            type="submit"
            variant="primary"
            isPending={save.isPending}
            isDone={save.isSuccess}
          >
            {save.isPending ? 'Enregistrement…' : 'Enregistrer la fiche'}
          </Button>
          <output className={styles.saved}>
            {save.isSuccess ? 'Fiche enregistrée.' : null}
          </output>
          {save.isSuccess ? next : null}
        </FormActions>
      </form>
    </Panel>
  );
};
