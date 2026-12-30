import { Link } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';

import { checkCrewName, toCrewPayload } from '../model/crew.draft';
import { useSaveCrew, type CrewPayload } from '../services/crew.api';
import styles from './Crew.module.css';

import { Button, Field, TextInput } from '@/ui';
import Routes from '@/utils/routes';

/** Makes a team of those of a dive, places included. */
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
        label="En faire une équipe"
        hint="Avec les postes d’aujourd’hui. Chacun est invité, puis entre dans vos plongées sans autre demande."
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
            <Button type="submit" isPending={save.isPending}>
              Créer
            </Button>
          </span>
        )}
      </Field>
      <output className={styles.saved}>
        {save.data && name === '' ? (
          <>
            {save.data.name} est dans vos <Link to={Routes.crews}>équipes</Link>
            .
          </>
        ) : null}
      </output>
    </form>
  );
};
