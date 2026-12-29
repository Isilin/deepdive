---
name: DC DeepDive
description: Console sombre à panneaux pour préparer et suivre des plongées dans la Matrice
colors:
  menu-ground: '#0b0d10'
  canvas: '#101317'
  panel: '#161a20'
  active-entry: '#1b2129'
  raised: '#1e242c'
  border-subtle: '#252b33'
  border-strong: '#3a434e'
  border-control: '#6b7785'
  text-primary: '#e4e8ed'
  text-strong: '#ffffff'
  text-secondary: '#9aa5b1'
  accent-violet: '#a98bff'
  action-violet: '#7c5ce0'
  action-violet-hover: '#6b4bd0'
  link-violet: '#b9a2ff'
  danger: '#ff8f8f'
  danger-surface: '#421d20'
  warning: '#f3c14f'
  warning-surface: '#3b2f14'
  success: '#5fdc9f'
  success-surface: '#17362a'
typography:
  gate-title:
    fontFamily: 'Inter Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '1.5rem'
    fontWeight: 650
    lineHeight: 1.25
  page-title:
    fontFamily: 'Inter Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '1.25rem'
    fontWeight: 650
    lineHeight: 1.3
  panel-title:
    fontFamily: 'Inter Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '1.0625rem'
    fontWeight: 650
    lineHeight: 1.3
  body:
    fontFamily: 'Inter Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: 'tnum'
  timer:
    fontFamily: 'Inter Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '2.125rem'
    fontWeight: 600
    lineHeight: 1.1
    fontFeature: 'tnum'
  caption:
    fontFamily: 'Inter Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '0.8125rem'
    fontWeight: 400
    lineHeight: 1.5
rounded:
  control: '6px'
  panel: '8px'
  tag: '10px'
spacing:
  '1': '4px'
  '2': '8px'
  '3': '12px'
  '4': '16px'
  '5': '24px'
  '6': '40px'
components:
  button-primary:
    backgroundColor: '{colors.action-violet}'
    textColor: '{colors.text-strong}'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '38px'
  button-primary-hover:
    backgroundColor: '{colors.action-violet-hover}'
  button-secondary:
    textColor: '{colors.text-primary}'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '38px'
  panel:
    backgroundColor: '{colors.panel}'
    rounded: '{rounded.panel}'
    padding: '24px'
  menu-entry-active:
    backgroundColor: '{colors.active-entry}'
    textColor: '{colors.text-strong}'
    rounded: '{rounded.control}'
---

## Overview

Une console qui s'efface devant la plongée : un menu étroit et calme, une zone de travail qui prend l'écran. Elle sert le plus souvent sur un second écran, à côté du jeu, dans une pièce sombre : d'où un thème sombre unique. L'interface est standard ; ce sont les mots qui parlent comme un outil de netrunner (« Liaison coupée », « Aucun nœud à cette adresse »), sans jamais gêner la compréhension.

L'outil refuse le terminal vert ou néon des interfaces de pirate.

Les valeurs vivent dans `src/styles/theme.css`.

## Colors

- **Fonds** : du plus profond au plus proche, le menu, la page, le panneau, l'entrée active, puis ce qui flotte (menus, dialogues).
- **Violet** : `accent-violet` pour la marque, les jauges et l'icône active ; `action-violet` pour l'action principale ; `link-violet` pour les liens et l'anneau de focus. C'est le seul accent, distinct du cyan de DC Simulator et de l'or de KNX.
- **Rouge, ambre, vert** : réservés aux états d'une plongée et aux erreurs, toujours doublés d'un chiffre ou d'un mot. Un rouge plein (`--action-danger`) ne sert qu'à confirmer une perte définitive.
- Le texte secondaire reste au-dessus de 4,5:1 sur tous les fonds.

## Typography

Inter seule, servie par l'app. Les titres montent en graisse (650) plus qu'en taille. Les chiffres sont tabulaires partout : le timer, les PV et le CPU changent sans faire bouger la ligne. Un texte ne dépasse pas 65 caractères de large.

## Layout

