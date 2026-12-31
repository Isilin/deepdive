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

<!-- impeccable:design-map -->

Name: DC DeepDive
Colors: primary: accent-ice #bfe3f2; live: live #d9a860; neutral: menu-ground #04060a; state: action-danger #c0373d; primary: action-ice #d6eef8; primary: action-ice-hover #ffffff; primary: link-ice #a6d8ee (+24 more in the frontmatter)
Fonts: Oxanium Variable (gate-title, page-title, sheet-title, panel-title, body, timer, caption, timer-compact, field-touch, menu-label)
Type sizes: gate-title 1.5rem, page-title 2rem, sheet-title 1.375rem, panel-title 1.125rem, body 0.9375rem, timer 2.375rem, caption 0.8125rem, timer-compact 1.625rem, field-touch 1rem, menu-label 0.75rem
Spacing: 1 4px, 2 8px, 3 12px, 4 16px, 5 24px, 6 40px
Radius: 2px (gauge cell 1px)
North Star: "La Grille"
Elevation:

- Flottant: 0 16px 40px -8px rgb(0 0 0 / 80%)
- Voile: rgb(2 4 6 / 78%)

Don't:

- Ne pas mettre de surtitre au-dessus d'un titre.
- Ne pas poser de barre de couleur sur un seul côté d'un panneau.
- Ne pas prendre un emoji en guise d'icône.
- Ne pas mettre un panneau dans un panneau.
- Ne pas imiter un terminal vert, ni ajouter de halo autour d'un élément ou de verre dépoli.
- Ne pas prendre le sépia pour autre chose qu'une plongée en cours.
- Ne rien faire bouger dans le décor, ni dans le coin du regard : un mouvement répond à un geste, là où il a lieu. Seule une attente tourne en boucle, sur ce qu'on a pressé ou à la place de ce qu'on lit.

Do:

- Nommer un bouton par son action, une erreur par son problème et par sa sortie.
- Distinguer un serveur muet d'une déconnexion : ce ne sont pas les mêmes gestes.
- Garder le menu quand une page échoue ou n'existe pas.
- Écrire le mot ou le chiffre à côté de chaque couleur d'état.
- Donner 44px à ce qui se touche sur un écran tactile.

Components (58): Scene, Opening, DiveDescent, Button, PageHeader, PageBody, StatePanel, Modal, Panel, Columns, Facts, Fields, Stack, ErrorText, ErrorDetail, UndoLine, ChoiceSelect, Roster, Note, ListPanel, Unseen, Gauge, RoleSelects, Avatar, PlayerAvatar, SidePanel, Sheet, SheetLink, SortHead, SortMenu, CrewPreview, FormerTeam, Invitations, ViewNav, TextButton, ReadySteps, GlossarySheet, GlossaryNote, Fiche de plongée, Écran de direct, TeamAlerts, Plongée terminée (+24 more in .impeccable/design-full.md)
Map: src/styles/theme.css
Map: src/utils/media.ts
Map: src/ui/Icon
Full: .impeccable/design-full.md (read a section when you need its detail)
