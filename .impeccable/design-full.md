---
name: DC DeepDive
description: Console de verre noir posée sur la Grille, pour préparer et suivre des plongées dans la Matrice
colors:
  menu-ground: '#04060a'
  canvas: '#05080c'
  panel: '#0a1017'
  active-entry: '#14212b'
  raised: '#0f1820'
  border-subtle: '#22323d'
  border-strong: '#3d5665'
  border-control: '#6f8b9b'
  text-primary: '#e4f0f6'
  text-strong: '#ffffff'
  text-secondary: '#9db4c1'
  accent-ice: '#bfe3f2'
  action-ice: '#d6eef8'
  action-ice-hover: '#ffffff'
  link-ice: '#a6d8ee'
  selection: '#2b5468'
  on-action: '#05080c'
  live: '#d9a860'
  live-text: '#ecd3a6'
  live-surface: '#1f170b'
  edge-lit: '#7fa9bd'
  edge-lit-live: '#8f7040'
  veil: 'rgb(2 4 6 / 78%)'
  action-danger: '#c0373d'
  action-danger-hover: '#a82c32'
  danger: '#ff8f8f'
  danger-surface: '#3d181c'
  warning: '#ffe066'
  warning-surface: '#353011'
  success: '#6fe0ae'
  success-surface: '#10322a'
typography:
  gate-title:
    fontFamily: 'Oxanium Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '1.5rem'
    fontWeight: 600
    lineHeight: 1.25
  page-title:
    fontFamily: 'Oxanium Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '2rem'
    fontWeight: 600
    lineHeight: 1.2
  sheet-title:
    fontFamily: 'Oxanium Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '1.375rem'
    fontWeight: 600
    lineHeight: 1.2
  panel-title:
    fontFamily: 'Oxanium Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '1.125rem'
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: 'Oxanium Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '0.9375rem'
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: 'tnum'
  timer:
    fontFamily: 'Oxanium Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '2.375rem'
    fontWeight: 600
    lineHeight: 1.1
    fontFeature: 'tnum'
  caption:
    fontFamily: 'Oxanium Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '0.8125rem'
    fontWeight: 400
    lineHeight: 1.5
  timer-compact:
    fontFamily: 'Oxanium Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '1.625rem'
    fontWeight: 600
    lineHeight: 1.1
    fontFeature: 'tnum'
  field-touch:
    fontFamily: 'Oxanium Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.5
  menu-label:
    fontFamily: 'Oxanium Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 400
    lineHeight: 1.5
rounded:
  cell: '1px'
  control: '2px'
  panel: '2px'
  tag: '2px'
spacing:
  '1': '4px'
  '2': '8px'
  '3': '12px'
  '4': '16px'
  '5': '24px'
  '6': '40px'
components:
  button-primary:
    backgroundColor: '{colors.action-ice}'
    textColor: '{colors.on-action}'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '38px'
  button-primary-hover:
    backgroundColor: '{colors.action-ice-hover}'
  button-secondary:
    textColor: '{colors.text-primary}'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '38px'
  button-secondary-hover:
    backgroundColor: '{colors.active-entry}'
  button-danger:
    backgroundColor: '{colors.action-danger}'
    textColor: '{colors.text-strong}'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '38px'
  button-danger-hover:
    backgroundColor: '{colors.action-danger-hover}'
  input:
    backgroundColor: '{colors.canvas}'
    textColor: '{colors.text-primary}'
    rounded: '{rounded.control}'
    padding: '0 12px'
    height: '38px'
  tag:
    backgroundColor: '{colors.border-subtle}'
    textColor: '{colors.text-primary}'
    typography: '{typography.caption}'
    rounded: '{rounded.tag}'
    padding: '2px 8px'
  tag-success:
    backgroundColor: '{colors.success-surface}'
    textColor: '{colors.success}'
  tag-warning:
    backgroundColor: '{colors.warning-surface}'
    textColor: '{colors.warning}'
  tag-danger:
    backgroundColor: '{colors.danger-surface}'
    textColor: '{colors.danger}'
  panel:
    backgroundColor: '{colors.panel}'
    rounded: '{rounded.panel}'
    padding: '20px 24px 24px'
  menu-entry-active:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.text-strong}'
    rounded: '{rounded.control}'
