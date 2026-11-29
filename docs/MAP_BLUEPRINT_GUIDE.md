# Map blueprints: what to send for intake

For whoever designs top-down blueprints for future maps (owner's design agent, 2026-11-29). Blueprints are built in
MapMaker by hand or by a step list, never by a map script (CLAUDE.md, Maps), so they should speak MapMaker's units.

## The grid
- **One cell = 8 m square; one level = 4 m high.** Draw on an 8 m grid, label cells by integer (x, z) with **x to the
  east and z to the north**, origin (0, 0) at the map's centre; levels as 0 (ground), 1 (first floor at 4 m), 2 …, and
  -1 for basements. Build limit ±256 cells.
- Buildings, rooms and set pieces take **whole cells** (a few set pieces are 1×2 or 2×2). Anything finer (crates,
  cover, barrels, props, lights) is placed in metres inside a cell: give those as metres, or just mark them.
- One plan per level, same grid and same origin, so floors stack.

## What each blueprint should state
1. **Name, sector and slot** (docs/STORY_CAMPAIGN.md, docs/STORY_MAP_AUDIT.md): e.g. "Jade Empire, map 2", and whether
   it is a boss map, a convergence, or a merge (which old maps it replaces).
2. **Size and players:** footprint in cells, intended player count (e.g. 8v8, 14v50), and the modes (TDM, DM, CTF,
   KotH, Bomb, Elimination, waves).
3. **Theme / period and kits:** the look in a line, plus the style packs or MapMaker kits it should use if known
   (Gothic Estate, Medieval Village, Desert City, academy kit, tunnel kit, Ground theme painting).
4. **Per level plan:** rooms and outdoor areas, walls, **doorways and their widths**, windows that can be shot
   through, stairs and ramps (which way they rise), drops, ladders, jump spots, and roofs you can stand on.
5. **Gameplay marks:** team spawns (per team, a few each), objectives (flags, hills, bomb sites), pickups (weapons,
   health, armour, power-ups), the boss's arena and the local allies' start for campaign maps, routes (the main three
   lanes or loops), sniper spots and long sightlines, chokepoints, cover.
6. **Set pieces and specials:** traps and levers, breakable walls (and what they open), vehicles and their paths,
   portals, water, hazards, the convergence fault line (one half of the map, where it splits).
7. **References:** the real place or the photos it draws on (a Drive folder), and what must not be copied (other
   games' layouts are reworked to stand alone).

## Limits that save rework
- **People-sized spaces:** corridors and doorways at least 1.4 m wide (2+ m where bots pass each other; bots keep
  0.8 m from walls); headroom 2.6 m or more; a storey is 4 m.
- **Stairs:** about one 4 m level per straight flight of 8 m, or a switchback in one cell; a single step no higher
  than 0.5 m; slopes under about 40°.
- **Every space reachable on foot** (bots need a route), or marked as jump-only / sniper-only on purpose.
- **Sightlines:** mark any line longer than ~60 m; avoid spawns in view of the other team's spawns.
- **Budget:** big open maps are fine, but say where detail is dense (interiors) so it can be kept to the entity
  budget.

## Format
- An image per level (PNG/SVG) with the grid drawn and cell numbers on the edges, plus a short legend; or the same as
  a simple table/JSON list of cells per level (`x, z, level, what`). Both are easiest to turn into a MapMaker step
  list. Put them in a Drive folder per map and say which map they are for.
