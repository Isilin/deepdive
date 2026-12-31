import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useId, useState, type ReactNode } from 'react';

import styles from './ProgramPicker.module.css';

import {
  formatClass,
  programsQuery,
  toRoman,
  type ProgramSummary,
} from '@/feature/program';
import {
  Announcement,
  Button,
  buttonClass,
  ListPanel,
  Note,
  QueryState,
  SelectInput,
  SheetLink,
  StatePanel,
  Switch,
  Tag,
  TextButton,
  TextInput,
} from '@/ui';
import { aimAt } from '@/utils/aim';
import { useLineFocus } from '@/utils/focus';
import Routes from '@/utils/routes';
import { matchesSearch } from '@/utils/text';
import type { ProgramLocation } from '@server/feature/dive/dive.rules';
import { PROGRAM_TYPES } from '@server/feature/program/program.rules';

const PLACES: ReadonlyArray<{ location: ProgramLocation; label: string }> = [
  { location: 'embarque', label: 'Embarquer' },
  { location: 'stocke', label: 'Stocker' },
];

interface ProgramPickerProps {
  /** Ids of the programs the diver can take along. */
  usable: UseQueryResult<ReadonlyArray<string>>;
  /** The reader is that diver. */
  isOwn: boolean;
  /** Where each program already taken along is. */
  loaded: ReadonlyMap<string, ProgramLocation>;
  /** Classes their implant still holds; null: unknown, or it does not matter. */
  room: number | null;
  /** During the dive, a diver only adds beside their implant. */
  places?: ReadonlyArray<ProgramLocation>;
  isBusy: (programId: string) => boolean;
  onLoad: (program: ProgramSummary, location: ProgramLocation) => void;
  /** Takes it back, on its own line. */
  onRemove: (programId: string) => void;
  /** During the dive, the implant is the operator's. */
  canRemove?: (location: ProgramLocation) => boolean;
  /** "Retirer", or more when the program runs. */
  removalLabel?: (programId: string) => string;
  /** During the dive, going from one place to the other is a swap. */
  canMove?: boolean;
  /**
   * What the program under the pointer would take of the implant, 0 once it
   * has left: for the gauge to show.
   */
  onAim?: (cost: number) => void;
  /** Its name opens its sheet, beside the page; otherwise, its whole effect. */
  hasSheets?: boolean;
  /** What stays in sight with the filters where nothing is beside them. */
  status?: ReactNode;
  /** Between the filters and the programs. */
  children?: ReactNode;
}

