import { Link } from '@tanstack/react-router';

import { buttonClass } from '../Button';
import { PageBody, PageHeader } from '../PageHeader';
import { StatePanel } from '../StatePanel';

import Routes from '@/utils/routes';

/** Address that leads nowhere: say so and offer the way back in. */
export const NotFoundPage = () => (
  <>
    <PageHeader title="Page introuvable" />
    <PageBody>
      <StatePanel
        title="Aucun nœud à cette adresse"
        actions={
          <Link to={Routes.dives} className={buttonClass('primary')}>
            Retour aux plongées
          </Link>
        }
      >
        <p>Le lien est peut-être incomplet, ou la page a été supprimée.</p>
      </StatePanel>
    </PageBody>
  </>
);
