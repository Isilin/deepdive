# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Même stack que DC Simulator (demande du 2026-12-24) : React 19, TypeScript, Vite+ (`vp`), TanStack
Router et Query, Zustand, CSS Modules ; API Hono (`server/`), Drizzle, PostgreSQL ; tests Vitest,
Playwright et PGlite.

- **Dev** : previews Vercel, base Neon par branche.
- **Prod** : Coolify personnel (forge), base sur `forge-pg`, domaine `deepdive.isilinbn.fr`.
- **Connexion** : dc-auth par `@isilin/dc-auth-client`, avec deux clients OIDC (prod et dev).

## Users

Les joueurs de Dreadcast qui plongent dans la Matrice (netrunners). L'app est ouverte à tout joueur
ayant un compte dc-auth, sans groupe ni espace au-dessus des plongées.

- **Plongeur** : tient sa fiche et ses programmes, prépare son chargement, agit pour lui-même pendant
  la plongée.
- **Opérateur** : reste hors de la Matrice. Il prépare les chargements avec les plongeurs, échange
  les programmes embarqués et stockés, et peut agir pour tout le monde en direct.
- **Chef de plongée** : plongeur qui administre la plongée avec le créateur et l'opérateur.
- **Administrateur** : rattache les programmes importés au compte de leur auteur.

## Product Purpose

DC DeepDive remplace le tableur « Tableau de bord plongées » : composer une équipe, répartir les
postes et les programmes dans les limites de chacun, puis conduire la plongée en direct sur un écran
partagé.

## Capabilities and Constraints

### Fiche de plongeur

- Une fiche par compte dc-auth. Le joueur la modifie, et l'opérateur d'une plongée qu'il a acceptée,
  jusqu'à la clôture ; la persona seulement pendant la plongée. Le chef ne la modifie pas.
- Chaque modification est nommée et datée, pour ceux qui peuvent modifier la fiche.
- Nom du personnage et son portrait dans le jeu, UBA naturels, catalogue de programmes.
- Un ou plusieurs **profils** : un nom, un poste, un bonus d'équipement et un chargement (embarqués et
  stockés). Un seul est le **favori**.
- Poste favori et UBA sont publics. Les profils et leur chargement se lisent par le plongeur et par
  l'opérateur de sa plongée.
- Persona (pseudo dans la Matrice) et son avatar : un secret. Le plongeur voit la sienne ; l'opérateur
  voit celles de l'équipe, du lancement à la clôture. Partout ailleurs, les joueurs portent leur vrai
  nom, journal et compte rendu compris.
- UBA naturels et bonus d'équipement de chaque profil saisis à la main. L'app calcule le reste, avec les paliers de
  DC Simulator (`src/feature/stats/model/dive.rules.ts`), identiques à ceux du tableur :

| Stockage (UBA équipés) | Classes |     | CPU (UBA naturels) | Classes actives |
| ---------------------- | ------- | --- | ------------------ | --------------- |
| moins de 150           | 0       |     | moins de 150       | 0               |
| 150 à 200              | 3       |     | 150 à 179          | 1               |
| 201 à 250              | 4       |     | 180 à 224          | 2               |
| 251 à 300              | 5       |     | 225 à 258          | 3               |
| 301 à 350              | 6       |     | 259 et plus        | 4               |
| 351 à 400              | 7       |     |                    |                 |
| 401 à 450              | 8       |     |                    |                 |
| 451 à 500              | 9       |     |                    |                 |
| 501 et plus            | 10      |     |                    |                 |

- L'UBA total (naturels et équipement) est calculé, sur la fiche comme pendant la saisie.
- Le reste de la fiche est lisible par tous les joueurs connectés.

### Programmes

- Un programme a un auteur (ou plusieurs), qui le garde **perso** ou le verse au **catalogue libre**.
- Libre : tout plongeur peut l'embarquer. Perso : seulement l'auteur et les plongeurs à qui il le
  donne ; il apparaît alors dans leur catalogue.
- Fiche : nom, type, classe, auteurs, description, effet, mode d'emploi, portée (soi, cible, groupe,
  zone), image, versions, lien source, validation par le compilateur.
- La validation est déclarée par l'auteur. Un programme non validé est signalé, pas interdit.
- Le coût d'un programme est fixe, pour le stockage comme pour le CPU. Une plage de classes (I-III)
  n'est qu'indicative. Exception : la fiche peut déclarer un **CPU variable**, choisi à l'activation
  (WHOOSH ! : 1 CPU = x2, 2 = x4, 3 = x6) ; son stockage reste fixe (classe 2 pour WHOOSH !).
- Types : Analyseur, Blaster, Booster, Brouilleur, Cloak, Conditionner,
  Crippler, Curatif, Databomb, Décrypteur, Killer, Leurre, Mirror, Modulaire, Pavlov, Purge, Ripper,
  Shield, Sonde, Utilitaire. TRAUMA_DUMP est un Ripper.

### Plongée

- L'équipe se compose à chaque plongée, à la main ou à partir d'une **équipe** : un groupe mené par
  son créateur, seul à inviter, retirer et donner les postes. Chacun accepte l'équipe une fois, puis
  entre dans ses plongées sans autre demande ; il la voit et peut la quitter.
