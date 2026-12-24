import type {
  ProgramScope,
  ProgramType,
} from '../../feature/program/program.rules.js';

/** A program of the shared spreadsheet DC DeepDive replaces. */
export interface ImportedProgram {
  /** Never changes: importing again finds the program by it. */
  readonly key: string;
  readonly name: string;
  readonly type: ProgramType;
  /** As written in the name; V1 when it says nothing. */
  readonly version?: string;
  readonly class: number;
  readonly range?: readonly [number, number];
  readonly variableCpu?: boolean;
  /** Only when the spreadsheet says it is for a group. */
  readonly scope?: ProgramScope;
  readonly authors: ReadonlyArray<string>;
  /** In the author's words; missing when they wrote none. */
  readonly description?: string;
  readonly validated: boolean;
}

export const IMPORTED_PROGRAMS: ReadonlyArray<ImportedProgram> = [
  {
    key: 'analyseur-raven',
    name: 'Raven',
    type: 'Analyseur',
    class: 2,
    authors: ['Hina Asano'],
    description:
      'Un oiseau aux plumes sombres se matérialise sur l’épaule de l’utilisateur. Ses yeux s’activent l’animal scrute avec attention les alentours, pouvant se focaliser sur une zone définit par l’utilisateur.',
    validated: true,
  },
  {
    key: 'analyseur-ochki',
    name: 'Ochki',
    type: 'Analyseur',
    class: 2,
    authors: ['Onos (Gally)'],
    description:
      "La paire de jumelle permet d'avoir une version zoomé de l'image dans la direction dans laquelle on regarde. Le code ainsi regardé peut être analyser afin de détecter des points faibles. Peut alerter.",
    validated: false,
  },
  {
    key: 'blaster-supranova',
    name: 'Supranova',
    type: 'Blaster',
    class: 1,
    authors: ['Siri Blossom'],
    description:
      'Une boule de données chargées qui peut être envoyée vers une cible.',
    validated: true,
  },
  {
    key: 'booster-blip',
    name: 'BLIP',
    type: 'Booster',
    class: 1,
    range: [1, 3],
    authors: ['Claudia Septima'],
    description:
      "A l'activation, [BLIP] entoure l'avatar de la ou des cibles d'arcs électrique pour les transporter dans la direction ciblée aussi rapidement que le transfert de flux de données du nœud l'y autorise.",
    validated: true,
  },
  {
    key: 'booster-whoosh',
    name: 'WHOOSH !',
    type: 'Booster',
    class: 2,
    range: [1, 3],
    variableCpu: true,
    authors: ['Ollivia Astra'],
    description:
      "Place un marqueur qui permet de s'y déplacer, soi et toute personne qui nous touche, à une vitesse multipliée. (1 CPU = x2, 2CPU = x4, 3 CPU = x6)",
    validated: true,
  },
  {
    key: 'booster-bronya',
    name: 'Bronya',
    type: 'Booster',
    class: 2,
    authors: ['Onos (Gally)'],
    description:
      'Une fois activé, une armure semblablement métalique va recouvrir le corps du plongeur',
    validated: false,
  },
  {
    key: 'brouilleur-brouilleur',
    name: 'Brouilleur',
    type: 'Brouilleur',
    class: 1,
    authors: ['Hina Asano'],
    description:
      "Le principe est de recouvrir l'avatar de l'utilisateur d'une couche de code protectrice arrêtant toute intrusion de code de type Crippler/Ripper/Virus de conditionnement.",
    validated: true,
  },
  {
    key: 'cloak-aion',
    name: 'AION',
    type: 'Cloak',
    class: 1,
    authors: ['Aexe Lenore'],
    description:
      "L'encryptage permet à l'utilisateur de se fondre complètement dans le décor en masquant sa signature.",
    validated: true,
  },
  {
    key: 'cloak-voile-de-groupe-v2',
    name: 'Voile (de groupe)',
    type: 'Cloak',
    version: 'V2',
    class: 2,
    scope: 'groupe',
    authors: ['Hanastasia Reynov'],
    description: 'Cloak brouillé de groupe',
    validated: true,
  },
  {
    key: 'cloak-eclipse-v1',
    name: 'ECLIPSE',
    type: 'Cloak',
    version: 'V1',
    class: 2,
    authors: ['Kemelvor'],
    description:
      "Camoufle le plongeur en l'enrobant d'une chambre qui limite la diffusion de ses données, l'effaçant pratiquement de la matrice.",
    validated: true,
  },
  {
    key: 'cloak-cape-d-invisibilite',
    name: "Cape d'invisibilité",
    type: 'Cloak',
    class: 2,
    authors: ['Mhya'],
    description: 'Une couche recouvre le plongeur, le rendant invisible.',
    validated: true,
  },
  {
    key: 'cloak-multi-capes-de-groupe',
    name: 'Multi-capes (de groupe)',
    type: 'Cloak',
    class: 4,
    scope: 'groupe',
    authors: ['Mhya'],
    description:
      'Un Cloak permettant de protéger de 2 à 4 plongeurs en même temps.',
    validated: true,
  },
  {
    key: 'cloak-kapet',
    name: 'Kapet',
    type: 'Cloak',
    class: 2,
    authors: ['Onos (Gally)'],
    description:
      "Une sorte de nuage sombre sort du cou du plongeur avant d'envelopper son corps",
    validated: true,
  },
  {
    key: 'cloak-chlamys-v1',
    name: 'Chlamys',
    type: 'Cloak',
    version: 'V1',
    class: 2,
    authors: ['Thalya'],
    description:
      "Chlamys est doté d'un algorithme de compression qui permet de créer une bulle autour du plongeur compressant ainsi les données qu'il émet et réduisant ses traces dans la matrice.",
    validated: true,
  },
  {
    key: 'ripper-trauma-dump',
    name: 'TRAUMA_DUMP',
    type: 'Ripper',
    class: 3,
    authors: ['Ollivia Astra'],
    description:
      "Le plongeur ou la plongeuse étend son bras et pointe sa victime de l'index.\nUn éclair lumineux en sort et vient percuter la cible au milieu du sternum. A son premier mouvement, la victime est assaillie de ses pires souvenirs.",
    validated: false,
  },
  {
    key: 'crippler-chaines-mouvantes',
    name: 'Chaînes mouvantes',
    type: 'Crippler',
    class: 1,
    authors: ['Mhya'],
    description: 'Des chaînes immobilise la cible sur place.',
    validated: true,
  },
  {
    key: 'curatif-restor',
    name: 'Restor',
    type: 'Curatif',
    class: 1,
    authors: ['Mhya'],
    description:
      "Ce programme restaure les données endommagées d'un plongeur ou d'un programme.",
    validated: true,
  },
  {
    key: 'curatif-titanya-de-groupe',
    name: 'Titanya (de groupe)',
    type: 'Curatif',
    class: 3,
    scope: 'groupe',
    authors: ['Onos (Gally)'],
    description:
      "Ce programme restaure les données endommagées d'un plongeur et des autres plongeur autour de lui de manière continue",
    validated: true,
  },
  {
    key: 'databomb-wasaki',
    name: 'Wasaki',
    type: 'Databomb',
    class: 2,
    authors: ['Hina Asano'],
    description:
      'Une lame matricielle de taille moyenne et lumineuse apparait dans la main de l’utilisateur.',
    validated: true,
  },
  {
    key: 'decrypteur-skull',
    name: 'SKULL',
    type: 'Décrypteur',
    class: 1,
    authors: ['Pilz Astra'],
    validated: true,
  },
  {
    key: 'killer-shokushu',
    name: 'Shokushu',
    type: 'Killer',
    class: 3,
    authors: ['Hina Asano'],
    validated: true,
  },
  {
    key: 'killer-neon-edge-v2',
    name: 'NEON EDGE',
    type: 'Killer',
    version: 'V2',
    class: 3,
    authors: ['Ollivia Astra', 'Pilz Astra'],
    description:
      "A l'activation, [Neon Edge] génère un arc qui apparait au dessus du plongeur afin d'intimider et ne pas gêner le plongeur.\nLe programme est conçu de manière scalable et évolutive. L'arc peut invoquer autant des éclairs traçant et fortement létaux.",
    validated: true,
  },
  {
    key: 'killer-neon-edge',
    name: 'Neon Edge',
    type: 'Killer',
    class: 2,
    authors: ['Pilz Astra'],
    validated: true,
  },
  {
    key: 'leurre-cavaetis',
    name: 'Cavaetis',
    type: 'Leurre',
    class: 2,
    authors: ['Hina Asano'],
    description:
      'Sept petits insectes volants, de la taille d’un point, surgissent autour de l’utilisateur pour saturer les défenses',
    validated: true,
  },
  {
    key: 'leurre-mesmer-v1',
    name: 'MESMER',
    type: 'Leurre',
    version: 'V1',
    class: 1,
    authors: ['Kemelvor'],
    description:
      'Il sert à divertir les éventuels agresseurs en faisant des flashs pour déconcentrer la cible, prend une apparence de Pack Santé pour attirer',
    validated: true,
  },
  {
    key: 'leurre-cdm',
    name: 'CDM',
    type: 'Leurre',
    class: 2,
    authors: ['Pilz Astra'],
    validated: true,
  },
  {
    key: 'mirror-disclaudia',
    name: 'DISCLAUDIA',
    type: 'Mirror',
    class: 2,
    authors: ['Ollivia Astra'],
    description:
      "Couvre l'avatar de l'utilisateur de fragments de miroir qui renvoient les attaques vers l'assaillant.",
    validated: false,
  },
  {
    key: 'modulaire-litanya',
    name: 'Litanya',
    type: 'Modulaire',
    class: 5,
    authors: ['Mhya'],
    validated: false,
  },
  {
    key: 'modulaire-ednosya',
    name: 'Ednosya',
    type: 'Modulaire',
    class: 3,
    authors: ['Mhya'],
    validated: false,
  },
  {
    key: 'pavlov-ember-v1',
    name: 'EMBER',
    type: 'Pavlov',
    version: 'V1',
    class: 1,
    authors: ['Kemelvor'],
    description:
      "Il sert à tirer à courte portée une décharge de petites masses de données à haute vélocité qui s'éparpillent",
    validated: true,
  },
  {
    key: 'pavlov-glaxion-v1',
    name: 'GLAXION',
    type: 'Pavlov',
    version: 'V1',
    class: 2,
    authors: ['Kemelvor'],
    description:
      'Il sert à tirer à longue portée un gros burst de données en trajectoire droite et à longue portée.',
    validated: true,
  },
  {
    key: 'pavlov-double-lames',
    name: 'Double Lames',
    type: 'Pavlov',
    class: 1,
    authors: ['Mhya'],
    description:
      'Ce programme fait apparaître une double lame pouvant servir de façon offensive comme défensive.',
    validated: true,
  },
  {
    key: 'pavlov-fleche-electrique',
    name: 'Flèche électrique',
    type: 'Pavlov',
    class: 1,
    authors: ['Mhya'],
    description:
      'Une flèche d’électricité pure est lancée sur une cible pour en fragiliser son code.',
    validated: true,
  },
  {
    key: 'pavlov-ogon',
    name: "Ogon'",
    type: 'Pavlov',
    class: 1,
    authors: ['Onos (Gally)'],
    description:
      'Ce programme permet de cracher du feu, efficace sur de courtes distance',
    validated: true,
  },
  {
    key: 'purge-expur-de-groupe',
    name: 'EXPUR (de groupe)',
    type: 'Purge',
    class: 2,
    scope: 'groupe',
    authors: ['Hanastasia Reynov'],
    validated: true,
  },
  {
    key: 'purge-purge-crippler',
    name: 'Purge Crippler',
    type: 'Purge',
    class: 1,
    authors: ['Hina Asano'],
    description:
      "Ce crippler est programmé pour s'attaquer et désactiver les codes de types crippler et rippler qu'il rencontre.",
    validated: true,
  },
  {
    key: 'purge-sup',
    name: 'Sup',
    type: 'Purge',
    class: 1,
    authors: ['Onos (Gally)'],
    description: 'Ce programme purge le plongeur des virus pouvant le toucher',
    validated: false,
  },
  {
    key: 'shield-hamaraki',
    name: 'Hamaraki',
    type: 'Shield',
    class: 2,
    authors: ['Hina Asano'],
    description: 'Shield à plusieurs épaisseurs de code',
    validated: true,
  },
  {
    key: 'shield-bastille-v1',
    name: 'BASTILLE',
    type: 'Shield',
    version: 'V1',
    class: 1,
    authors: ['Kemelvor'],
    description:
      'Utilise des paquets de données qui enrobent totalement la silhouette du plongeur, ce qui lui protège de toutes sortes de contre-mesures matricielles.',
    validated: true,
  },
  {
    key: 'shield-dome-mobile',
    name: 'Dôme mobile',
    type: 'Shield',
    class: 3,
    authors: ['Mhya'],
    description:
      'Un dôme protecteur pouvant être mobile pour suivre le mouvement.',
    validated: true,
  },
  {
    key: 'shield-double-protect',
    name: 'Double Protect',
    type: 'Shield',
    class: 2,
    authors: ['Mhya'],
    description: 'Un double shield qui protège le plongeur.',
    validated: true,
  },
  {
    key: 'shield-mur-protecteur',
    name: 'Mur protecteur',
    type: 'Shield',
    class: 2,
    authors: ['Mhya'],
    description: 'Déploie un mur à l’endroit visé par le lanceur.',
    validated: true,
  },
  {
    key: 'shield-protect-auto',
    name: 'Protect auto',
    type: 'Shield',
    class: 1,
    authors: ['Mhya'],
    description:
      'Une bulle de protection se déploie autour du plongeur à son signal vocal.',
    validated: true,
  },
  {
    key: 'shield-protect-lance',
    name: 'Protect lancé',
    type: 'Shield',
    class: 1,
    authors: ['Mhya'],
    description:
      'Une bulle de protection se déploie autour de la première cible qui rencontre la trajectoire dans laquelle vise le plongeur.',
    validated: true,
  },
  {
    key: 'shield-kryl-ya',
    name: "Kryl'ya",
    type: 'Shield',
    class: 2,
    authors: ['Onos (Gally)'],
    description:
      "De grandes ailes composées d'écailles enveloppent le porteur pour le protéger",
    validated: true,
  },
  {
    key: 'shield-sh-01-v1',
    name: 'SH-01',
    type: 'Shield',
    version: 'V1',
    class: 4,
    range: [3, 4],
    authors: ['Siri Blossom'],
    description: 'Un dôme de protection et soin déployé en écartant les bras.',
    validated: true,
  },
  {
    key: 'shield-hoplon-v2',
    name: 'HOPLON',
    type: 'Shield',
    version: 'V2',
    class: 1,
    authors: ['Thalya'],
    description:
      "Permet de créer un bouclier intégral autour du plongeur pour ainsi absorber les attaques matricielles qui proviendrait de n'importe quelle direction.",
    validated: true,
  },
  {
    key: 'shield-citadelle',
    name: 'Citadelle',
    type: 'Shield',
    class: 3,
    range: [3, 4],
    authors: ['Hina Asano'],
    description: 'Trois ou quatre couches défensives au choix',
    validated: false,
  },
  {
    key: 'shield-sanctuaire',
    name: 'Sanctuaire',
    type: 'Shield',
    class: 4,
    scope: 'groupe',
    authors: ['Hina Asano'],
    description:
      'Shield de groupe actif en étant proche ou touchant les alliées.',
    validated: false,
  },
  {
    key: 'sonde-exploratorem',
    name: 'Exploratorem',
    type: 'Sonde',
    class: 1,
    authors: ['Hina Asano'],
    validated: false,
  },
  {
    key: 'sonde-previsua-v1',
    name: 'PreVisua',
    type: 'Sonde',
    version: 'V1',
    class: 2,
    authors: ['Kemelvor'],
    description:
      "Tout au long de sa mise en oeuvre, elle émet des signaux pour détecter tout code légèrement plus complexe qu'un environnement simple",
    validated: true,
  },
  {
    key: 'sonde-ednos-de-base',
    name: 'EDNOS de base',
    type: 'Sonde',
    class: 1,
    authors: ['Mhya'],
    description:
      "Une sonde de ce qu'il y a de plus basique pour scanner ce qu'elle croise.",
    validated: true,
  },
  {
    key: 'sonde-ednos-de-reconnaissance',
    name: 'EDNOS de reconnaissance',
    type: 'Sonde',
    class: 2,
    authors: ['Mhya'],
    description:
      "Une sonde de reconnaissance dissimulée, servant juste d'éclaireuse.",
    validated: true,
  },
  {
    key: 'sonde-sqrl-2-0',
    name: 'SQRL',
    type: 'Sonde',
    version: '2.0',
    class: 2,
    authors: ['Ollivia Astra', 'Pilz Astra'],
    description:
      "A l'activation, [SQRL] génère une nuée (3) d'écureuils devant le plongeur et les envoie dans les directions indiquées par le plongeur.\nIls se déplacent ensuite de manière autonome sur tout terrain.",
    validated: true,
  },
  {
    key: 'sonde-vzglyanem',
    name: 'Vzglyanem',
    type: 'Sonde',
    class: 1,
    authors: ['Onos (Gally)'],
    description:
      'Une sonde ne pouvant pas se déplacer mais pouvant être dupliquée plusieurs fois',
    validated: true,
  },
  {
    key: 'sonde-sqrl',
    name: 'SQRL',
    type: 'Sonde',
    class: 2,
    authors: ['Pilz Astra'],
    description:
      '3 écureuils qui courent, grimpent partout pour baliser le terrain',
    validated: true,
  },
  {
    key: 'sonde-sonde-v1',
    name: 'Sonde',
    type: 'Sonde',
    version: 'V1',
    class: 1,
    authors: ['Siri Blossom'],
    validated: false,
  },
  {
    key: 'utilitaire-ligate-grappin',
    name: 'Ligate (grappin)',
    type: 'Utilitaire',
    class: 1,
    authors: ['Hina Asano'],
    description:
      'Le ligate est un programme simpliste qui consiste dans sa première partie à tirer une ligne de code vers un point structurel et s’y accrocher fermement. Un cable de code renforcé est alors présent entre l’utilisateur et l’objet matriciel.',
    validated: true,
  },
  {
    key: 'utilitaire-quadrige',
    name: 'Quadrige',
    type: 'Utilitaire',
    class: 3,
    authors: ['Hina Asano'],
    description: 'Véhicule lévitant pour 6 plongeurs',
    validated: true,
  },
];
