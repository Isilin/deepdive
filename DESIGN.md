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

# Design

<!-- impeccable:design-map -->

Name: DC DeepDive
Colors: menu-ground #0b0d10, canvas #101317, panel #161a20, active-entry #1b2129, raised #1e242c, border-subtle #252b33, border-strong #3a434e, border-control #6b7785, text-primary #e4e8ed, text-strong #ffffff, text-secondary #9aa5b1 (+10 more in the frontmatter)
Fonts: Inter Variable (gate-title, page-title, panel-title, body, timer, caption)
Type sizes: gate-title 1.5rem, page-title 1.25rem, panel-title 1.0625rem, body 0.875rem, timer 2.125rem, caption 0.8125rem
Spacing: 1 4px, 2 8px, 3 12px, 4 16px, 5 24px, 6 40px
Radius: control 6px, panel 8px, tag 10px
Components (29): Button, PageHeader, PageBody, StatePanel, Modal, Panel, Columns, Facts, Gauge, RoleSelects, Avatar, PlayerAvatar, SidePanel, Sheet, SheetLink, SortHead, SortMenu, CrewPreview, Invitations, ViewNav, TextButton, Fiche de plongée, Écran de direct, Plongée terminée, Fiche et profils, Page partagée, Observateurs, PV, Switch, MenuPopup (+6 more in DESIGN.md)
Map: src/styles/theme.css
Map: src/ui/Icon
Full: .impeccable/design-full.md (read a section when you need its detail)
