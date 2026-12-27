import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { crewsQuery } from '../services/crew.api';
import styles from './Crew.module.css';
import { CrewPreview } from './CrewPreview';

import { Button, Field, SelectInput } from '@/ui';

interface CrewLoaderProps {
  /** Dreadcast ids of those already in the dive. */
  present: ReadonlyArray<string>;
  onLoad: (crewId: string) => void;
  disabled?: boolean;
}

/** Adds a saved team to a dive. Nothing to show without one. */
export const CrewLoader = ({ present, onLoad, disabled }: CrewLoaderProps) => {
  const { data: crews = [] } = useQuery(crewsQuery);
  const [chosen, setChosen] = useState('');
  const crew = crews.find(({ id }) => id === chosen);
  if (crews.length === 0) {
    return null;
  }
  return (
    <div className={styles.inline}>
      <Field
        label="Charger une équipe type"
        hint="Ajoute ses plongeurs et leur donne ses postes. Les autres restent."
      >
        {(control) => (
          <span className={styles.pair}>
            <SelectInput
              {...control}
              value={chosen}
              onChange={(event) => setChosen(event.target.value)}
            >
              <option value="">Choisir</option>
              {crews.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </SelectInput>
            <Button
              disabled={disabled || !crew}
              onClick={() => {
                onLoad(chosen);
                setChosen('');
              }}
            >
              Charger
            </Button>
          </span>
        )}
      </Field>
      {crew ? <CrewPreview crew={crew} present={present} /> : null}
    </div>
  );
};