/** The programs a diver can take along: theirs, and the shared catalogue. */
export const ProgramPicker = ({ usable, ...picker }: ProgramPickerProps) => {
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
  room,
  places = ['embarque', 'stocke'],
  isBusy,
  onLoad,
  onRemove,
  canRemove = () => true,
  removalLabel = () => 'Retirer',
  canMove = true,
  onAim,
  hasSheets = true,
  status,
  children,
}: Omit<ProgramPickerProps, 'usable'> & {
  programs: ReadonlyArray<ProgramSummary>;
}) => {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [cost, setCost] = useState('');
  const [isFitting, setIsFitting] = useState(false);
  const fittingId = useId();
  const list = useLineFocus<HTMLElement>();
  /** The last one taken along from here. */
  const [taken, setTaken] = useState<ProgramSummary | null>(null);
  const takenTo = taken && loaded.get(taken.id);
  /** Whose effect is read whole. */
  const [unfolded, setUnfolded] = useState<string | null>(null);

  const matching = programs.filter(
    (program) =>
      (type === '' || program.type === type) &&
      (cost === '' || program.class === Number(cost)) &&
      // One already taken stays in sight: its room is counted.
      (!isFitting ||
        room === null ||
        program.class <= room ||
        loaded.has(program.id)) &&
      matchesSearch(search, [
        program.name,
        program.type,
        program.description,
        program.effect,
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
    setCost('');
    setIsFitting(false);
  };

  return (
    <section
      className={styles.catalogue}
      aria-label="Catalogue"
      data-lines=""
      tabIndex={-1}
      ref={list}
    >
      <search className={styles.search}>
        <div className={styles.filters}>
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
          {status}
        </div>
        <div className={styles.more}>
          <SelectInput
            aria-label="Classe"
            value={cost}
            onChange={(event) => setCost(event.target.value)}
          >
            <option value="">Toutes classes</option>
            {[...new Set(programs.map((program) => program.class))]
              .sort((a, b) => a - b)
              .map((value) => (
                <option key={value} value={value}>
                  Classe {toRoman(value)}
                </option>
              ))}
          </SelectInput>
          {room === null ? null : (
            <label className={styles.fitting} htmlFor={fittingId}>
              <Switch
                id={fittingId}
                checked={isFitting}
                onChange={({ target }) => setIsFitting(target.checked)}
              />
              Tient dans ce qui reste ({Math.max(0, room)})
            </label>
          )}
        </div>
      </search>
      <Announcement>
        {taken && takenTo
          ? `${taken.name} est ${takenTo === 'embarque' ? 'embarqué' : 'stocké'}.`
          : null}
      </Announcement>
      {children}
      {isOwn ? null : (
        <Note className={styles.note}>
          Ses programmes personnels n’apparaissent que si leur auteur vous les a
          donnés aussi. Sinon, c’est au plongeur de les ajouter.
        </Note>
      )}
      {programs.length === 0 ? (
        <StatePanel
          title="Aucun programme à emporter"
          actions={
            // Not from a dialog: the page under it would be left.
            hasSheets && isOwn ? (
              <Link to={Routes.newProgram} className={buttonClass()}>
                Créer un programme
              </Link>
            ) : null
          }
        >
          <p>
            Ni le catalogue libre ni les programmes personnels n’en comptent
            encore.
          </p>
        </StatePanel>
      ) : shown.length === 0 ? (
        <StatePanel
          title="Aucun programme ne répond"
          actions={<Button onClick={clear}>Effacer les filtres</Button>}
        >
          <p>Élargissez la recherche ou retirez un filtre.</p>
        </StatePanel>
      ) : (
        <ListPanel className={styles.list}>
          {shown.map((program) => {
            const location = loaded.get(program.id);
            // Many authors only described what one sees.
            const effect = program.effect || program.description;
            return (
              <li key={program.id}>
                <span className={styles.program}>
                  <span className={styles.name}>
                    {hasSheets ? (
                      <SheetLink program={program.id}>{program.name}</SheetLink>
                    ) : effect ? (
                      <button
                        type="button"
                        aria-expanded={unfolded === program.id}
                        onClick={() =>
                          setUnfolded(
                            unfolded === program.id ? null : program.id,
                          )
                        }
                      >
                        {program.name}
                      </button>
                    ) : (
                      <b>{program.name}</b>
                    )}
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
                  {effect ? (
                    <span
                      className={styles.effect}
                      data-whole={unfolded === program.id}
                    >
                      {effect}
                    </span>
                  ) : null}
                </span>
                <span className={styles.end}>
                  {location ? (
                    <span
                      className={
                        taken?.id === program.id ? styles.taken : undefined
                      }
                    >
                      <Tag tone="success">
                        {location === 'embarque' ? 'Embarqué' : 'Stocké'}
                      </Tag>
                    </span>
                  ) : null}
                  <span className={styles.actions}>
                    {PLACES.filter(
                      (place) =>
                        places.includes(place.location) &&
                        (!location || (canMove && place.location !== location)),
                    ).map((place) => (
                      <TextButton
                        key={place.location}
                        data-act={place.location}
                        aria-label={`${place.label} ${program.name}`}
                        disabled={isBusy(program.id)}
                        {...(place.location === 'embarque'
                          ? aimAt(program.class, onAim)
                          : undefined)}
                        onClick={() => {
                          onAim?.(0);
                          setTaken(program);
                          onLoad(program, place.location);
                        }}
                      >
                        {place.label}
                      </TextButton>
                    ))}
                    {location && canRemove(location) ? (
                      <TextButton
                        data-act="remove"
                        aria-label={`${removalLabel(program.id)} ${program.name}`}
                        disabled={isBusy(program.id)}
                        onClick={() => {
                          setTaken(null);
                          onRemove(program.id);
                        }}
                      >
                        {removalLabel(program.id)}
                      </TextButton>
                    ) : null}
                  </span>
                </span>
              </li>
            );
          })}
        </ListPanel>
      )}
    </section>
  );
};
