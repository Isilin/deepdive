import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import { formatClass, formatCost, formatDate } from '../model/program.format';
import { programQuery, type ProgramDetail } from '../services/program.api';
import { ProgramMissing } from './ProgramPage';
import { ProgramSharing } from './ProgramSharing';
import styles from './ProgramSheet.module.css';

import {
  buttonClass,
  Facts,
  Note,
  Panel,
  QueryState,
  Sheet,
  SheetLink,
  Stack,
  Tag,
} from '@/ui';
import Routes from '@/utils/routes';
import { PROGRAM_SCOPE_LABELS } from '@server/feature/program/program.rules';

type Version = ProgramDetail['versions'][number];

const Compiler = ({ validated }: { validated: boolean }) => (
  <Tag tone={validated ? 'success' : 'warning'}>
    {validated ? 'Validé' : 'Non validé'}
  </Tag>
);

const versionFacts = (version: Version) => [
  { label: 'Classe', value: formatClass(version) },
  { label: 'Stockage', value: formatCost(version.class) },
  {
    label: 'CPU',
    value: version.variableCpu
      ? 'Choisi à l’activation'
      : formatCost(version.class),
  },
  {
    label: 'Portée',
    value: version.scope ? PROGRAM_SCOPE_LABELS[version.scope] : 'Non précisée',
  },
  {
    label: 'Compilateur',
    value: <Compiler validated={version.validated} />,
  },
];

const Texts = ({ version }: { version: Version }) => {
  const texts = [
    { title: 'Description', text: version.description },
    { title: 'Effet', text: version.effect },
    { title: 'Mode d’emploi', text: version.usage },
  ].filter(({ text }) => text !== '');

  return texts.length === 0 ? (
    <Note>L’auteur n’a encore rien décrit.</Note>
  ) : (
    <div className={styles.texts}>
      {texts.map(({ title, text }) => (
        <div key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
        </div>
      ))}
    </div>
  );
};

const Illustration = ({ program }: { program: ProgramDetail }) => {
  const [failed, setFailed] = useState(false);
  return program.imageUrl && !failed ? (
    <img
      className={styles.image}
      src={program.imageUrl}
      alt={`Illustration de ${program.name}`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  ) : null;
};

/** The sheet of a program, in the side panel. */
export const ProgramSheet = ({ id }: { id: string }) => {
  const query = useQuery(programQuery(id));
  const program = query.data;
  return (
    <Sheet
      title={program?.name ?? 'Programme'}
      subtitle={
        program
          ? `${program.type}, classe ${formatClass(program)}, ${program.versionLabel}`
          : null
      }
      actions={
        program?.canEdit ? (
          <>
            <Link
              to={Routes.editProgram}
              params={{ id }}
              className={buttonClass()}
            >
              Corriger
            </Link>
            <Link
              to={Routes.newVersion}
              params={{ id }}
              className={buttonClass('primary')}
            >
              Nouvelle version
            </Link>
          </>
        ) : null
      }
    >
      <QueryState query={query} loading="Lecture du programme…">
        {(known) => (known ? <Details program={known} /> : <ProgramMissing />)}
      </QueryState>
    </Sheet>
  );
};

/** Everything about a program, its versions and who can use it. */
const Details = ({ program }: { program: ProgramDetail }) => {
  const [current, ...previous] = program.versions;
  if (!current) {
    return null;
  }

  return (
    <Stack>
      {/* In the middle of a dive, that is the question. */}
      <Panel title="Ce qu’il fait">
        <Texts version={current} />
        <Illustration key={program.imageUrl} program={program} />
      </Panel>
      <Panel title="Caractéristiques">
        <Facts
          items={[
            { label: 'Type', value: program.type },
            ...versionFacts(current),
            {
              label: program.authors.length > 1 ? 'Auteurs' : 'Auteur',
              value: <Authors program={program} />,
            },
            ...(program.sourceUrl
              ? [
                  {
                    label: 'Source',
                    value: (
                      <a
                        href={program.sourceUrl}
                        target="_blank"
                        rel="noreferrer nofollow"
                      >
                        {new URL(program.sourceUrl).hostname}
                      </a>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Panel>
      <Panel title="Versions">
        <ol className={styles.versions}>
          <li>
            <p className={styles.version}>
              <b>{current.label}</b> version courante, publiée le{' '}
              {formatDate(current.createdAt)}
            </p>
            {current.changes ? (
              <p className={styles.changes}>{current.changes}</p>
            ) : null}
          </li>
          {previous.map((version) => (
            <li key={version.number}>
              <details>
                <summary className={styles.version}>
                  <b>{version.label}</b> du {formatDate(version.createdAt)}
                </summary>
                <div className={styles.old}>
                  {version.changes ? (
                    <p className={styles.changes}>{version.changes}</p>
                  ) : null}
                  <Texts version={version} />
                  <Facts items={versionFacts(version)} />
                </div>
              </details>
            </li>
          ))}
        </ol>
      </Panel>
      {program.canEdit ? <ProgramSharing program={program} /> : null}
    </Stack>
  );
};

const Authors = ({ program }: { program: ProgramDetail }) => (
  <span className={styles.authors}>
    {program.authors.map(({ name, dreadcastId }) => (
      <span key={dreadcastId ?? name}>
        {dreadcastId ? <SheetLink diver={dreadcastId}>{name}</SheetLink> : name}
      </span>
    ))}
  </span>
);
