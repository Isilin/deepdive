import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { usableProgramsQuery } from '../services/dive.api';
import styles from './ProgramPicker.module.css';

import {
  formatClass,
  programsQuery,
  type ProgramSummary,
} from '@/feature/program';
import {
  Button,
  QueryState,
  SelectInput,
  StatePanel,
  Tag,
  TextButton,
  TextInput,
} from '@/ui';
import { matchesSearch } from '@/utils/text';
import type { ProgramLocation } from '@server/feature/dive/dive.rules';
import { PROGRAM_TYPES } from '@server/feature/program/program.rules';

const PLACES: ReadonlyArray<{ location: ProgramLocation; label: string }> = [
  { location: 'embarque', label: 'Embarquer' },
  { location: 'stocke', label: 'Stocker' },
];

interface ProgramPickerProps {
  diveId: string;
  /** The diver who takes the programs along. */
  dreadcastId: string;
  isOwn: boolean;
  /** Where each program already taken along is. */
  loaded: ReadonlyMap<string, ProgramLocation>;
  /** During the dive, a diver only adds beside their implant. */
  places?: ReadonlyArray<ProgramLocation>;
  isBusy: (programId: string) => boolean;
  onLoad: (program: ProgramSummary, location: ProgramLocation) => void;
  /** Between the filters and the programs. */
  children?: ReactNode;
}

/** The programs a diver can take along: theirs, and the shared catalogue. */
export const ProgramPicker = ({
  diveId,
  dreadcastId,
  ...picker
}: ProgramPickerProps) => {
  const usable = useQuery(usableProgramsQuery(diveId, dreadcastId));
  const programs = useQuery(programsQuery);
  return (
    <QueryState query={usable} loading="Lecture du catalogue…">
      {(ids) => (
        <QueryState query={programs} loading="Lecture du catalogue…">
          {(all) => {
            const known = new Set(ids);
            return (
              <Catalogue
                {...picker}
                programs={all.filter(({ id }) => known.has(id))}
              />
            );
          }}
        </QueryState>
      )}
    </QueryState>
  );
};

const Catalogue = ({
  programs,
  isOwn,
  loaded,
  places = ['embarque', 'stocke'],
  isBusy,
  onLoad,
  children,
}: Omit<ProgramPickerProps, 'diveId' | 'dreadcastId'> & {
  programs: ReadonlyArray<ProgramSummary>;
}) => {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');

  const matching = programs.filter(
    (program) =>
      (type === '' || program.type === type) &&
      matchesSearch(search, [
        program.name,
        program.type,
        program.description,
        ...program.authors.map(({ name }) => name),
      ]),
  );
  // One's own programs first: the shared catalogue is long.
  const isPersonal = ({ relation }: ProgramSummary) =>
    isOwn && relation !== null;
  const shown = [
    ...matching.filter(isPersonal),
    ...matching.filter((program) => !isPersonal(program)),
  ];
  const clear = () => {
    setSearch('');
    setType('');
  };

  return (
    <section className={styles.catalogue} aria-label="Catalogue">
      <search className={styles.filters}>
        <TextInput
          type="search"
          aria-label="Chercher un programme"
          placeholder="Nom, effet, auteur"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <SelectInput
          aria-label="Type"
          value={type}
          onChange={(event) => setType(event.target.value)}
        >
          <option value="">Tous types</option>
          {PROGRAM_TYPES.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </SelectInput>
      </search>
      {children}
      {isOwn ? null : (
        <p className={styles.note}>
          Ses programmes personnels n’apparaissent que si leur auteur vous les a
          donnés aussi. Sinon, c’est au plongeur de les ajouter.
        </p>
      )}
      {shown.length === 0 ? (
        <StatePanel
          title="Aucun programme ne répond"
          actions={<Button onClick={clear}>Effacer les filtres</Button>}
        >
          <p>Élargissez la recherche ou retirez un filtre.</p>
        </StatePanel>
      ) : (
        <ul className={styles.list}>
          {shown.map((program) => {
            const location = loaded.get(program.id);
            return (
              <li key={program.id}>
                <span className={styles.program}>
                  <span className={styles.name}>
                    <b>{program.name}</b>
                    <span className={styles.kind}>{program.versionLabel}</span>
                    {program.validated ? null : (
                      <Tag tone="warning">Non validé</Tag>
                    )}
                    {isPersonal(program) ? (
                      <Tag>
                        {program.relation === 'given' ? 'Donné' : 'À vous'}
                      </Tag>
                    ) : null}
                  </span>
                  <span className={styles.kind}>
                    {program.type}, classe {formatClass(program)}
                    {program.classMin === null
                      ? ''
                      : `, coûte ${program.class}`}
                    {program.authors.length > 0
                      ? `, par ${program.authors.map(({ name }) => name).join(' et ')}`
                      : ''}
                  </span>
                </span>
                {location ? (
                  <Tag tone="success">
                    {location === 'embarque' ? 'Embarqué' : 'Stocké'}
                  </Tag>
                ) : (
                  <span className={styles.actions}>
                    {PLACES.filter((place) =>
                      places.includes(place.location),
                    ).map((place) => (
                      <TextButton
                        key={place.location}
                        aria-label={`${place.label} ${program.name}`}
                        disabled={isBusy(program.id)}
                        onClick={() => onLoad(program, place.location)}
                      >
                        {place.label}
                      </TextButton>
                    ))}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
