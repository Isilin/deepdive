---
version: 1
slug: 'src-ui-appshell-appshell-tsx'
primary_target: 'src/ui/AppShell/AppShell.tsx'
related_targets: ['src/styles/theme.css']
---

# Coque de DC DeepDive

- **Scope:** the shell shared by every screen: menu, account, sign-in page, page header, loading, error, empty and not-found states.
- **Mode:** Operate.
- **Audience:** netrunner players of Dreadcast, usually on a second screen or a phone, the game open beside it.
- **Job:** reach dives, saved teams, programs and divers in one move, and always know whether the app is linked and who is signed in.
- **Constraints:** French only, mobile and desktop equal, account required except for shared dives (later step).
- **Reference:** `docs/ecran-direct.html`, the sketch the user chose.

## Direction contract

- **THESIS:** A console that stays out of the way of a dive: the menu is narrow and quiet, the work area owns the screen. It refuses the neon-on-black hacker terminal of the genre.
- **OWN-WORLD:** Near-black blue-grey ground, panels one step lighter with a 1px border and 8px corners, Inter with tabular figures, one violet accent for the main action and the active element, three stacked chevrons as the mark of depth. Red, amber and green are kept for dive states and always carry a word or a figure.
- **STORY:** The player signs in with the account they already have, sees the four places of the tool, and reads in plain netrunner words what is there, what is missing and what to do when the link drops.
- **FIRST VIEWPORT:** Desktop: 200px menu on the left, mark and name on top, four entries, account at the bottom; an 80px page header holds the title and the main action on the right; panels fill the rest. Mobile: mark and account on top, the four entries in a bottom bar within thumb reach.
- **FORM:** The standard (canon) dark panel console, chosen by the user on the decision page over the dealt directions. seed:46e46f8361ee7900
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Open decisions

- Wording and look of the shared read-only dive, seen without the menu (step 5).
