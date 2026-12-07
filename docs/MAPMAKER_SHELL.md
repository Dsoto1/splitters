# MapMaker's shell (MapMaker 2a: one grid and the shell)

What MapMaker 2a changed round the view (docs/QUEUE.md "2a One grid and the shell"; docs/EXPERIENCE_REVIEW.md 7.1,
8 and 9, answers 2, 3, 4 and 8). Nothing here is stored in the map: old maps load and play the same, and no map
format number changed.

## One grid, with names

- The **4 m bay grid is always on**, on the storey being edited; every second line (the 8 m tile) is stronger. View →
  Grid says "always" and can't be turned off (a browser that kept "grid off" from before shows it anyway). Full grid
  and Snap are as before.
- **Every bay has a name**: a row letter and a column number, "C4" (shared `editor/bayNames.ts`). Rows run from the
  map's north edge (A, B … Z, AA, AB …), columns from its west edge (1, 2 …). The edges are the playable boundary
  (the map's bounds, else its terrain); a map with neither (a sky map without a boundary) names the 40 × 40 bays round
  the middle. Bays outside have no name ("Outside the map").
- Where the names show: the column numbers along the north edge and the row letters along the west edge, in the view
  (every second bay, one atlas mesh, `edBayNames`) and in Plan view's margins; the status bar's **Bay C4** under the
  pointer; the pointer tag on the level ("Ground · C4"); the hover card ("bays C4 to D5" for a tile's cell, a
  building's bay); the Build tool's preview ("6 × 4 bays · 24 × 16 m · C4 to H7"); Plan view's scale bar ("· 5 bays");
  the counts start with the map's size ("40 × 40 bays · 160 × 160 m").

## New maps start with parts

- New map has **Start with**: *A room of parts* (the default: a 2 × 2-bay Room with a door in its south wall, made with
  the Build tool's own commands, round the spawn) or *An empty site* (the ground and the spawn). No tile room any more.
- MapMaker opens Build on **Parts**; Tiles is still a tab of Build.

## The File menu

One **File** button in place of the six file buttons (`fileMenu.ts`); the items keep the old ids:

| Item | What it does |
| --- | --- |
| New map… | the New map screen |
| Open… | saved maps, drafts and templates |
| Save (Ctrl+S) | the **first Save asks the name** (a dialog, the name pre-filled; a new name is one undoable rename); a saved map saves at once |
| Versions… | the map's last ten saves, Restore on each (a map never saved says so) |
| Export file / Import file… | as before |
| Play with friends… | saves the map (asking its name the first time; refused while it has errors), then the menu's Match Setup opens on it set to **Host online** (a join code and an invite link) |
| Publish… | the owner only |

## Test leaves the workspace bar

- The workspace tabs are Build, Props, Gameplay, Logic, Environment and Paths.
- **▶ Play test** (F5) and **▶ Here** (Shift+F5) stay on the top bar; Play test's **▾** holds the bots and their skill.
- **Bot test** is View → Bot test (and the tool bar's ⋯ menu); **Plan view** is View → Plan view, K, the ⋯ menu and
  the Plan button on the level strip.
- **Measure** is on Build's and Gameplay's tool bars, **Notes** and Bot hints on Gameplay's (a bar stays at ten tools for a laptop); every tool is also in the ⋯ menu.

## The Map card

Map settings became the **Map card** (the title, the rail's Map entry, the empty inspector's "Map card…"): the same
fields, moved into five folding sections (each remembered in this browser; About open at first):

1. **About**: name, description, category, size ("Built on" bays · storeys), picture, card shot, notes.
2. **Modes and players**: mode, also offered, team setup, players, players by mode.
3. **Rules**: weapon set, combat rules, bots, everything breaks, physics (gravity, falls), boundary.
4. **Look**: Structure and Ground themes, sky, time of day and weather, blood.
5. **Saves and publishing**: Versions, Export, Play with friends, Publish (owner); the map ID, tier and test map.

## Problems as pins

Each problem with a place on the map (its tile, thing or structure) is a **numbered pin** over the view, the number it
has in the Problems list (where pinned rows show their number in its colour; a thing with several problems has one pin, "2, 3", coloured by the worst); a click (with Select in hand; other tools reach through the pins to what they build or paint) selects and
frames it, as the list's row does (`problemPins.ts`). Map-wide problems have a number but no pin. Pins show for the level being edited
and below, not in Plan view or the Structure Designer, at most 40. They are steady badges (Reduce flashing: nothing
blinks or pulses), editor-only, never in play. View → Problems as pins turns them off (remembered in this browser).

## Tests

The e2e flow `editorshell` checks the new map's start, the bay names (status bar and view), the File menu's Save
naming and Versions, Play test's ▾, the Map card's sections and the pins. Flows written for the old tile starter get
it from `newMap(page, size)` (an empty site plus the one `core.room` tile, as old maps still have); `newMap(page,
size, { start: 'room' })` makes the new start.
