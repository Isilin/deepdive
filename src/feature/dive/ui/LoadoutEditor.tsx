import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { capacityOf } from '../model/dive.team';
import {
  usableProgramsQuery,
  useChangeDive,
  type DiveDetail,
  type DiveMember,
} from '../services/dive.api';
import { Loadout } from './Loadout';
import styles from './LoadoutEditor.module.css';

import {
  formatClass,
  programsQuery,
  type ProgramSummary,
} from '@/feature/program';
import {
  Button,
  Columns,
  Gauge,
  Panel,
  QueryState,
  SelectInput,
  StatePanel,
  Tag,
  TextButton,
  TextInput,
} from '@/ui';
import { matchesSearch } from '@/utils/text';
import { PROGRAM_TYPES } from '@server/feature/program/program.rules';

interface LoadoutEditorProps {
  dive: DiveDetail;
  member: DiveMember;
  isOwn: boolean;
}

/** The catalogue of a diver beside what they already take along. */
export const LoadoutEditor = ({ dive, member, isOwn }: LoadoutEditorProps) => {
  const usable = useQuery(usableProgramsQuery(dive.id, member.dreadcastId));
  const programs = useQuery(programsQuery);

  return (
    <Columns
      asideFirst
      aside={
        <div className={styles.implant}>
          <Panel title="Chargement">
            <Loadout diveId={dive.id} member={member} canLoad />
          </Panel>
        </div>
      }
    >
      <QueryState query={usable} loading="Lecture du catalogue…">
        {(ids) => (
          <QueryState query={programs} loading="Lecture du catalogue…">
            {(all) => {
              const known = new Set(ids);
              return (
                <Catalogue
                  diveId={dive.id}
                  member={member}
                  isOwn={isOwn}
                  programs={all.filter(({ id }) => known.has(id))}
                />
              );
            }}
          </QueryState>
        )}
      </QueryState>
    </Columns>
  );
};

const Catalogue = ({
  diveId,
  member,
  isOwn,
  programs,
}: {
  diveId: string;
  member: DiveMember;
  isOwn: boolean;
  programs: ReadonlyArray<ProgramSummary>;
}) => {
  const change = useChangeDive(diveId);
  const { used, storage } = capacityOf(member);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const loaded = new Map(
    member.programs.map(({ id, location }) => [id, location]),
  );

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
      <div className={styles.gauge}>
        <Gauge label="Stockage" used={used} max={storage} />
      </div>
      {isOwn ? null : (
        <p className={styles.note}>
          Ses programmes personnels n’apparaissent que si leur auteur vous les a
          donnés aussi. Sinon, c’est au plongeur de les ajouter.
        </p>
      )}
      {change.error ? (
        <p className={styles.error} role="alert">
          {change.error.message}
        </p>
      ) : null}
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
            const isBusy =
              change.isPending &&
              'programId' in change.variables &&
              change.variables.programId === program.id;
            const load = (to: 'embarque' | 'stocke') =>
              change.mutate({
                action: 'load',
                dreadcastId: member.dreadcastId,
                programId: program.id,
                location: to,
              });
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
                    <TextButton
                      aria-label={`Embarquer ${program.name}`}
                      disabled={isBusy}
                      onClick={() => load('embarque')}
                    >
                      Embarquer
                    </TextButton>
                    <TextButton
                      aria-label={`Stocker ${program.name}`}
                      disabled={isBusy}
                      onClick={() => load('stocke')}
                    >
                      Stocker
                    </TextButton>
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
