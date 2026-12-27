import { Outlet, createRootRoute, useMatches } from '@tanstack/react-router';

import { Sheets } from './-sheets';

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
import { parseSheet } from '@/utils/sheets';

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    /** Read without an account: neither sign-in nor menu. */
    isPublic?: true;
  }
}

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

const Root = () => {
  const isPublic = useMatches({
    select: (matches) =>
      matches.some(({ staticData }) => staticData.isPublic === true),
  });
  if (isPublic) {
    return <Outlet />;
  }
  return (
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
        <Sheets />
      </AppShell>
    </SessionGate>
  );
};

export const Route = createRootRoute({
  // A sheet opens beside any page.
  validateSearch: parseSheet,
  // Inside the shell: the menu stays on a dead link or a failed page.
  notFoundComponent: NotFoundPage,
  errorComponent: RouteError,
  component: Root,
});