---

# Design System: DC DeepDive

## Overview

**Creative North Star: "La Grille"**

L'app est un lieu de la Grille : un pilier cerclé d'anneaux, immobile, et des panneaux de verre noir posés devant. Le modèle est *Tron Legacy*, joué franchement, avec les anneaux d'*Avalon* et la mer numérique de *Code Lyoko*.

La console s'efface toujours devant la plongée : un menu étroit et calme, une zone de travail qui prend l'écran. Elle sert le plus souvent sur un second écran, à côté du jeu, dans une pièce sombre : d'où un thème noir unique. L'interface est standard ; ce sont les mots qui parlent comme un outil de netrunner (« Liaison coupée », « Aucun nœud à cette adresse »), sans jamais gêner la compréhension.

L'outil refuse la pluie de code verte, le néon partout et le faux terminal.

Les valeurs vivent dans `src/styles/theme.css`. Une feuille de style n'écrit pas une valeur qui y a un nom.

**Key Characteristics:**

- Un seul thème, noir, et des filets de 1px éclairés du côté du pilier.
- Un accent, le blanc glacé. Le sépia dit « plongée en cours », et rien d'autre ; le rouge, le jaune et le vert ne disent que des états.
- Une seule police, des titres distingués par la graisse, des chiffres qui ne bougent pas.
- Une place réservée à ce qui peut survenir pendant le direct.

## Colors

Du noir, un blanc glacé, un sépia pour le direct, et trois couleurs d'état.

### Primary

- **Glace** : `accent-ice` pour la marque, les jauges et l'icône active ; `action-ice` pour l'action principale, l'interrupteur allumé et le nombre d'invitations ; `link-ice` pour les liens et l'anneau de focus ; `selection` sous le texte sélectionné. Ce qui s'écrit sur `action-ice` est noir (`on-action`).

### Sépia, le direct

- **Sépia** : `live` pour le timer, le filet sous l'en-tête du direct et la ligne d'une plongée en cours ; `live-surface` et `live-text` sous et dans cette ligne. `data-dive="live"` sur la racine (`useLiveLight`) tourne aussi la lumière du décor, la marque, l'entrée de menu active et les bords éclairés. Les commandes et les jauges restent en glace : elles se lisent comme ailleurs.

### Neutral

