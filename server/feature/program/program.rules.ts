export const PROGRAM_TYPES = [
  'Analyseur',
  'Blaster',
  'Booster',
  'Brouilleur',
  'Cloak',
  'Conditionner',
  'Crippler',
  'Curatif',
  'Databomb',
  'Décrypteur',
  'Killer',
  'Leurre',
  'Mirror',
  'Modulaire',
  'Pavlov',
  'Purge',
  'Ripper',
  'Shield',
  'Sonde',
  'Utilitaire',
] as const;
export type ProgramType = (typeof PROGRAM_TYPES)[number];

/** Who or what a program reaches. */
export const PROGRAM_SCOPES = ['soi', 'cible', 'groupe', 'zone'] as const;
export type ProgramScope = (typeof PROGRAM_SCOPES)[number];

export const PROGRAM_SCOPE_LABELS: Readonly<Record<ProgramScope, string>> = {
  soi: 'Soi',
  cible: 'Cible',
  groupe: 'Groupe',
  zone: 'Zone',
};

/**
 * `perso`: its authors and the divers they give it to. `libre`: every
 * signed-in player.
 */
export const PROGRAM_VISIBILITIES = ['perso', 'libre'] as const;
export type ProgramVisibility = (typeof PROGRAM_VISIBILITIES)[number];

export const CLASS_MAX = 10;
export const PROGRAM_NAME_MAX = 80;
export const VERSION_LABEL_MAX = 20;
export const PROGRAM_TEXT_MAX = 4000;
export const AUTHORS_MAX = 10;
export const FIRST_VERSION_LABEL = 'V1';
