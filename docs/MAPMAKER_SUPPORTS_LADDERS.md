# MapMaker: supports per bay, and the ladder tool (plans, 2026-12-12)

Two owner requests of 2026-12-12, queued after Dress 3.1. The owner answered "recs" to every choice below
(2026-12-12, relayed by the lead), so each line is the decision. Part A is built on `wip/mapmaker-supports-bays`
(map format v70; the area drag of item 1 is not: the bay's card has a whole-floor button instead). Part B, step 1, is built on
`wip/mapmaker-ladders` as a ladder in one run to the floor it reaches (the floors it passes are an open shaft); see
"Built so far" at the end.

## A. Supports per bay (S–M, map format v70)

Owner: "i would think per tile would also be helpful". Today Supports is one switch for the whole building
(Why this shape? → Supports).

1. **Two ways to switch, one stored thing.** Select a bay, or drag an area, of a raised floor: its card has
   "Supports here: on / off". Erase on a support post turns supports off for the bays that post carries.
2. **Shared posts.** A post stands on a corner shared by up to 4 bays: it and its beam go only when every hanging bay
   they carry is off, so the rest never loses a post. (What it stands on: docs/MAPMAKER_SHELL.md, "Supports"; Erase
   finds it on the levels from there up.)
3. **The Air check** names only the hanging bays whose supports are off ("Level 1: 3 bays stand in the air"), a
   warning as today, never a block.
4. **The building's switch** stays as "all off"; per-bay choices are kept under it and come back when it is turned on.
5. **Stored** as a per-storey list of bays without supports: a new optional field, so map format **v70** (claimed in
   HANDOFF when the work starts; identity migration).

## B. The ladder tool (M, three steps that can land separately)

Owner: "i would love a dynamic ladder tool that builds through several levels or adds onto any side (make easy towers
and verticality for structures)". Today the Build tool's Ladder is one storey in one bay, and the free Ladder piece is
1–24 m set by hand.

1. **Drawn by dragging up.** Build → Ladder, click the bay (inside) or a wall's outer side (outside), drag upward: the
   top snaps to each floor and roof it reaches and the card says "to Level 3" / "to the roof". A plain click still
   gives the one-storey ladder.
2. **Floors it passes:** a hatch at every floor (you can step off at each level), with "Stops: every floor / top
   only" on the ladder's card. Top only makes a closed shaft.
3. **Outside ladders** on any outer wall of a Build-tool building, up to a roof, balcony or tower top; the parapet or
   rail opens where it arrives (as `joinLanding` does for outside stairs). Refused, with the reason, where a door or
   window is in its way.
4. **Look:** rungs in the style's material (timber styles: wood; else steel). See-through safety hoops on outside
   ladders taller than 2 storeys: no cover, bullets pass.
5. **The free Ladder piece gets the same drag** (its height follows the pointer and snaps to the top of what it leans
   on, 1–24 m), for towers made from Parts and saved structures.
6. **Limit:** 6 storeys (24 m).
7. **Bots:** a bot-route test from the ground to the roof of a 3-storey ladder, and to each floor with "every floor"
   on. How bots take today's one-storey Build ladder is checked first.
8. **Map format:** a ladder through several storeys needs a stored rise or one ladder a storey written in one stroke;
   which is decided when building. A stored field takes **v71**.

Steps: (1) inside, several storeys, hatches; (2) outside ladders; (3) the free piece's drag.

## Built so far (part B)

- **Step 1, the run** (`wip/mapmaker-ladders`): Build → Ladder, press and drag up, 1 to 6 storeys; one tall ladder, the
  floors it passes open over its bay (with the stairwell's rails), the landing on the level it reaches. No new map
  field: the stair's `storeys` holds it, so **v71 is not taken**.
- **Step 2, outside ladders** (same branch): a ladder on open ground facing a building's outer wall goes up it, on a
  pad that joins the building, and arrives over the wall on a roof, balcony or open deck; refused where a door, window
  or open side is in its way, or where it would arrive at a wall. Not yet: safety hoops on tall ones (item 4).
- **Floors on the way: a hatch** (owner, 2026-12-12: "Should at least be able to jump off at any time"). A jump lets
  go of a ladder anywhere, but in a tower it dropped you down the open shaft. Now a floor a tall ladder passes is laid
  over its bay too, but for a hatch round the ladder (1.6 m wide, to 1.7 m out from the wall; `ladderHatches`,
  `LADDER_HATCH` in building.ts), with no rails: a jump at that floor lands on it, and walking into the hatch from the
  floor takes the ladder again. No movement change. A ladder standing alone or up an outside wall meets no floor on the
  way and keeps its open run (a jump there is a drop). Still not built: a bot link per floor (bots ride foot to top).
