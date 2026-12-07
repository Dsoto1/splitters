# Tile Trigger: what we are making (one page)

Written 2026-12-07 from the owner's words of 2026-12-06: *"tile trigger, emphasis on the tile/grid system things are
built on, and in turn provides the 'trigger'/gunplay element around it."* Every feature, screen and plan is held to this
page. The detailed direction for each part lives in its own document (links at the end); this page does not repeat them.

## The game in two words

**Tile.** Everything in Tile Trigger stands on one grid. A map is laid out in **bays** (4 m squares; a classic tile is
2 × 2 bays) and **storeys** (4 m high). Rooms, walls, doors, stairs, floors, roofs, basements, cover and the routes
between them all sit on that grid, so a map is quick to make, easy to read and easy to change. Props, pickups and
spawns are placed more freely, but each still belongs to a bay and a storey. The grid is the thing a map maker learns
once and then uses everywhere: the Build tool, the Structure Designer, the plan view, the level strip and the checks all
speak in bays and storeys.

**Trigger.** The gunplay is built around that grid. The grid makes the spaces readable (how far that corridor is, which
wall is cover, where the high ground is), and the guns make those spaces matter: arcade responsiveness with ballistic
depth (docs/GUNPLAY_DIRECTION.md). A good Tile Trigger map is a grid of spaces with clear fights in them: lanes of
known length, cover at known heights, routes up and down, pickups worth running for.

**Make. Play.** The two halves of the game are one loop: build on the grid, play it straight away, see where the fights
happened, change it. The player's side (menus, matches, profile) and the maker's side (MapMaker) should feel like one
game, with the same words and the same grid.

## The checklist every feature is held to

Before a feature is planned, and again before it lands, answer these four. A "no" needs a reason written in the plan.

1. **Does it sit on the grid?** It snaps to bays and storeys, or reads from them, or reports in them (lengths in bays,
   heights in storeys). Free placement is fine for dressing, but the thing still knows its bay and storey.
2. **Does it serve the gunplay?** It changes where, how or why people fight (cover, lines of sight, routes, pickups,
   objectives, feel), or it helps someone make or understand those fights. Spectacle that gets in the way of reading a
   fight is a no (Readability > visual spectacle).
3. **Is it findable at the moment it's needed?** It appears where the user already is: on the thing they selected, on
   the hover card, in the problem that needs it, in the screen they are on. Not a tab, a menu and a scroll away.
4. **Does it earn its place?** One place per job. A new tool replaces or grows an old one; it never sits beside one left
   derelict (the owner's rule, 2026-12-02). If it adds a tab, a panel, a dialog or a menu entry, say what it removes.

Two standing rules come with every feature: plain words a new player understands, and calm effects (Reduce flashing:
docs/LOOK.md, "Reduce flashing"; CLAUDE.md, "Accessibility").

## The direction documents

- docs/GUNPLAY_DIRECTION.md: the feel the guns are tuned for (responsiveness > realism, fun > simulation); with
  docs/GUNPLAY_SPEC.md, the technical design.
- docs/MULTIPLAYER_DIRECTION.md: AWS coordinates, player machines compute; only the owner publishes maps; maps are
  declarative data; small recurring cost.
- docs/MAPMAKER_BUILD_TOOL.md (with docs/MAPMAKER_PARTS.md): building on the 4 m bay grid with parts; the phases.
- docs/STRUCTURE_DESIGNER.md: designing one structure on its own and placing linked copies on any ground.
- docs/LOOK.md: how the game looks, the flicker check and Reduce flashing.
- docs/EXPERIENCE_REVIEW.md: the whole-experience review of 2026-12-07 that measured today's MapMaker and menus against
  this page, and the shape proposed from it.
