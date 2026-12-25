import { Link } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';

import { checkCrewName, toCrewPayload } from '../model/crew.draft';
import { useSaveCrew, type CrewPayload } from '../services/crew.api';
import styles from './Crew.module.css';

import { Button, Field, TextInput } from '@/ui';
import Routes from '@/utils/routes';

/** Keeps the team of a dive, places included, for the next ones. */
export const CrewSaver = ({
  members,
}: {
  members: ReadonlyArray<CrewPayload['members'][number]>;
}) => {
  const save = useSaveCrew();
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = checkCrewName(name);
    setError(found);
    if (!found) {
      save.mutate(
        { payload: toCrewPayload({ name, members }) },
        { onSuccess: () => setName('') },
      );
    }
  };

  return (
    <form className={styles.inline} noValidate onSubmit={submit}>
      <Field
        label="Garder comme équipe type"
        hint="Pour vous seul, avec les postes d’aujourd’hui."
        error={error ?? save.error?.message}
      >
        {(control) => (
          <span className={styles.pair}>
            <TextInput
              {...control}
              placeholder="Nom de l’équipe"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(undefined);
              }}
            />
            <Button type="submit" disabled={save.isPending}>
              Garder
            </Button>
          </span>
        )}
      </Field>
      <output className={styles.saved}>
        {save.data && name === '' ? (
          <>
            {save.data.name} est gardée dans vos{' '}
            <Link to={Routes.crews}>équipes types</Link>.
          </>
        ) : null}
      </output>
    </form>
  );
};