- **Fonds** : du plus profond au plus proche, le menu, la page, le panneau (l'entrée de menu active a le même, avec un filet clair), la ligne ou le contrôle visé ou choisi (`active-entry`), puis ce qui flotte (menus, dialogues).
- **Bordures** : `border-subtle` sépare et entoure les panneaux ; `border-strong` borde ce qui flotte, marque l'entrée visée d'un menu et remplit les cases vides d'une jauge ; `border-control` borde un champ ou un bouton, à 3:1 au moins sur tous les fonds.
- **Textes** : `text-strong` pour ce qui est actif, `text-primary` pour lire, `text-secondary` pour le reste. Le texte secondaire reste au-dessus de 4,5:1 sur tous les fonds.

### États

- **Rouge, jaune, vert** : réservés aux états d'une plongée et aux erreurs, en texte clair sur le fond sombre du même nom (`danger` sur `danger-surface`).
- **Rouge plein** (`action-danger`) : ne sert qu'à confirmer une perte définitive.

### Named Rules

**La règle du sépia.** Il ne sert qu'à une plongée en cours. Une alerte est jaune citron, jamais orangée : les deux ne se confondent pas.

**La règle de la lumière unique.** Le pilier éclaire la page depuis la droite : le bord droit d'un panneau est plus clair (`--panel`). Aucune autre lueur.

**La règle du mot.** Une couleur d'état est toujours doublée d'un chiffre ou d'un mot : l'écran se comprend encore en noir et blanc.

## Typography

**Police :** Oxanium seule, servie par l'app, avec Segoe UI puis la police du système en secours.

Le titre de page est grand ; les autres se distinguent par la graisse (600). Un texte ne dépasse pas 65 caractères de large.

### Hierarchy

- **Timer** (`timer`) : l'horloge du direct, lue depuis l'autre bout du bureau ; `timer-compact` sur téléphone et dans une fenêtre basse.
- **Titre d'accueil** (`gate-title`) : seulement avant la connexion.
- **Titre de page** (`page-title`) : l'en-tête d'une page ; 24px sur téléphone.
- **Titre de fiche** (`sheet-title`, `--type-sheet`) : une fiche latérale, son propre panneau en direct ; 20px sur téléphone.
- **Titre de panneau** (`panel-title`) : panneaux, sections de liste, nom d'un plongeur en direct.
- **Texte** (`body`) : tout le reste, contrôles compris. En gras (600) pour un libellé, un bouton ou une valeur.
- **Légende** (`caption`) : aides, erreurs de champ, étiquettes, titres de colonnes.
- **Champ tactile** (`field-touch`) : le texte des champs sur écran tactile.
- **Entrée de menu** (`menu-label`, `--type-label`) : le mot sous l'icône quand le menu est une barre ou une colonne étroite, et le nombre d'invitations.

Les graisses ont un nom : `--weight-strong` (600) pour un nom, une valeur ou un bouton, `--weight-title` (600) avec `--leading-title` (1.2) pour un titre. `--measure` (65ch) borne un texte. Pas de raccourci `font:` sur un titre : il ferait perdre les chiffres tabulaires.

### Named Rules

**La règle des chiffres immobiles.** Les chiffres sont tabulaires partout : le timer, les PV et le CPU changent sans faire bouger la ligne.

## Layout

- **Ordinateur** : menu de 200px à gauche, compte en bas du menu ; en-tête de page de 80px, titre à gauche et action principale à droite ; panneaux espacés de 16px.
- **Téléphone** (760px et moins) : la marque et le compte passent en haut, les quatre entrées dans une barre basse avec leur icône, les panneaux s'empilent. Les contrôles passent de 38 à 44px, les cases à cocher à 24px, l'interrupteur à 44 × 26px ; un nom qui ouvre une fiche se touche sur 44px de haut sans prendre plus de place. Ces tailles valent pour tout écran tactile (`pointer: coarse`), tablette comprise.
- **Téléphone couché ou fenêtre basse** (600px de large au moins, 500px de haut au plus) : pas de barre en bas ; le menu devient une colonne de 88px, icône et mot, et l'en-tête du direct une seule ligne. Les deux requêtes sont dans `src/utils/media.ts` (`PHONE`, `COMPACT`) ; les feuilles de style les recopient.
- **Barres fixes** : ce qui prend le focus au clavier s'arrête toujours entre elles, jamais dessous. Une nouvelle barre fixe ou collante déclare sa hauteur (`scroll-padding`, `scroll-margin`).
- **Focus** : il ne retombe jamais sur la page. Un bouton qui emporte sa ligne le laisse au même bouton de la ligne suivante, sinon au titre de la liste (`useLineFocus`) ; une page qui s'ouvre le donne à son titre. Ce que fait une action se dit aussi aux lecteurs d'écran (`Announcement`).
- **Cible tactile** : `--touch-target` (44px) est le minimum de ce qui se touche ; `--control-height` y passe toute seule sur un écran tactile.
- **Largeurs** : une page s'arrête à 1104px (`--page-width`), pour laisser sa marge au pilier (le direct prend tout l'écran), un message seul à 720px. Sous 1040px les deux colonnes s'empilent, sous 1100px l'écran de direct aussi. Les listes, elles, se replient selon leur propre largeur (`@container`, 800, 640 ou 520px).
- **Rythme** : 16px entre deux panneaux, 24px entre deux groupes, 12px entre deux contrôles, 8px à l'intérieur d'un contrôle, 40px au bas d'une page.

