/** The pages. The sheets open beside them: see utils/sheets.ts. */
const Routes = {
  /** The dives: home page of the app. */
  dives: '/',
  newDive: '/plongees/nouvelle',
  dive: '/plongees/$id',
  editDive: '/plongees/$id/modifier',
  loadout: '/plongees/$id/chargement/$dreadcastId',
  /** A closed dive, read without an account. */
  shared: '/partage/$token',
  crews: '/equipes',
  newCrew: '/equipes/nouvelle',
  crew: '/equipes/$id',
  programs: '/programmes',
  newProgram: '/programmes/nouveau',
  editProgram: '/programmes/$id/modifier',
  newVersion: '/programmes/$id/version',
  programAuthors: '/programmes/auteurs',
  divers: '/plongeurs',
  ownDiver: '/plongeurs/ma-fiche',
  editDiver: '/plongeurs/$dreadcastId/modifier',
  newProfile: '/plongeurs/$dreadcastId/profils/nouveau',
  profile: '/plongeurs/$dreadcastId/profils/$profileId',
} as const;

type Routes = (typeof Routes)[keyof typeof Routes];

export default Routes;
