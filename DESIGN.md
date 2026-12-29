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
  selection: '#4a3a80'
  action-danger: '#c0373d'
  action-danger-hover: '#a82c32'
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
  timer-compact:
    fontFamily: 'Inter Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '1.5rem'
    fontWeight: 600
    lineHeight: 1.1
    fontFeature: 'tnum'
  field-touch:
    fontFamily: 'Inter Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.5
  menu-label:
    fontFamily: 'Inter Variable, Segoe UI, system-ui, sans-serif'
    fontSize: '0.75rem'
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
    backgroundColor: '{colors.active-entry}'
    textColor: '{colors.text-strong}'
    rounded: '{rounded.control}'
---

# Design System: DC DeepDive

<!-- impeccable:design-map -->

Name: DC DeepDive
Colors: primary: accent-violet #a98bff; neutral: menu-ground #0b0d10; state: action-danger #c0373d; primary: action-violet #7c5ce0; primary: action-violet-hover #6b4bd0; primary: link-violet #b9a2ff (+18 more in the frontmatter)
Fonts: Inter Variable (gate-title, page-title, panel-title, body, timer, caption, timer-compact, field-touch, menu-label)
Type sizes: gate-title 1.5rem, page-title 1.25rem, panel-title 1.0625rem, body 0.875rem, timer 2.125rem, caption 0.8125rem, timer-compact 1.5rem, field-touch 1rem, menu-label 0.75rem
Spacing: 1 4px, 2 8px, 3 12px, 4 16px, 5 24px, 6 40px
Radius: control 6px, panel 8px, tag 10px
North Star: "Le poste de l'opérateur"
Elevation:

- Flottant: 0 12px 32px -8px rgb(0 0 0 / 60%)
- Voile: rgb(5 6 8 / 72%)

Don't:

- Ne pas mettre de surtitre au-dessus d'un titre.
- Ne pas poser de barre de couleur sur un seul côté d'un panneau.
- Ne pas prendre un emoji en guise d'icône.
- Ne pas mettre un panneau dans un panneau.
- Ne pas imiter un terminal vert ou néon, ni ajouter de halo coloré ou de verre.

Do:

- Nommer un bouton par son action, une erreur par son problème et par sa sortie.
- Distinguer un serveur muet d'une déconnexion : ce ne sont pas les mêmes gestes.
- Garder le menu quand une page échoue ou n'existe pas.
- Écrire le mot ou le chiffre à côté de chaque couleur d'état.
- Donner 44px à ce qui se touche sur un écran tactile.

Components (51): Button, PageHeader, PageBody, StatePanel, Modal, Panel, Columns, Facts, Fields, Stack, ErrorText, Note, ListPanel, Unseen, Gauge, RoleSelects, Avatar, PlayerAvatar, SidePanel, Sheet, SheetLink, SortHead, SortMenu, CrewPreview, FormerTeam, Invitations, ViewNav, TextButton, ReadySteps, GlossarySheet, Fiche de plongée, Écran de direct, TeamAlerts, Plongée terminée (+24 more in .impeccable/design-full.md)
Map: src/styles/theme.css
Map: src/utils/media.ts
Map: src/ui/Icon
Full: .impeccable/design-full.md (read a section when you need its detail)
