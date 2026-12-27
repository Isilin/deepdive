/** Places a player can hold in a dive. */
export const DIVE_ROLES = [
  'chef',
  'operateur',
  'eclaireur',
  'offensif',
  'defensif',
  'soutien',
  'mobilite',
] as const;
export type DiveRole = (typeof DIVE_ROLES)[number];

export const DIVE_ROLE_LABELS: Readonly<Record<DiveRole, string>> = {
  chef: 'Chef de plongée',
  operateur: 'Opérateur',
  eclaireur: 'Éclaireur',
  offensif: 'Offensif',
  defensif: 'Défensif',
  soutien: 'Soutien',
  mobilite: 'Mobilité',
};

/** Post of a profile: the lead comes on top of one, in a dive. */
export const PROFILE_ROLES = [
  'operateur',
  'eclaireur',
  'offensif',
  'defensif',
  'soutien',
  'mobilite',
] as const satisfies ReadonlyArray<DiveRole>;
export type ProfileRole = (typeof PROFILE_ROLES)[number];

export const PROFILE_NAME_MAX = 40;
export const PROFILE_PROGRAMS_MAX = 60;
/** Profiles per diver. */
export const PROFILES_MAX = 12;

export const PERSONA_MAX = 60;
/** Highest UBA the sheet accepts, natural or from the equipment. */
export const UBA_MAX = 2000;

interface Tier {
  /** Lowest UBA of the tier. */
  readonly from: number;
  readonly classes: number;
}

/*
 * Same tiers as DC Simulator (feature/stats/model/dive.rules.ts). The scales
 * of the game overlap on 500 (storage) and 258 (CPU): both count as the
 * lower tier, so that a diver is never promised a class they may not get.
 */
const STORAGE_TIERS: ReadonlyArray<Tier> = [
  { from: 150, classes: 3 },
  { from: 201, classes: 4 },
  { from: 251, classes: 5 },
  { from: 301, classes: 6 },
  { from: 351, classes: 7 },
  { from: 401, classes: 8 },
  { from: 451, classes: 9 },
  { from: 501, classes: 10 },
];

const CPU_TIERS: ReadonlyArray<Tier> = [
  { from: 150, classes: 1 },
  { from: 180, classes: 2 },
  { from: 225, classes: 3 },
  { from: 259, classes: 4 },
];

const classesAt = (tiers: ReadonlyArray<Tier>, uba: number): number =>
  tiers.filter(({ from }) => uba >= from).at(-1)?.classes ?? 0;

export interface DiverUba {
  /** Race and implants. */
  readonly naturalUba: number;
  /** Bonus of the equipment of a profile, on top of the natural UBA. */
  readonly equipmentUba: number;
}

/** What a player adds up by hand otherwise. */
export const totalUba = ({ naturalUba, equipmentUba }: DiverUba): number =>
  naturalUba + equipmentUba;

/** Classes of programs carried in the implant: UBA with the equipment. */
export const diverStorage = (uba: DiverUba): number =>
  classesAt(STORAGE_TIERS, totalUba(uba));

/** Classes active at once: natural UBA only. */
export const diverCpu = ({ naturalUba }: Pick<DiverUba, 'naturalUba'>) =>
  classesAt(CPU_TIERS, naturalUba);