- Hors équipe, on **invite** quelqu'un à une plongée. Il voit le nom, la date, l'objectif et les
  participants, puis accepte ou refuse. La plongée peut partir sans lui.
- Chacun tient une **liste de confiance** : ces joueurs l'ajoutent à leurs plongées sans attendre son
  accord. Personne d'autre ne sait qui y est.
- Un plongeur peut se retirer d'une plongée.
- Un seul poste par plongeur, choisi à chaque plongée : Éclaireur, Offensif, Défensif, Soutien ou
  Mobilité. Celui du profil favori est proposé par défaut.
- En entrant dans une plongée, un plongeur charge son profil pour le poste prévu, sinon son favori. Il
  en change pendant la préparation, comme l'opérateur ; un profil non favori leur est signalé.
- Le chef de plongée est un plongeur coché en plus de son poste ; il n'y en a qu'un. S'il rend le rôle
  ou quitte la plongée, l'app demande à qui le passer.
- L'opérateur n'est pas un plongeur : ni autre poste, ni rôle de chef, ni programmes embarqués.
- Chaque plongeur a des programmes **embarqués** (chargés dans l'implant, comptés dans le stockage)
  et des programmes **stockés** (hors implant, non comptés).
- Le plongeur et l'opérateur choisissent le chargement.
- Fiche de plongée : date et heure prévues, objectif et briefing, équipe, compte rendu, journal.
- Créateur, chef et opérateur administrent la plongée : équipe, postes, timer, clôture.
- Aucun maximum fixe de plongeurs, de programmes embarqués ou de programmes stockés.
- Un dépassement de stockage ou de CPU est signalé, jamais bloqué.
- Visible des participants seulement. Un responsable peut l'ouvrir à d'autres, en lecture seule :
  - des **observateurs**, invités avec leur compte. Ils lisent le briefing, le direct et le journal sans
    rien changer, sans PV ni programmes, et ne comptent pas dans l'équipe ;
  - un **lien**, coupé par défaut, valable sans compte. Il montre le direct et le journal, puis le compte
    rendu ; jamais le briefing ni les personas.
- L'équipe sait qui observe, et si un lien est ouvert.

### Direct

- Écran partagé en temps réel par tous les participants : timer, programmes actifs, CPU utilisé, PV
  sur 3.
- Un plongeur agit sur ses programmes et ses PV ; l'opérateur agit pour tous.
- Seul l'opérateur échange un programme embarqué avec un programme stocké. Échanger un programme actif
  le désactive.
- Un oubli se corrige sans arrêter la plongée : le plongeur ajoute ou retire parmi ses stockés,
  l'opérateur corrige tout ; le créateur, le chef et l'opérateur ajoutent ou retirent un plongeur et
  corrigent l'heure de début.
- Activations, PV, échanges et corrections sont horodatés dans le journal.
- Chaque panneau montre le nom du plongeur ; pour lui-même et pour l'opérateur, sa persona d'abord.
- Affiché le plus souvent sur un second écran, à côté du jeu.
- L'ordre dépend du poste : un plongeur voit d'abord ses programmes et son CPU, l'opérateur et le chef
  voient d'abord toute l'équipe.

### Accès

- Gratuit, compte dc-auth requis. Sans compte, seules les plongées partagées par lien sont lisibles.

### Hors périmètre

- Don de CPU entre plongeurs.
- Import des UBA depuis un build DC Simulator.
- Abonnement.

### Temps réel

- Chaque écran demande une fois par seconde ce qui a changé depuis la dernière révision reçue ; la
  réponse est vide s'il n'y a rien. Ce choix marche sur les fonctions Vercel (dev) comme dans le
  conteneur Node (prod).

## Brand Commitments

- **Nom** : DC DeepDive.
- **La voix et un accent propre** (2026-12-24) : interface standard, textes écrits comme un outil de
  netrunner, avec une couleur et un logo distincts de ceux de DC Simulator.
- **Convention assumée** : la console sombre à panneaux a été préférée à deux directions plus
  marquées.
- **Produits de référence** pour la finition : KNX, Oniria, DC Simulator.
- Le jeu s'écrit « Dreadcast ». Projet communautaire non officiel.

## Evidence on Hand

- Tableur source : le tableau de bord des plongées, tenu par Isilin (lien non publié ici).
- 59 programmes à importer au catalogue libre avec le nom de leur auteur (`Data_prog`), plus une ligne
  incomplète, « Perce-Defense ». Plusieurs descriptions sont vides ; ne pas les inventer.
- Les 17 fiches de plongeur du tableur ne sont pas importées.

## Accessibility & Inclusion

Mobile et ordinateur ont la même priorité. Interface en français uniquement.

## Product Principles

1. **La plongée d'abord.** L'écran du direct se lit et se manipule sous pression, en peu de gestes.
2. **Signaler, ne pas interdire.** L'app montre les dépassements et laisse l'équipe décider.
3. **L'auteur garde la main** sur la diffusion de ses programmes.
4. **Un seul état pour toute l'équipe.** Ce que voit l'opérateur est ce que voient les plongeurs.
