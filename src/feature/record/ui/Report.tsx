import { useEffect, useRef, useState, type FormEvent } from 'react';

import styles from './Report.module.css';

import { useDiveStep, type DiveDetail } from '@/feature/dive';
import {
  Announcement,
  Button,
  ConfirmDialog,
  Field,
  FormActions,
  LeaveGuard,
  Note,
  Panel,
  TextArea,
  TextButton,
} from '@/ui';
import { focusFirstError } from '@/utils/form';
import { REPORT_MAX } from '@server/feature/dive/dive.rules';

const TITLE = 'Compte rendu';

/** The report as it is read. */
export const ReportPanel = ({ report }: { report: string }) => (
  <Panel title={TITLE}>
    {report ? (
      <p className={styles.text}>{report}</p>
    ) : (
      <Note className={styles.empty}>Pas de compte rendu pour l’instant.</Note>
    )}
  </Panel>
);

/** The report, which those who run the dive write in place. */
export const ReportEditor = ({ dive }: { dive: DiveDetail }) => {
  const [isWriting, setIsWriting] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const hasWritten = useRef(false);

  // The form gone, back to the button that opened it.
  useEffect(() => {
    if (isWriting) {
      hasWritten.current = true;
    } else if (hasWritten.current) {
      opener.current?.focus();
    }
  }, [isWriting]);

  const write = () => {
    setIsSaved(false);
    setIsWriting(true);
  };
  return (
    <>
      <Announcement>{isSaved ? 'Compte rendu enregistré.' : null}</Announcement>
      {isWriting ? (
        <ReportForm
          dive={dive}
          onDone={(saved) => {
            setIsSaved(saved);
            setIsWriting(false);
          }}
        />
      ) : (
        <Panel
          title={TITLE}
          action={
            dive.report ? (
              <TextButton ref={opener} onClick={write}>
                Modifier
              </TextButton>
            ) : null
          }
        >
          {dive.report ? (
            <p className={styles.text}>{dive.report}</p>
          ) : (
            <>
              <Note className={styles.empty}>
                Notez à chaud ce que l’équipe a ramené, ce qu’elle a perdu et ce
                qu’elle fera autrement.
              </Note>
              <Button
                ref={opener}
                variant="primary"
                className={styles.write}
                onClick={write}
              >
                Rédiger le compte rendu
              </Button>
            </>
          )}
        </Panel>
      )}
    </>
  );
};

const ReportForm = ({
  dive,
  onDone,
}: {
  dive: DiveDetail;
  onDone: (isSaved: boolean) => void;
}) => {
  const save = useDiveStep(dive.id);
  // Read once: see DiveForm.
  const [opened] = useState({ text: dive.report, updatedAt: dive.updatedAt });
  const [text, setText] = useState(opened.text);
  const [error, setError] = useState<string>();
  const [isLeaving, setIsLeaving] = useState(false);
  const isSaved = useRef(false);
  const isDirty = text !== opened.text;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const report = text.trim();
    if (report.length > REPORT_MAX) {
      setError(`Raccourcissez : ${REPORT_MAX} caractères au plus.`);
      focusFirstError(event.currentTarget);
      return;
    }
    save.mutate(
      { step: 'report', payload: { report, updatedAt: opened.updatedAt } },
      {
        onSuccess: () => {
          isSaved.current = true;
          onDone(true);
        },
      },
    );
  };

  return (
    <Panel title={TITLE}>
      <LeaveGuard isDirty={() => isDirty && !isSaved.current} />
      <form className={styles.form} noValidate onSubmit={submit}>
        <Field
          label="Ce qu’il faut retenir"
          hint="Toute l’équipe le lit, et quiconque a le lien de partage."
          error={error}
        >
          {(control) => (
            <TextArea
              {...control}
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- the player just asked to write
              autoFocus
              rows={12}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setError(undefined);
              }}
            />
          )}
        </Field>
        <FormActions error={save.error?.message}>
          <Button type="submit" variant="primary" isPending={save.isPending}>
            {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
          <Button
            disabled={save.isPending}
            onClick={() => (isDirty ? setIsLeaving(true) : onDone(false))}
          >
            Annuler
          </Button>
        </FormActions>
      </form>
      <ConfirmDialog
        open={isLeaving}
        onOpenChange={setIsLeaving}
        title="Abandonner vos modifications ?"
        confirmLabel="Abandonner"
        isDestructive
        pendingLabel="Abandonner"
        cancelLabel="Continuer à écrire"
        onConfirm={() => onDone(false)}
      >
        <p>Le compte rendu redevient celui d’avant.</p>
      </ConfirmDialog>
    </Panel>
  );
};