### Named Rules

**La règle de la place réservée.** Pendant le direct, ce qui apparaît ou disparaît ne déplace rien : sa place existe déjà, même vide.

## Elevation & Depth

La profondeur vient des fonds, d'un filet de 1px et du décor derrière la page. Ni halo autour d'un élément, ni flou.

**Shadow Vocabulary**

- **Flottant** (`box-shadow: 0 16px 40px -8px rgb(0 0 0 / 80%)`) : la seule ombre, décalée et douce. Menus, listes de suggestions, dialogues et fiche latérale.
- **Voile** (`rgb(2 4 6 / 78%)`) : derrière un dialogue seulement. La fiche latérale n'en a pas, la page reste utilisable.

Du plus bas au plus haut : les barres du menu (10), la fiche latérale (15), les menus (20), les dialogues (30).

Le mouvement dit où l'on va et ce qui vient de changer. Il s'arrête quand le système demande moins d'animations : plus de boucle, plus de chute, plus de zoom entre deux pages.

- **Entre deux pages** (`transitionBetween`, `src/index.css`) : plus profond, on traverse la page d'avant ; en remontant, l'inverse ; d'une entrée du menu à l'autre, un fondu. 280ms. Le nom d'une ligne devient le titre de sa page, et y revient en remontant (`carrySubject`, `data-subject`) ; le cadre de l'entrée de menu et le trait des vues glissent jusqu'à leur nouvelle place ; les anneaux montent ou descendent d'un cran.
- **En direct** : un PV perdu frappe (620ms), un PV rendu se pose (420ms), la lumière balaie la ligne d'un programme allumé (420ms). Le chiffre est juste dès la première image.
- **Au survol** : un bouton secondaire se remplit par le bas, une lumière traverse une fois le bouton principal, un trait se trace sous la ligne d'une liste (`rowClass`). Viser « Embarquer » montre sur la jauge les cases que le programme prendrait (`aimAt`).
- **Au clic** : le bouton s'enfonce et son contour le quitte ; l'interrupteur penche avant de basculer ; la coche se dessine. Un dialogue sort de ce qu'on vient de presser (`originOfLastPress`).
- **À l'attente** : une lumière court au bas du bouton pressé (`isPending`), ou sous « Lecture… ». Les lignes qu'on a attendues arrivent l'une après l'autre ; celles déjà lues sont là d'un coup.
- **À la validation** : une coche prend un instant la place du libellé (`isDone`), la lumière balaie la ligne d'un programme embarqué. Un champ refusé fait non de la tête, une fois.
- **Au tri** : les lignes glissent à leur nouvelle place (`useGlide`), 72px au plus. Une recherche ne fait rien glisser.
- **Le reste** : 120ms (`--duration-color`) pour une couleur, 140 à 260ms pour ce qui apparaît.

### Named Rules

**La règle du regard.** Rien ne bouge tant qu'on ne touche à rien. Ce qui bouge répond à un geste ou à un changement, à l'endroit même où il a lieu : l'app se lit à côté du jeu, et un mouvement au coin de l'œil coûte de l'attention.

**La règle de ce qui flotte.** Une ombre veut dire « au-dessus de la page ». Un panneau posé dans la page n'en a jamais.

## Shapes

2px partout, 1px pour une case de jauge. L'interrupteur est carré, sa pastille aussi. Seule la marque d'une étape est ronde.

Portraits carrés de 36, 48 ou 96px, coins de 2px.

Marque : trois chevrons vers le bas, de plus en plus étroits. Icônes dessinées dans une boîte de 24px, trait de 1,75, bouts ronds (`src/ui/Icon`).

## Components

