---
version: 1
slug: "src-ui-appshell-appshell-tsx"
primary_target: "src/ui/AppShell/AppShell.tsx"
related_targets: ["src/styles/theme.css","src/ui/Scene/Scene.tsx"]
---

# Coque de DC DeepDive

- **Scope:** the shell and every screen: menu, account, sign-in page, page header, lists, forms, dive preparation, live dive, sheets, dialogs, loading, error, empty and not-found states, opening sequence.
- **Mode:** Operate.
- **Audience:** netrunner players of Dreadcast, usually on a second screen or a phone, the game open beside it.
- **Job:** reach dives, saved teams, programs and divers in one move, and always know whether the app is linked and who is signed in.
- **Constraints:** features, copy and navigation untouched. French only, mobile and desktop equal. Failure is: harder to read, heavy, timid, or cliché (green code rain, neon everywhere, fake terminal).
- **References:** Avalon (Oshii), Code Lyoko, Neuromancer, Tron Legacy. Craft bar: KNX, Oniria, DC Simulator.

## Direction contract

- **THESIS:** The app is a place in the Grid, lit by one pillar. It refuses the violet dashboard it was, and colour as decoration: sepia means a dive is under way, nothing else.
- **OWN-WORLD:** Black glass ground, ice-white hairlines, 2px corners, Oxanium. Panel edges are brighter on the side of the pillar, as if it lit them. A ringed pillar stands still at the right edge. Sepia belongs to the live dive. Red, yellow and green are dive states, always with a word or a figure.
- **STORY:** The player falls down the shaft as the app opens, finds the same four places, and sees the light turn sepia when the team is in the Matrix.
- **FIRST VIEWPORT:** 200px menu on the left with an ice outline on the active entry; large page title and the ice action button on one line; lists in black panels; the live dive in sepia first; pillar at the right edge, bare black under the lists.
- **FORM:** The standard (canon) played straight as Tron Legacy, chosen by the user in the second round, sketch `.impeccable/mocks/decision/canon.html`. seed:49c9b860a149613f
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Motion

- Focal moment: the fall down the shaft, 1.6 s at opening (any press skips it), 0.95 s and never blocking on entering a live dive.
- Continuity: going to a deeper page passes through the current one; going back up reverses it. The rings of the pillar move with the depth.
- Feedback: every hover, press, wait and validation answers where it happens, never elsewhere.
- Stillness: chosen by the main recipient on 2026-12-30. No ambient motion, no floor grid; only a wait may loop, on what was pressed or read.
- Budget: the canvas serves the falls only; everything stops when motion is reduced.

## Open decisions

- None.
