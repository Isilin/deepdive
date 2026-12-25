import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import { formatClass, formatCost, formatDate } from '../model/program.format';
import type { ProgramDetail } from '../services/program.api';
import { ProgramSharing } from './ProgramSharing';
import styles from './ProgramSheet.module.css';

import { Columns, Facts, Panel, Tag } from '@/ui';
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
    <p className={styles.muted}>L’auteur n’a encore rien décrit.</p>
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

/** Everything about a program, its versions and who can use it. */
export const ProgramSheet = ({ program }: { program: ProgramDetail }) => {
  const [current, ...previous] = program.versions;
  if (!current) {
    return null;
  }

  return (
    <Columns
      asideFirst
      aside={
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
      }
    >
      <Panel title="Ce qu’il fait">
        <Illustration key={program.imageUrl} program={program} />
        <Texts version={current} />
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
    </Columns>
  );
};

const Authors = ({ program }: { program: ProgramDetail }) => (
  <span className={styles.authors}>
    {program.authors.map(({ name, dreadcastId }) => (
      <span key={dreadcastId ?? name}>
        {dreadcastId ? (
          <Link to={Routes.diver} params={{ dreadcastId }}>
            {name}
          </Link>
        ) : (
          name
        )}
      </span>
    ))}
  </span>
);
