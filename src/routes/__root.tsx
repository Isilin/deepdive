import { useQuery } from '@tanstack/react-query';
import { Outlet, createRootRoute, useMatches } from '@tanstack/react-router';

import { LostNotice } from './-lost';
import { PublicSheets, Sheets } from './-sheets';

import { AccountMenu, SessionGate, TestAccountSwitcher } from '@/feature/auth';
import { invitationsQuery } from '@/feature/invitation';
import {
  AppShell,
  CrewIcon,
  DiveIcon,
  DiverIcon,
  NotFoundPage,
  Opening,
  ProgramIcon,
  RouteError,
  Scene,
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
  { to: Routes.crews, label: 'Équipes', icon: CrewIcon },
  { to: Routes.programs, label: 'Programmes', icon: ProgramIcon },
  { to: Routes.divers, label: 'Plongeurs', icon: DiverIcon },
];

const Root = () => {
  const isPublic = useMatches({
    select: (matches) =>
      matches.some(({ staticData }) => staticData.isPublic === true),
  });
  return (
    <>
      <Scene />
      {isPublic ? (
        <>
          <Outlet />
          <PublicSheets />
        </>
      ) : (
        <SessionGate>
          <Shell />
        </SessionGate>
      )}
      <Opening />
    </>
  );
};

/** Once signed in: the menu says what waits for an answer. */
const Shell = () => {
  const { data } = useQuery(invitationsQuery);
  const waiting: Partial<Record<Routes, number>> = {
    [Routes.dives]: data?.dives.length,
    [Routes.crews]: data?.crews.length,
  };
  return (
    <AppShell
      nav={NAV.map((entry) => ({ ...entry, waiting: waiting[entry.to] }))}
      account={
        <>
          <TestAccountSwitcher compact />
          <AccountMenu />
        </>
      }
    >
      <Outlet />
      <LostNotice />
      <Sheets />
    </AppShell>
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