- **Ordinateur** : menu de 200px à gauche, compte en bas du menu ; en-tête de page de 80px, titre à gauche et action principale à droite ; panneaux espacés de 16px.
- **Téléphone** (760px et moins) : la marque et le compte passent en haut, les quatre entrées dans une barre basse avec leur icône, les panneaux s'empilent. Les contrôles passent de 38 à 44px, les cases à cocher à 24px, l'interrupteur à 44 × 26px ; un nom qui ouvre une fiche se touche sur 44px de haut sans prendre plus de place. Ces tailles valent pour tout écran tactile (`pointer: coarse`), tablette comprise.
- **Téléphone couché ou fenêtre basse** (600px de large au moins, 500px de haut au plus) : pas de barre en bas ; le menu devient une colonne de 88px, icône et mot, et l'en-tête du direct une seule ligne. Les deux requêtes sont dans `src/utils/media.ts` (`PHONE`, `COMPACT`) ; les feuilles de style les recopient.
- **Barres fixes** : ce qui prend le focus au clavier s'arrête toujours entre elles, jamais dessous. Une nouvelle barre fixe ou collante déclare sa hauteur (`scroll-padding`, `scroll-margin`).
- **Focus** : il ne retombe jamais sur la page. Un bouton qui emporte sa ligne le laisse au même bouton de la ligne suivante, sinon au titre de la liste (`useLineFocus`) ; une page qui s'ouvre le donne à son titre. Ce que fait une action se dit aussi aux lecteurs d'écran (`Announcement`).

## Elevation & Depth

La profondeur vient des fonds et d'une bordure de 1px. Seul ce qui flotte (menu du compte, dialogue) porte une ombre, décalée et douce. Ni halo coloré, ni verre.

## Shapes

8px pour les panneaux, 6px pour les contrôles et les entrées de menu, 10px pour les étiquettes d'état. Marque : trois chevrons vers le bas, de plus en plus étroits. Icônes dessinées dans une boîte de 24px, trait de 1,75, bouts ronds (`src/ui/Icon`).

## Components

