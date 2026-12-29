import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';

import {
  authorNames,
  countFilters,
  DEFAULT_PROGRAM_SORT,
  filterPrograms,
  isFiltered,
  programsInView,
  sortPrograms,
  type ProgramFilters,
} from '../model/program.filters';
import { toRoman } from '../model/program.format';
import { programsQuery, type ProgramSummary } from '../services/program.api';
import styles from './ProgramCatalogue.module.css';
import { ProgramList } from './ProgramList';

import { useAuthUser } from '@/feature/auth';
import {
  Button,
  buttonClass,
  QueryState,
  SelectInput,
  StatePanel,
  TextInput,
  ViewNav,
} from '@/ui';
import Routes from '@/utils/routes';
import {
  PROGRAM_SCOPE_LABELS,
  PROGRAM_SCOPES,
  PROGRAM_TYPES,
} from '@server/feature/program/program.rules';

interface ProgramCatalogueProps {
  filters: ProgramFilters;
  onChange: (filters: ProgramFilters) => void;
}

export const ProgramCatalogue = (props: ProgramCatalogueProps) => {
  const query = useQuery(programsQuery);
  const user = useAuthUser();
  const { vue } = props.filters;
  return (
    <>
      <ViewNav
        label="Catalogues"
        views={[
          { label: 'Catalogue libre', to: Routes.programs, isCurrent: !vue },
          {
            label: 'Mes programmes',
            to: Routes.programs,
            search: { vue: 'miens' },
            isCurrent: vue === 'miens',
          },
          ...(user?.role === 'admin'
            ? [
                {
                  label: 'Programmes des autres',
                  to: Routes.programs,
                  search: { vue: 'autres' as const },
                  isCurrent: vue === 'autres',
                },
              ]
            : []),
        ]}
      />
      <QueryState query={query} loading="Lecture du catalogue…">
        {(programs) => (
          <View programs={programsInView(programs, props.filters)} {...props} />
        )}
      </QueryState>
    </>
  );
};

/**
 * The address follows a moment later: the field keeps its own text, or the
 * caret would jump to the end when correcting a word in the middle.
 */
const SearchInput = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => {
  const [text, setText] = useState(value);
  const input = useRef<HTMLInputElement>(null);

  // Changed from elsewhere: filters cleared, back in the history. While the
  // player types, their text wins.
  useEffect(() => {
    if (value === '' || document.activeElement !== input.current) {
      setText(value);
    }
  }, [value]);

  return (
    <TextInput
      ref={input}
      type="search"
      aria-label="Chercher un programme"
      placeholder="Nom, effet, auteur"
      value={text}
      onChange={(event) => {
        setText(event.target.value);
        onChange(event.target.value);
      }}
    />
  );
};

const View = ({
  programs,
  filters,
  onChange,
}: ProgramCatalogueProps & { programs: ReadonlyArray<ProgramSummary> }) => {
  // On a phone only: a wide screen always shows them.
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  if (programs.length === 0) {
    return <EmptyView isOwn={filters.vue === 'miens'} />;
  }

  const shown = filterPrograms(programs, filters);
  const clear = () => onChange({ vue: filters.vue, tri: filters.tri });
  const count = countFilters(filters);

  return (
    <>
      <search className={styles.filters}>
        <SearchInput
          value={filters.q ?? ''}
          onChange={(q) => onChange({ ...filters, q: q || undefined })}
        />
        <Button
          className={styles.toggle}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen(!isOpen)}
        >
          {count > 0 ? `Filtres (${count})` : 'Filtres'}
        </Button>
        <div id={panelId} className={styles.more} data-open={isOpen}>
          <SelectInput
            aria-label="Type"
            value={filters.type ?? ''}
            onChange={(event) =>
              onChange({
                ...filters,
                type: PROGRAM_TYPES.find((type) => type === event.target.value),
              })
            }
          >
            <option value="">Tous types</option>
            {PROGRAM_TYPES.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </SelectInput>
          <SelectInput
            aria-label="Classe"
            value={filters.classe ?? ''}
            onChange={(event) =>
              onChange({
                ...filters,
                classe: Number(event.target.value) || undefined,
              })
            }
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
          <SelectInput
            aria-label="Portée"
            value={filters.portee ?? ''}
            onChange={(event) =>
              onChange({
                ...filters,
                portee: PROGRAM_SCOPES.find(
                  (scope) => scope === event.target.value,
                ),
              })
            }
          >
            <option value="">Toutes portées</option>
            {PROGRAM_SCOPES.map((scope) => (
              <option key={scope} value={scope}>
                {PROGRAM_SCOPE_LABELS[scope]}
              </option>
            ))}
          </SelectInput>
          <SelectInput
            aria-label="Auteur"
            value={filters.auteur ?? ''}
            onChange={(event) =>
              onChange({ ...filters, auteur: event.target.value || undefined })
            }
          >
            <option value="">Tous auteurs</option>
            {authorNames(programs).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </SelectInput>
        </div>
      </search>
      <p className={styles.count}>
        <output>
          {shown.length} {shown.length > 1 ? 'programmes' : 'programme'}
        </output>
        {isFiltered(filters) && shown.length > 0 ? (
          <button type="button" className={styles.clear} onClick={clear}>
            Effacer les filtres
          </button>
        ) : null}
      </p>
      {shown.length > 0 ? (
        <ProgramList
          programs={sortPrograms(shown, filters.tri)}
          sort={filters.tri ?? DEFAULT_PROGRAM_SORT}
          onSort={(tri) => onChange({ ...filters, tri })}
        />
      ) : (
        <StatePanel
          title="Aucun programme ne répond"
          actions={<Button onClick={clear}>Effacer les filtres</Button>}
        >
          <p>Élargissez la recherche ou retirez un filtre.</p>
        </StatePanel>
      )}
    </>
  );
};

const EmptyView = ({ isOwn }: { isOwn: boolean }) => (
  <StatePanel
    title={isOwn ? 'Aucun programme à vous' : 'Catalogue vide'}
    actions={
      <Link to={Routes.newProgram} className={buttonClass('primary')}>
        Créer un programme
      </Link>
    }
  >
    {isOwn ? (
      <p>
        Ici se rangent les programmes que vous écrivez et ceux que d’autres
        plongeurs vous donnent.
      </p>
    ) : (
      <p>Personne n’a encore versé de programme au catalogue libre.</p>
    )}
  </StatePanel>
);
