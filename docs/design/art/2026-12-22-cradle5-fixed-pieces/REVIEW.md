# CRADLE-5 · look D on a mapmaker's own structures: what is missing, and the tool changes for review

22 Dec 2026 · the cradle5-routes helper (lane A) · for GPT and the owner.
Evidence, file:line, commands: `README.md` here. Every check: `results.json`. Pictures: `sheets/`.

Nothing is built, no style is switched on, no map was opened: every fixture is a plain wall or room on a new empty
map. Builds: main `104c7b02d`, the lost-edits fix `d170c5b58`, main with a throwaway D style. Software rendering.

## 1. What holds today

Look D is three kinds of trim a style gives a building: frieze, damp foot, cornice. Trim is worked out from a
building's bays and never stored, so it reaches building data and nothing else.

- **In full:** a room from the Build tool (2 × 1 bays: 48 pieces = 12 frieze, 24 damp, 12 cornice; the same in a
  Play test); a structure from the Structure Designer (two storeys: 60).
- **In part:** a free-standing Build-tool wall (8 m: 12; frieze on both faces, damp on one, no cornice).
- **Not at all (0):** an own set piece of free blocks (a fixed piece); an own piece of kit tiles and props; a
  building saved together with anything else; a building after Explode; a D building after "Save as my style…".
- Nothing wears D until a style gives `frieze`, `damp` and `cornice`. No shipped style does.

## 2. Missing capabilities

1. **Trim on a fixed piece.** No route. Paint on one copy, "Use style role", "Make option", a copy's Materials and a
   style of your own each change a whole part's material and nothing else (41 of 41 checks on each of two builds).
   Nothing bands part of a face.
2. **Kit tiles.** No trim, and fixed finishes: paint is stored and the status line marks it as shown, but the picture
   does not change.
3. **D without a shipped style.** A style of your own holds roles only. "Save as my style…" drops a building's trim
   without a word; in shipped styles too (Imperial Arena: 24 pieces → 0).
4. **Shapes the Build tool cannot make:** a wall other than 0.5 m thick; a height other than 4 m, 3.5 m under a slab
   or the 1.1 m half wall; a wall off the 4 m bay lines or not at a quarter turn; a leaning wall; a solid terrace of
   a free height; an opening of a free size; a span other than a roof slab over whole bays.
5. **A lopsided free-standing wall:** damp on one face, no coping. A ceiling on posts, a deck, steps, seats and a
   half wall take no trim.
6. **Mixtures.** A free block drawn in the Structure Designer is lost on Save (lane A's DESIGNER-LEFTOUT). A building
   saved with a block becomes blocks.
7. **Keeping an edit of the piece.** One more copy from My set pieces puts the library's older version back on every
   copy, on both builds (lane A's OWN-PIECE-PLACE; its fix is not on main, not tried here).

## 3. The stand-in is not an equivalent

On the neutral copy only: each wall block cut at 0.6 and 3.0 m, a darker foot, a jade band, a limestone coping. An
8 m wall goes from 4 solid blocks and collision boxes to 16, a room of 2 × 1 bays from 20 to 44; real D adds none.
It also looks different (sheets 6 to 8): a hard line where the damp fades in steps; a band flush with the wall, cut
whenever its foot or start is off the 0.5 m grid; foot, band and coping on every face, indoors too; a band and a
foot that stay when the style changes. It stays ruled out, for every map.

## 4. Tool changes, for separate review (none built, none started)

| | What the mapmaker does | Format number | Shipped content | Size | Does not cover |
|---|---|---|---|---|---|
| **F1** a wall mark on a block of your own set piece | marks an upright block as a wall and chooses its faces; the copy's style dresses it, drawn only | yes | none | **M** | kit tiles; blocks with openings, tilted or exploded |
| **F2** trim kept in a style of your own | a) "Save as my style…" keeps the trim worn. b) a Trim section to author it | yes | none | a) S–M, b) M–L | fixed pieces: they still need F1 |
| **F3** a style switch alone | nothing new | no | **an existing style: every building that wears it changes, shipped maps too (not counted).** A new style: nothing | S | fixed pieces, kit tiles, saved styles |
| **F4** fixed blocks made into building walls | "Make it a structure" | no | none | L | all of 2.4: only blocks on bay lines, 0.5 m thick and storey-high convert |
| **F5** kit finishes that follow the style, off by default | a switch on a tile or piece | yes | none while off | M–L | trim |