- **Button** : une action principale par écran, les autres en secondaire. `danger` confirme seulement ce qui ne se récupère pas (`isDestructive` sur ConfirmDialog) ; dans un menu, `MenuDangerItem` vient en dernier, après un trait. Pendant l'attente, le bouton se désactive et son texte dit ce qui se passe.
- **PageHeader, PageBody** : ouvrent chaque page ; le titre nomme aussi l'onglet du navigateur. Les actions trop larges passent sous le titre.
- **StatePanel** : un panneau qui parle à la place des données (vide, en erreur, introuvable), avec l'action qui en sort.
- **Modal** : seulement pour ce qui mérite d'interrompre. Sur téléphone, ancré en bas, coins hauts arrondis, au-dessus du clavier.
- **Field, TextInput, TextArea, SelectInput, CheckField, ChoiceGroup** : libellé au-dessus, aide et erreur dessous ; « facultatif » se dit à côté du libellé. L'erreur s'affiche à l'envoi et le premier champ fautif prend le focus. Un formulaire qui ressemble à un écran où tout s'enregistre seul dit « Modifications non enregistrées » au-dessus de son bouton (`isUnsaved`). Texte en 16px sur téléphone, sinon iOS agrandit la page.
- **Panel, Columns, Facts** : une fiche se lit en deux colonnes, l'essentiel chiffré à gauche (320px) ; sous 1040px il passe en premier. À côté d'une longue liste, la colonne étroite suit le défilement (`asideFollows`), et la recherche reste en haut de la liste.
- **Gauge** : une case par classe de programme, en violet, puis en ambre au-delà de la capacité ; le chiffre et « Dépassé de 1 » sont toujours écrits.
- **RoleSelects** : le poste d'un joueur, puis la case « Chef » en plus du poste, grisée pour l'opérateur.
- **Avatar, PlayerAvatar** : l'image de la persona, là où elle se montre ; le portrait du jeu partout ailleurs, ou l'initiale.
- **SidePanel, Sheet, SheetLink** : la fiche d'un programme ou d'un plongeur s'ouvre à droite de la page (520px), qui reste utilisable : une autre ligne remplace la fiche. Sur téléphone, elle couvre tout l'écran. Là où le nom est déjà un interrupteur, une icône « i » ouvre la fiche. Jamais depuis un dialogue : elle s'ouvrirait dessous. Créer et modifier gardent une page entière.
- **SortHead, SortMenu** : les titres de colonnes trient, un second clic inverse ; une flèche violette montre le sens. Sans la place pour des colonnes, une liste « Trier par » et un bouton de sens.
- **CrewPreview** : les membres d'une équipe, leurs postes et leur réponse, montrés avant de la charger dans une plongée.
- **Invitations** : en tête des plongées et des équipes, seulement quand il y en a. « Accepter » est l'action principale. Le menu porte leur nombre, lu à voix haute en toutes lettres.
- **ViewNav** : plusieurs vues d'une même page, chacune à son adresse, soulignées de violet.
- **TextButton** : une petite action dans une ligne (« Stocker », « Retirer »), un mot souligné plutôt qu'une boîte ; elle agit aussitôt.
- **Fiche de plongée** : le briefing et ce qu'il faut vérifier, sa propre carte puis celles des autres, enfin les réglages de l'équipe. Sur ordinateur, ces réglages passent sous le briefing.
- **Écran de direct** : le timer (34px), l'heure et la connexion perdue restent en haut ; un panneau par plongeur, avec son portrait (48px), le journal à droite sur toute la hauteur. Un plongeur voit d'abord son panneau en grand, puis l'équipe en résumé ; une bascule donne l'autre vue. À gauche du timer, une place toujours réservée nomme qui est à 0 PV (rouge) et qui dépasse son CPU (ambre). Les touches des programmes se lisent dans la marge du panneau actif, sans rien déplacer. Sur téléphone, une barre garde le timer et les PV de chacun sous le menu, avec « CPU +1 » sous le nom ; la bascule et « Organiser » tiennent dans une barre au-dessus du menu bas, « Clôturer » reste en haut.
- **Plongée terminée** : le bilan à gauche (issue en étiquette, objectif, durée, équipe, PV à la clôture), le compte rendu puis le journal à droite, le partage sous le bilan. Sur téléphone, le partage passe avant le journal, qui peut être long. Le compte rendu s'écrit sur place, sans changer de page.
- **Fiche et profils** : la page de la fiche empile ce qui ne dépend pas d'un profil, puis les profils, le favori en tête ; les dernières modifications à droite. Un profil se remplit à côté du catalogue et s'enregistre d'un bloc ; dans la plongée, il se choisit au-dessus du chargement, avec l'étiquette « Profil non favori » s'il y a lieu.
- **Page partagée** : le direct puis la fiche, sans menu ni compte ni commande, sous une ligne qui dit « en lecture seule ».
- **Observateurs** : un panneau sous la composition de l'équipe, et un dialogue pendant la plongée, réunissent ceux qui regardent et le lien. Pour les autres, le même panneau dit qui regarde ; il n'apparaît que s'il y a quelqu'un ou un lien. Pendant le direct, une seule ligne à déplier (« 1 observateur, lien actif ») : le journal garde la place.
- **PV** : « 2 / 3 PV », vert, ambre puis rouge ; à 0, la pastille est pleine et tout le panneau du plongeur prend une bordure et un fond rouges.
- **Switch** : allume ou coupe aussitôt, violet quand c'est actif. Qui ne peut pas agir voit une pastille, pas un interrupteur grisé.
- **MenuPopup** : quelques actions rares sous un bouton (« Organiser », « Échanger »).
- **Journal** : le plus récent en haut, l'heure puis la phrase ; seules les blessures sont colorées. Relu après coup, il suit l'ordre des faits, au temps de la plongée.
- **Tag** : un mot sur l'état (« Non validé »), jamais une couleur seule.
- **Listes** : une ligne par élément, toute la ligne est le lien ; les colonnes se replient quand la liste manque de place, pas seulement l'écran.
- **ConfirmDialog** : avant ce que d'autres verront ou ce qui ne se rattrape pas ; il dit la conséquence. **LeaveGuard** retient un formulaire modifié.
- **QueryState** : lecture en cours, échec avec « Réessayer », ou les données.
- **AppShell** : le menu et la zone de travail. **SessionGate** : tout ce qu'on voit avant d'être connecté.

## Do's and Don'ts

- Nommer un bouton par son action, une erreur par son problème et par sa sortie.
- Distinguer un serveur muet d'une déconnexion : ce ne sont pas les mêmes gestes.
- Garder le menu quand une page échoue ou n'existe pas.
- Pas de surtitre au-dessus d'un titre, pas de barre de couleur sur un seul côté d'un panneau, pas d'emoji en guise d'icône.
- Pas de panneau dans un panneau.
