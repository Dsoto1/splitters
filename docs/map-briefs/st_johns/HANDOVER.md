# St. Jasper's: the handover from lane B to lane A

Written 25 December 2026 by the campus session (lane B, `claude/cool-allen-ckicpb`), for somebody who has never seen this campus. **The owner's direction, 25 December, 19:56 UTC** (oversight list,
`wip/gpt-engine-audit`, MASTER.md, "Lane coordination"): lane A takes the next campus work, beginning with the dorm floors; lane B finishes what is under way.

> **State of 26 December, 08:36:46 UTC (lane A).** The map and this folder are lane A's since 00:11:08 UTC. **On main since 08:36:46 UTC (`f2f110fb50`): our campus round, map content `eb8097f434b6`.** (Before it `ebd931bd0`, content `de9c985e4a38`, steps 37 to 39: section 2 is done.)
> The scripts, the lists that still wait and the two pages they lean on (`CAPACITY.md`, `BUILDINGS.md`) lie in this folder now, as they were on `claude/cool-allen-ckicpb` at `65f501027`.
> **The campus round** holds the third set of pieces (section 5 is done), the tower's piece and four steps on the map:
> 40 `dorm-floors` (seed 235), 41 `drill-course` (205), 42 `rappel-tower` (206), 43 `west-wing-foot` (236: one stone foot over the two short ends beside the low west wing's arch), and `steps-42-coverage.json` (207) on the coverage map. The next free step number is 44, the next free seed 237.
> **The dorm floors are played** (lane B's campus session, 128 matches beside today's map, docs/verify/2026-12-26-stj-campus/dorm-floors.md on `claude/cool-allen-ckicpb`): nothing worse, land them as they are. **For the day the lowered starts are asked about:** the two starts in the ground-floor hall, `spawn_2902` and `spawn_2903`, 23 m apart, see each other now; it matters in deathmatch only (7 of 108 killed there within 5 s, 4 of 124 before). `spawn_2903` in the nearest bedroom would settle it. The campus session's page on all 41 starts (`starts.md` there) finds a worse place: the five round x 172 to 192, z −20 to 1 (10 of 187 arrivals killed within 5 s; `spawn_2935` stands 2 m from `spawn_2911`), and most early deaths in a full match's first moment. **Since then (04:02 UTC 26 December):** spreading those five gains nothing and is dropped, `spawn_2903` stays, and the four starts that hang about a metre are being asked again on 64 fresh deathmatches, because more players died early with them set down (`starts-draft.md` there). Nothing is laid, nobody is asked before that run is over; no start moves without the owner's yes.
> Main's map now: 2,857 solid blocks of 3,000, 1,447 props of 1,500, 120 kinds of 120, 220 lights of 256, 132 draws of 136. Rows 1 to 8 of section 4 still need the owner's yes; row 9 is on main with this round, without list 208 (out for good, lane B 26 December, 00:28 UTC).
> **"Settle all props on ground" may be pressed on this map again** (LOGS-ON-LOGS and BED are on main with the round): it leaves the furnishings on their floors where they stand. Until then it lifted some twenty of them.
> **The lists that wait give their own numbers with the round's rules as well, but the churchyard's:** one row of headstones stands 1 cm higher (`landing-own.tsv` has both numbers).
> **Both landings rehearsed as they will land, on main 763c8949c** (26 December, 13:30 to 13:39 UTC, `land-parts.sh … rehearsal halls rest`, Architecture's lists of 914709cea: the two tufts off the gym's roof, the old church's door stone gone): fourteen parts, a commit each, every list its own number; at the end 2,921 solid blocks, 1,494 props, 118 kinds, 224 lights, 131 draws, no trap, 1,888 of 1,888 ways. Lane B's Architecture session counts the same.
> **Everything that waits, laid in a row on today's main** (26 December, 09:31 UTC, main f2f110fb5 with the bedroom for four; the halls by `landing.sh` with `OWNER_YES=rehearsal`, the rest by `join-all.sh` from `gym` to `gate`): every step finds its piece; after the halls 2,840 solid blocks, 1,493 props, 118 kinds, 222 lights, 130 draws, after the gate 2,922, 1,494, 118, 224 and 131, all under their limits; 1,888 of 1,888 ways stand after the halls and at the end. Walked on the copy with the five halls (10:20 UTC): a small, a standard and a large body between 20 places in Aldergrove's upper hallway, bedroom, common room and officers' room, 760 walks each, all arrive; bodies moving at random 40 s each, none that couldn't leave. Its rooms, front and hallway looked at on Low, the bedroom and the front on High: right. Before the gym lands, the bots' ladder mend (LADDER-FROM-BEHIND, QUEUE) has to be on main.
> **All five halls laid on a copy of the round joined with lane B's gameplay round 12** (26 December, 06:31 UTC, `landing.sh` with `OWNER_YES=rehearsal`): every list its own number, at the end 2,840 solid blocks, 1,493 props (three fewer than with the study), 118 kinds, 222 lights, 130 draws; 1,888 of 1,888 ways, no trap, the map check OK. Nothing of it is on the map: it waits for the owner's yes.
> **The halls' stair landings** show plaster on their open side with the round, a floor's edge of 10 cm on it, and stop shots as before (STAIR-STRIP). The window before the upper flight at Harlan Pryce's ends stays (STAIR-AT-WINDOW).

- **The map's one writer** is this session until steps 37 to 39 are on main. Then lane B's lead writes the moment into HANDOFF, and `maps/st_johns.json`, this folder, `content/setpieces/campus.json` and `content/tiles/core.json` are lane A's.
- **Order of reading:** this page, [the sum of everything that waits](../../verify/2026-12-25-sum/README.md), `STATUS.md` (row by row, with every page and picture), `scripts/README.md`.
- **The other sessions' branches,** where some lists live: `wip/stj-athletics` (seen at `c3f178cfcf`), `wip/stj-architecture` (`0d454a594d`), `wip/stj-capacity` (`f1be7a6916`). They are not on main: fetch them, and don't let them be pruned before their lists have landed.

## 1. What is on main

Main `f2f110fb50`, map content `eb8097f434b6`: 2,857 solid blocks of 3,000, 1,447 props of 1,500, 120 kinds of 120, 220 lights of 256, 132 draws of 136. Steps 20 to 36 have been looked at on main and are right; steps 37 to 43 were looked at before they landed, on main's own build not yet.

| Steps | What | Landed |
|---|---|---|
| 20 | the Sentinel Chapel, first version | 24 December, `adf661a1f` |
| 21 to 23 | old furniture out of five halls; the chapel's second version, inside and outside | 25 December, `c986655dc` |
| 24 | the tennis court | with it |
| 25 to 30 | the map's nine first buildings: the old parish church, the hall and the health center, the six houses | `98d6afb43` |
| 31 to 33 | Harlan Pryce's new middle and west wing, our own showers | `75f2e3057` |
| 34 | small mends: chapel, Harlan Pryce's pier, the court's lines | with it |
| 35 | what a walk through the first buildings found | `b4d00ab589` |
| 36 | one lamp post, with lane A's joined paths | `811eeb23ce` |
| 37 to 39 | the houses' back doors, Harlan Pryce's walk and the belfry's front | `ebd931bd0` |
| 40 to 43 | Harlan Pryce's open dorm floors, the drill course, the red rappelling tower, the west wing's stone foot ([page](../../verify/2026-12-26-campus-round/README.md)) | `f2f110fb50` |

## 2. What is still ours to land: steps 37 to 39

In lane B's next turn. It needs no new piece and no further yes. In a checkout of main:

```bash
bash docs/map-briefs/st_johns/scripts/landing.sh <checkout> backdoors
```
```bash
git add -A maps CHANGELOG.md packages/shared docs && git commit -m "St. Jasper's: the houses' back doors"
```
```bash
CEILINGS=no bash docs/map-briefs/st_johns/scripts/landing.sh <checkout> prycewalk
```

| Step | List | Its landing's own number |
|---|---|---|
| 37 | `draft-front-back-doors.json`, seven open leaves in the houses' back doorways | `ac977a1113f0` |
| 38, 39 | `draft-pryce-walk.json` (17 steps) and `draft-front-belfry.json` (8) | `552fbaa402e9` |

The map after both: content `de9c985e4a38`, 2,791 blocks, 1,444 props, 120 kinds, 222 lights, 131 draws. Checked: map check, no trap for bots, 1,888 of 1,888 ways, no two faces in one plane, High and Low looked at. The 54 test files that
read this map were green with the three ceiling lamps in; without them the map differs by those lamps only. `CEILINGS=no` is final (lane B's lead, 20:09 UTC). **Left after it lands:** look at it once on main.

## 3. The dorm floors: what lane A needs to know before the first step

**The owner's feedback, 25 December, 19:30 UTC, as the oversight list has it:** one continuous hallway on each dorm floor; doors, frames and short partitions that divide the hall mid-run go; entrances to rooms, the officer's room, the officers'
quarters and the bathrooms stay; the study spaces on dorm floors become furnished cadet bedrooms; the study's furniture and layout are kept for the school or library. A stair corner is a separate point there, still to be checked against their screenshot.

Harlan Pryce and Ravelstone are one long hall under two names: x −144 to −72, its corridor along z −76, floors at 0, 4 and 8 m. North is +z, west is −x. Its middle, x −116 to −100, is one set piece: `setpiece.barracks_centre`, on the map `setpiece_stvv4tctvq`
at cell (−13, −9), turned by half. West and east of it stand cadet bays (`dorm_bay`, `dorm_bay_closed`), and a stair hall at either end.

### What divides the hallway

Measured on main's map: every solid thing at walking height in the corridor's middle, x −139 to −77, all three floors. **One wall with one closed oak door on each floor, and nothing else but the duty desk beside it on the ground floor.**

| Floor | The wall ("Fire doors' wall", 0.2 m, x −103.55) | Its door (`kit.door.oak`) | Beside it |
|---|---|---|---|
| ground | part 15 | part 16 | the duty desk, part 144, at (−104.35, −76.2), 0.6 × 1.6 m: it stands in the hallway too |
| second | part 25 | part 26 | |
| top | part 35 | part 36 | |

- **The shortest way:** one `hide` step on that piece with parts 15, 16, 25, 26, 35, 36: three blocks and three props fewer. Hiding is per copy, so the piece stays as it is for other maps. **Not tried.** It opens the corridor's sight line from one stair hall's door to the other's, about 48 m: look at cover and at bots there.
- The walls between the corridor and the stair halls (x −132.25 and −83.75, open doorways) are the stair halls' own fronts, not mid-run.
- **The other halls with dorm floors have nothing across** (Aldergrove, Wexcombe, DeVarne's third floor; measured 26 December, 06:32 UTC, with all five halls laid on a copy): every solid thing within 45 cm of each corridor's middle, up to 1.8 m, stands at or behind the corridor's end walls.

### Room by room: the middle today, and what our lists do there

| Floor | South side (z −84 to −78) | North side | Touched by step 38 (list 231) | Touched by other waiting lists |
|---|---|---|---|---|
| ground | cadet room x −102; **duty office** x −112 to −104, two doors (182, 183); cadet room x −114 | entrance hall, stair, duty room and visitors' room, washroom x −116 to −111 | the washroom gets one hidden lamp under the floor | `washroom-pryce` (Athletics) |
| second | cadet room; **chart room** (188, 189); cadet room | landing, officer's home (living room, kitchen, bedroom), washroom | officer's living room: sofa 120 hidden, laid again by the bedroom's wall; lamp 115 replaced by the same with a longer reach | `washroom-pryce`; `inside-pryce-ravelstone` paints the cadet bays' floors |
| top | cadet room; **study** (194, 195); cadet room | landing, officer's home, washroom | the same with sofa 130, an armchair in its place, and lamp 125 | `washroom-pryce` |

**So nothing in steps 37 to 39 touches a wall or door of the hallway, an office or the study.** What it mends lies in the officers' homes and the washroom, which the owner keeps, in the low west wing (a pier) and outside (cobbles). Nothing there is lost by the dorm floors, and nothing needs mending twice.

What does touch them:

- **`patches/hall-doorway.patch`** (third set) moves one doorway in each floor's north corridor wall by 5 cm (parts 12, 22, 32). Harmless, but the same lines of `campus.json`: land the third set first.
- **`rooms' wall`** parts 181, 187, 193 are one block a floor with four doorways: two cadet rooms, two for the office. A new wall in the middle of the office (x −108) makes two rooms of 4 m, each with its own door already. On all three floors stood such a pair of walls until December; the owner chose the wide offices over them on 24 December. That was before this feedback.
- **`draft-hall-colours.json`** and the Athletics session's `pryce-stair-halls` work in the stair halls at both ends: decide the stair corner first.
- **`draft-aldergrove.json` lays a bedroom for four cadets, a common room and the cadet officers' room upstairs in Aldergrove, which has dorm floors.** Until 26 December the first was a study; the owner asked for the dorm floors' study spaces to become furnished cadet bedrooms. The Dorm Bay has that room as a fifth look of its south side (`cadets_four`, `wip/stj-halls` 071267fc8f): two of the cadets' furniture sets without the wall between them and a sink on either side, four props, no new kind. **The piece has to be on main before `aldergrove` lands**; its own number is `da8933f03e06` now.

### The study's furniture, to be laid again in the school or library

Top floor, x −112 to −104, z −84 to −78. As one thing: `kit.room.office`, variant 2 "books", at (−108, 8, −81.3), 7.88 × 3 m; it needs a room 7.9 m wide inside, and hung things sit on its two end walls. In the set's own frame:

| Piece | Look | Where in the set (x, height, z; quarter turns) |
|---|---|---|
| `kit.school.desk_group`, the officer's desk with its chairs, books on it | 2 | −1.8, 0, 0; 1 |
| `kit.school.table_group`, a long table with six chairs, books | 2 | 2.1, 0, 0; 1 |
| `kit.board.chalk` | 0 | 3.89, 1.05, 0; 3 |
| `kit.sign.crest_wall`, our crest behind the desk | 0 | −3.91, 1.15, 0; 1 |

Beside it: `kit.library.rug` look 0 at (−106.2, 8, −81.3), part 197; `kit.bookcase.tall` look 1 (walnut) at (−108, 8, −83.2), part 202; a ceiling lamp. The set itself is part 196, the two doors 194 and 195.
The other two offices, should they go too: ground floor "orders" (184, rug 185, bookcase 199, our flag furled on its stand 200), second floor "charts" (190, rug 191, wall map 201).

## 4. What waits, in landing order

**26 December: all of it laid in a row on the combined map** of `wip/campus-pieces-3` (`eb8097f434b6`): [the table, stage by stage](../../verify/2026-12-26-stj-campus/waiting-lists.md). Every step finds its piece, no limit is passed. At the end 2,922 blocks, 1,497 props, 118 kinds, 224 lights, 131 draws. Changed for it:
- `yard` has new numbers since MapMaker beds things on the ground as play shows it: `a21b30777290`, with the gate `58ae9c77d453`.
- `places` needs one line more in the outdoor table (`0cce6254cc0f`, 29 changes; the page has it): step 38 laid one of its cobbles already.
- `starts` is four starts and the pickup now (`73b7a74247a4`). After the gym with `FLAG=yes` it is three (`3d0c296c411f`), because the gym moves the fourth itself. The script looks and says which.
- The drill course and the tower (row 9) are on that branch, steps 41 and 42; `drill` of the outdoor lists is not laid again.

`landing.sh` lands each of ours in one command (`OWNER_YES="where and when" bash …/landing.sh <checkout> <name>`); it refuses without the yes. **Own number:** what the lists change; the same on any map they fit on.

**All of rows 1 to 8 in single commits: `scripts/land-parts.sh <checkout> "<where and when>" halls`, and `rest` for gym to churchyard** (one part after another or several by name; about a minute each). It takes the outdoor lists from Architecture's branch and the walks to the front's doors (214) with them. Tried whole on 26 December, 10:24 to 10:38 UTC, on main f2f110fb50 with the bedroom for four, as "rehearsal": 14 commits, every list its own number (`places` 0cce6254cc0f, `yard` with the gate 58ae9c77d453, `gym` with the maples, without the flag), each part under the limits; at the end 2,922 blocks, 1,494 props, 118 kinds, 224 lights, 131 draws, no trap, 1,888 of 1,888 ways. Besides the map and the documents only three test files change: the paint record, the part index and the pool ladder's new place.

**Which yes is there:** the drill course and the tower (25 December, 19:03 and 19:05 UTC). **Which is missing:** the other halls, gym and pool, the outdoor lists, the churchyard. Lane B's lead has asked it as one question.

| # | Landing | Lists (seed) | Own number | Needs before it | Owner's yes |
|---|---|---|---|---|---|
| 1 | `devarne` | `draft-devarne-rooms` 71, `-porch` 72, `-stair-head` 73, `-after-patches` 74, `-lawn` 75 | `6451796cd780` | Harlan Pryce (on main). Gives back three kinds of prop | missing |
| 2 | `brennock` | `draft-brennock` 51 | `0b3d193a44b2` | DeVarne (kinds) | missing |
| 3 | `aldergrove` | `draft-aldergrove` 81 | `da8933f03e06` | Brennock (props); the Dorm Bay's bedroom for four on main (`wip/stj-halls` 071267fc8f, section 3) | missing |
| 4 | `wexcombe` | `draft-wexcombe` 41, `draft-clock-door` 43 | `02a5df82a8dc` | nothing | missing |
| 5 | `lantern` | `draft-lantern-hall` 42, `-timber` 44 | `af275a769285` | nothing | missing |
| 6 | `gym` with `FLAG` and `MAPLES` yes or no | `draft-old-showers-pool-off` 123, `draft-gym-ways` 131, `-stone` 132, `-flag` 133, `-maples` 134 | today's MapMaker or the older one, both in `landing-own.tsv` | Harlan Pryce. Their page: `GYM-LANDING.md`, `wip/stj-athletics` | missing; `FLAG` (Tide's flag, six starts) is a yes of its own |
| 7 | the outdoor lists: walks, beds, roads, post office, planting, places | Architecture's, 141 to 149, 201, 203, 204, 206 to 210 | their own script, `scripts/landing-outdoors.sh <checkout> <what>` on their branch, with its table | the buildings; `front-walks` (214) too | missing. The owner likes the mulch strip |
| 8 | `yard` with `GATE` | `draft-churchyard` 34, `draft-north-east-gate` 228 | `a21b30777290`, with the gate `58ae9c77d453` | the third set (headstones) | missing, the gate named separately |
| 9 | drill course and red rappelling tower, together | Architecture's (`wip/stj-architecture` eea13d2ca, `TOWER.md`): `rappel-tower.patch`, `pnpm content:rebuild`, then `steps-drill` 205, `steps-rappel-tower` 206, and `steps-rappel-start` 208 only with the owner's word; `steps-coverage-tower` 207 on the coverage map | after 205 `ac770d6ffd7c`, after 206 `be6638e6dd56`, after 208 `6d56c5df3748` (each counted from before the first) | steps 37 to 39. Checked and played on a copy: [`COURSE-AND-TOWER.md`](COURSE-AND-TOWER.md) | **given** for the two; **missing** for 208, which moves a start |

Not on any landing yet, each a proposal the owner has not decided: `draft-hall-colours` (135), `draft-corridor-colours` (136, needs `corridor-paint.patch`), `draft-wexcombe-roof-stair` (151), `draft-starts-down` (155) with `-east` (156, `landing.sh … starts`, `73b7a74247a4`),
`draft-lookouts` (154, last of all, needs `patches/step-hint.patch` and `placed-posts.patch`), the Athletics session's indoor lists (`INDOORS.md`, `scripts/landing-indoors.sh`), its washrooms (221 to 225), stair halls (233) and `washstand-pairs`, Architecture's `cairn-bed` (219, needs its `island-bed.patch`).

**Room under the limits:** nothing in rows 1 to 9 passes one; 135 blocks, 6 props, 2 kinds, 30 lights and 5 draws are left, the tower not counted (it takes 54 blocks and one draw). Two warnings:
kinds are full (120 of 120) until DeVarne has landed; and with the proposals props go 11 over. The cure for that exists: `washstand-pairs` (Athletics, 35 steps, needs its `washstand-pair.patch`) makes one prop of the washstands of neighbouring cadet rooms, 50 props back by its count, for one kind more, so after DeVarne (`SINKS.md` on their branch). **Count anew with the dorm floors and the tower.**

**Never land:** `draft-devarne-shell` (empties DeVarne), `draft-campus-pieces`, `draft-gym.json`, `draft-pryce-officers`, `draft-pryce-wing` and `draft-pryce-ceilings` (superseded or dropped), `draft-churchyard-singles` (not chosen).

## 5. The third set of pieces: eleven patches

```bash
bash docs/map-briefs/st_johns/scripts/pieces.sh <checkout of main>
```

About nine minutes, needs Chromium, commits nothing, changes no map file. It applies, in this order, from `patches/`: `headstones`, `corridor-paint`, `teacher-desk`, `room-ways`, `stair-end-window`, `stall-gaps`, `chapel-bulbs`, `painted-door`, `hall-doorway`, `hall-steps`, `chapel-skirting`; then rebuilds the content and the three records and writes the changelog.
`stall-gaps`, `chapel-bulbs` and `painted-door` are on main already and are skipped by themselves.

- **Whole on main `811eeb23ce`:** content check right, 46 test files with 1,406 tests green, no two faces in one plane. Not run: the map's own test files on it, a browser build. 20 palette pictures are to be drawn at the landing.
- **First must land:** lane A's small MapMaker repairs (`wip/fixes-20261225-mapmaker`, `f8427a06cb`), which write in `content/tiles/core.json`, `tools/content/tiles.mjs` and `rebuild.mjs`. The eight patches still open go on over that branch without a conflict (tried 25 December, evening; applying only, no build).
- **On no branch that lands.** With it on main every later landing of ours is steps only.
- Apart from it, for lane A to read or for later: `tower-door` (two blocks more), `single-headstones`, `step-hint`, `placed-posts`, `back-to-map`. The other files in `patches/` are on main or records of older work.

## 6. The tools, and how to read them

`scripts/README.md` lists all of them with times. The ones a landing needs:

| Question | Tool | Right when |
|---|---|---|
| Is this the landing that was checked? | the own number `landing.sh` prints; `landing.sh <checkout> own <landing> <map>…` works it out | it is the one in `landing-own.tsv`. Another number: stop and find out why |
| Do all lists still fit together? | `join-all.sh <checkout with the third set> <map> <folder>` | no "REFUSED", no "OVER A LIMIT" |
| Traps for bots | `packages/server`, `src/tools/nav-audit.ts <absolute map path> --all` | 0 |
| Ways | `ways-all.mts`, then `waydiff.py old.json new.json <map>` (exact file names) | 1,888 of 1,888 found: every start to every flag, hill, pickup and mounted gun. It says nothing about rooms without one of those: use `walkers.mts` and `roomspots.mts` there |
| Two faces in one plane (flicker) | the unit tests `zfight.test.ts` and `facesUpdate.test.ts`; `hairlines.mts` for a region | nothing named |
| Heights | `heights.mts`, and `given-heights.mts` on the map **before** the lists | no `**`, nothing elsewhere |
| Things in walls | `inwalls.mts` | no more than before |
| Bodies in narrow places | `gaps.mts`, `gaps-walk.mts`, `walkers.mts` in three sizes | none held |
| Pictures | `studio.sh`, `sheet.py` | every one looked at, High and Low, same eye and hour |

## 7. Pitfalls that cost time

- **Seeds:** every list has its own (head of each file, `join-all.sh`). Two lists with one seed get the same ids. Next free for the coverage map: 28.
- **Parts are found by number.** Hide steps name parts of a piece, counted from 0. New parts only at a piece's end; never renumber, or main's hide steps hide something else.
- **A map holds only which piece stands where.** The parts come from the checkout that loads it: measure a map with the checkout its pieces belong to.
- **MapMaker beds a prop on the lawn** when it is placed: follow a `place` with a `move` to the height, or it sinks.
- **The generators write into the checkout.** Don't run them, `landing.sh` or `pieces.sh` while a test, a build or a picture page reads the same one. Its own leftovers of an earlier run stop `pieces.sh` at the first patch.
- **Edit the content files line by line,** never through a program that writes the whole file anew.
- **Bots walk through what can break in some tests.** Count the furniture as a match does (`NAV=match`), and keep 1.5 m clear behind a door.
- **`setPiecesAcademy`, `facesUpdate` and `zfight` take 3 to 4 GB each:** one at a time.
- **Look before saying "right".** Eleven doors once stood free in Harlan Pryce's corridor, in approved pictures, and no check said so.

## 8. What stays held

- **A7** DeVarne's court. **A8** the halls' double walls stay: 93 of 96, the three in Harlan Pryce by the owner's exception. **C2 to C5** (stone, cover at the west starts, the start hour, the flagpole's colour) are polish and not approved. **Noon** stays. No start moves without the owner's yes.
- **Every room stays fully furnished;** no limit is raised, no map format number taken.
- **Only MapMaker's own steps** change the map; no Kenney or Quaternius piece, not one more.
- **Pictures before placement,** and **only the owner publishes.**
- **No real names, and no picture of the reference,** in any file, commit, caption or test. The hall names on the map are the game's own. `NAMES.md` stays as it is.
- **The road's kink near (−199, −84):** path `osm_21653401_3` has one point, (−195.44, −83.58), about 2 m too far in, between (−196.74, −78.36) and (−198, −91.82). It belongs to the grounds; no step written.
