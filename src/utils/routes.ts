const Routes = {
  /** The dives: home page of the app. */
  dives: '/',
  crews: '/equipes',
  programs: '/programmes',
  program: '/programmes/$id',
  newProgram: '/programmes/nouveau',
  editProgram: '/programmes/$id/modifier',
  newVersion: '/programmes/$id/version',
  programAuthors: '/programmes/auteurs',
  divers: '/plongeurs',
  diver: '/plongeurs/$dreadcastId',
  ownDiver: '/plongeurs/ma-fiche',
} as const;

type Routes = (typeof Routes)[keyof typeof Routes];

export default Routes;