Code, tests and pictures for each: README, section 7. Found on the way, no number needed: **F6** "Save as my style…"
says when trim will not be kept (S). **F7** Structure paint refuses a kit tile's fixed finish instead of storing
paint that is never drawn (S; a bug for lane A to judge). **F8** a free-standing wall gets damp on both faces and a
coping (S–M; it changes free walls in the four shipped trim styles). **F9** is OWN-PIECE-PLACE, under way.

**Why F1 is M, not "S to M".** The lead's note sends marked blocks "to the same code that dresses a building's
walls". That code reads a building's bays, outline and roof; a lone block has none. F1 needs its own band builder
and rules: which trim kinds a marked face takes (the four shipped trim styles would dress it too), joints, the
damp's shade on a block with its own material, turned blocks. Each needs a test and a picture.

**Risks, F1 and F2.** Collision is untouched while the pieces stay drawn only (the D room: 20 collision boxes from
20 blocks, none from 40 pieces). A marked 4 m face would take about 7 pieces and a map plays 16,384 at most, so a
piece needs a cap, as a building has (2,048). A marked wall under a roof needs its own "no line of sun" pictures.

## 5. v80, v81, v82 and the word "trim"

- **v82's block and F1's mark are opposites.** `docs/MAPMAKER_BLOCKS.md` plans v82 as `"trim": true` on a thin
  block, which is then only drawn: a block leaves collision and nothing is added. F1 leaves the block solid and adds
  drawn-only pieces from the style. v82 is no route to D: its blocks are placed by hand, follow no style, and a
  0.5 m band is over its "0.4 m at most, two ways".
- **One number can carry both only if they land together:** a build that knows the number but not the second field
  drops it on Save (checked: today's loader drops an unknown key without a word, and refuses the file as v80). F1
  with F2a is the natural pair.
- **Naming.** "Trim" already means a material role, a paint slot, the drawn-only box kind, a style's bands and v82's
  flag. F1's field should say what the block is: `wall`, with its faces; never `trim`.
- **v80 is named three times:** free in HANDOFF's table, landing 3 in MAPMAKER_BLOCKS.md, and for F2 in
  MAPMAKER_DRESS.md (line 80).

## 6. Recommendation, alternatives, consequences

**Recommendation.** Decide D on the houses first: nothing shows until a style gives it (F3, the owner's go). After
that, a wall redrawn with the Build tool takes D where its shape is a bay wall; 2.4 lists what is not. If fixed walls
are to wear D, F1 is the smallest change that does it: size M, its own review, its rules written first, with F2a on
the same number (F2a ends a loss that exists today). F6 and F7 need no decision. F4: not recommended. F5: only if
terraces and stairs are to change at all.

| Choice | Consequence |
|---|---|
| A. F3 only | No tool work. Buildings and designed structures wear D. Fixed pieces and kit tiles stay plain beside them (sheets 6 to 8) |
| B. F3, then F1 with F2a | Fixed walls can wear D. One format number, M of work, tests and pictures. Kit tiles still plain |
| C. The Build tool reaches more shapes (MAPMAKER_BLOCKS.md, section 8, question 5) | Hand-made walls become building walls and take every trim rule. Large; overlaps the building-blocks plan |

**The owner's decisions, not presumed here:** switching D on in a style, and whether in an existing style or a new
one; a new capability (F1; F2b lets every mapmaker author trim); a format number; whether a kit's carved stone may
ever follow a style (F5); which fixed walls should wear D at all.

## 7. GPT review request

- **Item:** CRADLE-5 (with MAPMAKER-BLOCKS, v80 to v82).
- **Question:** (1) Is a wall mark on a block of an own set piece (F1) the right smallest change for D on hand-made
  walls, or should those walls come through the Build tool (MAPMAKER_BLOCKS.md, section 8, question 5)? (2) If F1:
  its rules for faces, trim kinds and joints; one number shared with F2a; a field name that cannot be read as v82's
  `trim`. (3) Who holds v80?
- **Recommendation:** review F1 as its own item after D is decided on the houses; size it M; pair it with F2a; take
  F6 and F7 into a fix batch without waiting; leave F4 and F5.
- **Evidence:** this folder: `README.md` (the answer table, file:line, commands), `results.json` (188 browser
  checks, all pass, each with its build; 8 headless files), sheets 1 to 9, the scripts.
