import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';

import {
  LIVE_REFRESH,
  sharedDiveQuery,
  sharedKey,
} from '../services/record.api';
import { RecordSheet } from './RecordSheet';
import { ReportPanel } from './Report';
import styles from './SharedDive.module.css';

import { formatDiveDate } from '@/feature/dive';
import { SharedLiveScreen } from '@/feature/live';
import {
  buttonClass,
  LogoMark,
  PageBody,
  PageHeader,
  QueryState,
  StatePanel,
} from '@/ui';
import { useHiddenRefresh } from '@/utils/hidden-refresh';
import Routes from '@/utils/routes';

/**
 * A dive read through its link: under way, then what is left of it. No
 * account, no menu.
 */
export const SharedDive = ({ token }: { token: string }) => {
  const query = useQuery(sharedDiveQuery(useQueryClient(), token));
  const { live, record } = query.data ?? {};
  // The alerts are read on the tab too.
  useHiddenRefresh(sharedKey(token), LIVE_REFRESH, Boolean(live));
  return (
    <>
      <meta name="robots" content="noindex" />
      <div className={styles.top}>
        <Link to={Routes.dives} className={styles.brand}>
          <LogoMark />
          DC DeepDive
        </Link>
        <span>Plongée partagée, en lecture seule</span>
      </div>
      <main>
        {live ? (
          <SharedLiveScreen
            live={live}
            lostSince={query.isError ? query.dataUpdatedAt : null}
          />
        ) : (
          <>
            <PageHeader
              title={record?.name ?? 'Plongée partagée'}
              subtitle={
                record ? `Terminée, ${formatDiveDate(record.endedAt)}` : null
              }
            />
            <PageBody>
              <QueryState query={query} loading="Lecture de la plongée…">
                {(shared) =>
                  shared?.record ? (
                    <RecordSheet
                      record={shared.record}
                      report={<ReportPanel report={shared.record.report} />}
                    />
                  ) : shared ? (
                    <StatePanel title="La plongée n’a pas commencé">
                      <p>
                        Gardez cette page ouverte : le direct s’affichera de
                        lui-même au lancement.
                      </p>
                    </StatePanel>
                  ) : (
                    <DeadLink />
                  )
                }
              </QueryState>
            </PageBody>
          </>
        )}
      </main>
    </>
  );
};

const DeadLink = () => (
  <StatePanel
    title="Ce lien ne mène plus à rien"
    actions={
      <Link to={Routes.dives} className={buttonClass('primary')}>
        Ouvrir DC DeepDive
      </Link>
    }
  >
    <p>
      L’équipe l’a coupé, ou l’adresse est incomplète. Demandez un nouveau lien
      à qui vous l’a envoyé.
    </p>
  </StatePanel>
);
