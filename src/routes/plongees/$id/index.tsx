import { createFileRoute, Link } from '@tanstack/react-router';

import { DivePage, DiveSheet, formatDiveDate } from '@/feature/dive';
import { InvitedDive } from '@/feature/invitation';
import {
  LaunchButton,
  LiveScreen,
  parseLiveView,
  type LiveView,
} from '@/feature/live';
import { EndedDive } from '@/feature/record';
import { buttonClass, PageBody, PageHeader } from '@/ui';
import Routes from '@/utils/routes';

/** A dive: its preparation, the live screen, then what is left of it. */
const DiveSheetPage = () => {
  const { id } = Route.useParams();
  const { vue } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <DivePage
      id={id}
      otherwise={(notFound) => <InvitedDive id={id}>{notFound}</InvitedDive>}
    >
      {(dive) =>
        dive.endedAt ? (
          <EndedDive dive={dive} endedAt={dive.endedAt} />
        ) : dive.startedAt ? (
          <LiveScreen
            id={id}
            name={dive.name}
            view={vue}
            onView={(view) =>
              void navigate({
                search: (current) => ({ ...current, vue: view }),
                replace: true,
              })
            }
          />
        ) : (
          <>
            <PageHeader
              title={dive.name}
              subtitle={formatDiveDate(dive.scheduledAt)}
              actions={
                dive.access.manage ? (
                  <>
                    <Link
                      to={Routes.editDive}
                      params={{ id }}
                      className={buttonClass('secondary')}
                    >
                      Modifier la plongée
                    </Link>
                    {dive.members.length > 0 ? (
                      <LaunchButton dive={dive} />
                    ) : null}
                  </>
                ) : null
              }
            />
            <PageBody>
              <DiveSheet dive={dive} />
            </PageBody>
          </>
        )
      }
    </DivePage>
  );
};

export const Route = createFileRoute('/plongees/$id/')({
  // The view stays when the page is reloaded.
  validateSearch: (search: Record<string, unknown>): { vue?: LiveView } => ({
    vue: parseLiveView(search.vue),
  }),
  component: DiveSheetPage,
});
