import { Outlet, createRootRoute } from '@tanstack/react-router';

import { AccountMenu, SessionGate, TestAccountSwitcher } from '@/feature/auth';
import {
  AppShell,
  CrewIcon,
  DiveIcon,
  DiverIcon,
  NotFoundPage,
  ProgramIcon,
  RouteError,
  type AppShellNavLink,
} from '@/ui';
import Routes from '@/utils/routes';

const NAV: ReadonlyArray<AppShellNavLink> = [
  {
    to: Routes.dives,
    label: 'Plongées',
    icon: DiveIcon,
    exact: true,
    section: '/plongees/',
  },
  { to: Routes.crews, label: 'Équipes types', icon: CrewIcon },
  { to: Routes.programs, label: 'Programmes', icon: ProgramIcon },
  { to: Routes.divers, label: 'Plongeurs', icon: DiverIcon },
];

export const Route = createRootRoute({
  // Inside the shell: the menu stays on a dead link or a failed page.
  notFoundComponent: NotFoundPage,
  errorComponent: RouteError,
  component: () => (
    <SessionGate>
      <AppShell
        nav={NAV}
        account={
          <>
            <TestAccountSwitcher compact />
            <AccountMenu />
          </>
        }
      >
        <Outlet />
      </AppShell>
    </SessionGate>
  ),
});
