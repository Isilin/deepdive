const Routes = {
  /** The dives: home page of the app. */
  dives: '/',
  crews: '/equipes',
  programs: '/programmes',
  divers: '/plongeurs',
} as const;

type Routes = (typeof Routes)[keyof typeof Routes];

export default Routes;