- **Button** : une action principale par écran, les autres en secondaire. `danger` confirme seulement ce qui ne se récupère pas (`isDestructive` sur ConfirmDialog) ; dans un menu, `MenuDangerItem` vient en dernier, après un trait. Pendant l'attente, le bouton se désactive et son texte dit ce qui se passe.
- **PageHeader, PageBody** : ouvrent chaque page ; le titre nomme aussi l'onglet du navigateur. Les actions trop larges passent sous le titre.
- **StatePanel** : un panneau qui parle à la place des données (vide, en erreur, introuvable), avec l'action qui en sort.
- **Modal** : seulement pour ce qui mérite d'interrompre. Sur téléphone, ancré en bas, coins hauts arrondis, au-dessus du clavier.
- **Field, TextInput, TextArea, SelectInput, CheckField, ChoiceGroup** : libellé au-dessus, aide et erreur dessous ; « facultatif » se dit à côté du libellé. `warning` signale sans refuser (une date passée). L'erreur s'affiche à l'envoi et le premier champ fautif prend le focus. Un formulaire qui ressemble à un écran où tout s'enregistre seul dit « Modifications non enregistrées » au-dessus de son bouton (`isUnsaved`). Texte en 16px sur téléphone, sinon iOS agrandit la page.
- **ChoiceSelect** : un menu déroulant qui enregistre de lui-même. À la souris, tout de suite ; aux flèches, seulement avec Entrée ou en quittant le champ, et « Entrée pour valider » le dit. Échap annule. Dans un formulaire qui s'envoie, c'est SelectInput.
- **UndoLine** : prend la place du bouton pressé, six secondes, avec « Annuler ». Pour ce que la personne ne pourrait pas refaire seule (refuser une invitation) ou qui prévient quelqu'un d'autre (retirer une invitation, un observateur). Avec `useUndoable`.
- **ErrorDetail** : le message technique d'une panne, replié, avec de quoi le copier.
- **Roster** : qui est prêt, une ligne par personne, qui mène à sa carte.
- **Fields, fieldsClass** : les champs d'un panneau, l'un sous l'autre, à 20px. `fieldsClass` quand le `<form>` est lui-même la pile.
- **Stack** : des blocs l'un sous l'autre, à 16px.
- **ErrorText** : pourquoi une action a échoué, en rouge, à côté de ce qu'on a pressé, lu aussitôt à voix haute. On lui passe le message, il ne montre rien sans : `<ErrorText>{change.error?.message}</ErrorText>`. Sous un champ, c'est `error` de Field ; à la fin d'un formulaire, celle de FormActions.
- **Note** : un paragraphe qui explique, ou qui dit qu'il n'y a encore rien. Comme pour ErrorText, `className` ne sert qu'à le placer ; un parent ne règle ni sa couleur ni sa marge par un sélecteur `p`.
- **ListPanel** : une liste posée sur la page, dans son propre cadre, un trait entre deux lignes. Jamais dans un Panel.
- **Unseen, unseenClass** : ce qui ne se lit qu'à voix haute.
- **Panel, Columns, Facts** : une fiche se lit en deux colonnes, l'essentiel chiffré à gauche (320px) ; sous 1040px il passe en premier. À côté d'une longue liste, la colonne étroite suit le défilement (`asideFollows`), et la recherche reste en haut de la liste.
- **Gauge** : une case par classe de programme, en glace, puis en jaune au-delà de la capacité ; le chiffre et « Dépassé de 1 » sont toujours écrits.
- **RoleSelects** : le poste d'un joueur, puis la case « Chef » en plus du poste, grisée pour l'opérateur.
- **Avatar, PlayerAvatar** : l'image de la persona, là où elle se montre ; le portrait du jeu partout ailleurs, ou l'initiale.
- **SidePanel, Sheet, SheetLink** : la fiche d'un programme ou d'un plongeur s'ouvre à droite de la page (520px), qui reste utilisable : une autre ligne remplace la fiche. Sur téléphone, elle couvre l'écran. Elle commence sous `--sheet-top`, que le direct pose au bas de son en-tête. La fermer revient en arrière dans l'historique (`state.sheets`). `GlossaryNote` mène au lexique, en 44px au doigt. Là où le nom est déjà un interrupteur, une icône « i » ouvre la fiche. Jamais depuis un dialogue : elle s'ouvrirait dessous. Créer et modifier gardent une page entière.
- **SortHead, SortMenu** : les titres de colonnes trient, un second clic inverse ; une flèche glacée montre le sens. Sans la place pour des colonnes, une liste « Trier par » et un bouton de sens.
- **CrewPreview** : les membres d'une équipe, leurs postes et leur réponse, montrés avant de la charger dans une plongée.
- **FormerTeam** : quand on prépare une plongée comme une autre, qui revient et à quel poste, avec ce qui se passera pour ceux dont il faut l'accord.
- **Invitations** : en tête des plongées et des équipes, seulement quand il y en a. « Accepter » est l'action principale. Le menu porte leur nombre, lu à voix haute en toutes lettres.
- **ViewNav** : plusieurs vues d'une même page, chacune à son adresse, soulignées de glace.
- **TextButton** : une petite action dans une ligne (« Stocker », « Retirer »), un mot souligné plutôt qu'une boîte ; elle agit aussitôt. `textLinkClass` donne le même air à un lien ou à un bouton de menu.
- **ReadySteps** : « Pour être prêt », ce qu'il reste à faire à un plongeur, dans l'ordre. Une étape faite est cochée en vert et le dit ; rien n'empêche de plonger sans. Le lexique s'ouvre au bas du panneau.
- **GlossarySheet** : les mots du jeu et de l'app, en groupes, dans la fiche latérale. S'ouvre depuis « Pour être prêt », le formulaire de la fiche et le menu du compte.
- **Fiche de plongée** : le briefing et ce qu'il faut vérifier, sa propre carte puis celles des autres, enfin les réglages de l'équipe. Sur ordinateur, ces réglages passent sous le briefing.
- **Écran de direct** : le timer (38px, en sépia), l'heure et la connexion perdue restent en haut ; un panneau par plongeur, avec son portrait (48px), le journal à droite sur toute la hauteur. Un plongeur voit d'abord son panneau en grand, puis l'équipe en résumé ; une bascule donne l'autre vue. À gauche du timer, une place toujours réservée nomme qui est à 0 PV (rouge) et qui dépasse son CPU (jaune). Les touches des programmes se lisent dans la marge du panneau actif, sans rien déplacer. Sur téléphone, une barre garde le timer et les PV de chacun sous le menu, avec « CPU +1 » sous le nom ; la bascule et « Organiser » tiennent dans une barre au-dessus du menu bas, « Clôturer » reste en haut.
- **TeamAlerts** : ces alertes, une par état, en pastilles de 24px : le libellé, les noms, puis « +2 » pour les autres. Un nom mène au panneau du plongeur. Faute de place, le nom du joueur se coupe en premier, jamais le libellé ni le nombre.
- **Plongée terminée** : le bilan à gauche (issue en étiquette, objectif, durée, équipe, PV à la clôture), le compte rendu puis le journal à droite, le partage sous le bilan. Sur téléphone, le partage passe avant le journal, qui peut être long. Le compte rendu s'écrit sur place, sans changer de page.
- **OutcomeTag, OutcomeChoice, OutcomeSelect** : l'issue d'une plongée. Demandée à la clôture sans être obligatoire, corrigée sur place dans le bilan. Vert pour une réussite, jaune pour une réussite partielle, rouge pour un échec ; les autres issues restent neutres, « Issue à préciser » comprise. Une phrase dit ce que veut dire le choix.
- **Fiche et profils** : la page de la fiche empile ce qui ne dépend pas d'un profil, puis les profils, le favori en tête ; les dernières modifications à droite. Un profil se remplit à côté du catalogue et s'enregistre d'un bloc ; dans la plongée, il se choisit au-dessus du chargement, avec l'étiquette « Profil non favori » s'il y a lieu.
- **Page partagée** : le direct puis la fiche, sans menu ni compte ni commande, sous une ligne qui dit « en lecture seule ».
- **Observateurs** : un panneau sous la composition de l'équipe, et un dialogue pendant la plongée, réunissent ceux qui regardent et le lien. Pour les autres, le même panneau dit qui regarde ; il n'apparaît que s'il y a quelqu'un ou un lien. Pendant le direct, une seule ligne à déplier (« 1 observateur, lien actif ») : le journal garde la place.
- **PV** : « 2 / 3 PV », vert, jaune puis rouge ; à 0, la pastille est pleine et tout le panneau du plongeur prend une bordure et un fond rouges.
- **Switch** : allume ou coupe aussitôt, glace quand c'est actif. Qui ne peut pas agir voit une pastille, pas un interrupteur grisé.
- **MenuPopup** : quelques actions rares sous un bouton (« Organiser », « Échanger »).
- **Journal** : le plus récent en haut, l'heure puis la phrase ; seules les blessures sont colorées. Relu après coup, il suit l'ordre des faits, au temps de la plongée.
- **Tag** : un mot sur l'état (« Non validé »), jamais une couleur seule.
- **Listes** : une ligne par élément, toute la ligne est le lien ; les colonnes se replient quand la liste manque de place, pas seulement l'écran.
- **ConfirmDialog** : avant ce que d'autres verront ou ce qui ne se rattrape pas ; il dit la conséquence. Entrée confirme ; `startsInField` l'ouvre sur son champ, sauf quand confirmer met fin à quelque chose. **LeaveGuard** retient un formulaire modifié.
- **RemovalDialog** : quelqu'un quitte l'équipe ; s'il la dirigeait, on dit d'abord qui prend la suite.
- **Announcement** : ce qu'une action vient de faire, pour les lecteurs d'écran seulement. Toujours présent dans la page, vide le reste du temps ; un message déjà visible n'est pas lu deux fois.
- **QueryState** : lecture en cours, échec avec « Réessayer », ou les données.
- **Scene** : le décor derrière toutes les pages, un pilier et ses anneaux. Il ne bouge pas ; les anneaux montent seulement d'un cran quand on va plus profond (`depthOf`). En direct il passe au sépia et s'assombrit. Pâle sous 1240px, absent sur téléphone.
- **Opening, DiveDescent** : la chute dans le puits. 1,6 s à l'ouverture, une fois par onglet, qu'une pression ou une touche termine ; 0,95 s en entrant dans une plongée en cours, sans rien bloquer.
- **AppShell** : le menu et la zone de travail. **SessionGate** : tout ce qu'on voit avant d'être connecté.

## Do's and Don'ts

### Do:

- Nommer un bouton par son action, une erreur par son problème et par sa sortie.
- Distinguer un serveur muet d'une déconnexion : ce ne sont pas les mêmes gestes.
- Garder le menu quand une page échoue ou n'existe pas.
- Écrire le mot ou le chiffre à côté de chaque couleur d'état.
- Donner 44px à ce qui se touche sur un écran tactile.

### Don't:

- Ne pas mettre de surtitre au-dessus d'un titre.
- Ne pas poser de barre de couleur sur un seul côté d'un panneau.
- Ne pas prendre un emoji en guise d'icône.
- Ne pas mettre un panneau dans un panneau.
- Ne pas imiter un terminal vert, ni ajouter de halo autour d'un élément ou de verre dépoli.
- Ne pas prendre le sépia pour autre chose qu'une plongée en cours.
- Ne rien faire bouger dans le décor, ni dans le coin du regard : un mouvement répond à un geste, là où il a lieu. Seule une attente tourne en boucle, sur ce qu'on a pressé ou à la place de ce qu'on lit.
