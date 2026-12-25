# St. Jasper's: the other buildings, what can start now and what waits

23 December 2026, brought up to date on the 25th; for the owner, lane B's lead and lane A. The owner's order of 23 December: **the main buildings first, the
chapel at their head; the polish afterwards** (cover C3, stone C2, flagpole colour C5, start hour C4, the small repair
lists). Each building is a landing of its own, with pictures to the owner first. Details of each hall are in
`RESTORATION_PLAN.md`, section 4.

## In one table

| Building | Can start now | Waits |
|---|---|---|
| **The Sentinel Chapel** | on main's map since 24 December, 05:22 UTC (`adf661a1fe`, `CHAPEL_PIECES.md`); **after the owner's playtest a new inside and an outside after the picture they approved** (pages [inside](../../verify/2026-12-24-chapel-layout/README.md), [outside](../../verify/2026-12-24-chapel-outside/README.md)). **The owner approved placing it** (25 December, 02:01 UTC, oversight list) and lane B's lead has made its commit | its landing, with the tennis court's new fence on top; then publishing the map, which is the owner's |
| **The map's first buildings:** the old parish church, the hall and the health centre south of Tamarack Street, the neighbourhood houses (owner, 23 December, 20:14 UTC: a simple refresh, with room for touches that serve play) | drafted, checked and photographed: nine buildings and a belfry with MapMaker's Build tool, no new piece (`OLD_BUILDINGS.md`), every room equipped. **The owner has approved the look of all nine** (23 December, 23:49 UTC) **and placing them together after the chapel** (25 December, 02:01 UTC). They land with the lighter cadet rooms, six lists in one command (`scripts/landing.sh`) | the chapel's landing; the same views on a real phone |
| **Harlan Pryce and Ravelstone** | a new middle as one set piece, drafted: round arch, band of small windows, bay window, two round towers, straight stairs, and on every floor an officer's home, a wide office with two doors and a washroom; the low west wing with its arches; windows on both blank ends. Three lists (`draft-pryce-hall.json`, `draft-old-showers.json`, `draft-old-showers-pool.json`; `HALL_PIECES.md`), checked. **The owner has approved the look as pictured** (24 December, 00:40 UTC), kept the wide offices with 93 of the 96 double walls and asked for a hall that looks good and works (19:17 UTC): [what changed for it](../../verify/2026-12-24-pryce-offices/README.md); **and placing it as the third step** (25 December, 02:01 UTC) | the first buildings' landing before it; the second set of pieces on main, which goes with the chapel |
| **DeVarne** | **its three office floors and its cadets' floor, fully furnished:** thirteen offices, each with a purpose of its own, paintings in six halls; 18 steps, tried on a copy (`draft-devarne-rooms.json`, `CAPACITY.md`). Its entrance is the Architecture session's. The brick walk across its court (drafted, held); paired windows on the north end | the owner's look at the pictures; Harlan Pryce, which lands first |
| **Wexcombe, clock tower, Coldbrook Gate** | windows on the blank east end (1 step, tried); a mended edge at the clock tower's landing; planting along the street | nothing that matters: the sunk mess hall is there already, with its piers, timber ceiling, long tables and fireplace |
| **Brennock** | windows on both ends and 13 of its 23 near-identical classrooms by purpose: a draft of 15 steps (`draft-brennock.json`, SEED 51, on top of the finished copy), nothing on the map; checked, [page and pictures](../../verify/2026-12-24-brennock/README.md). In the classrooms the teacher's desk moves into the corner, so that one can walk to the board (`patches/teacher-desk.patch`) | the owner's look, after Harlan Pryce |
| **Aldergrove** | steps at the main door, flowers, something in the bare lobby | the long front's tall windows between buttresses: drafted on a copy (24 December), three rooms on the lawn's side of the upper floor made into a study, a common room and the officers' room, each behind one arched window |
| **Lantern Hall** | the blind arch on the annex (1 step, tried), beds; its plaster is in | nothing |
| **Gym and pool** | **with the Athletics session since 24 December, 14:08 UTC (owner).** Its first piece, a gym roof that is solid where it is drawn, stands on `wip/campus-pieces` (`06f1e4e028`): before, 48,059 of 52,390 shots straight down fell through | what it hands over through the lead; this session joins it |
| **Grounds** | hedges and beds along the halls | the lamps, with the start hour |

## The rooms: three ways, and which I would take

148 cadet rooms, 23 classrooms and 17 offices repeat one layout each. They are what the plan holds back for the room
fit-outs, which are not begun, and which need map format numbers nobody has approved. The owner's word on them (24 December, 00:50 UTC): the
campus stays **fully furnished**; every room one can walk into must look equipped for its purpose, with clear paths.

1. **As choices of the hall bays (recommended).** The bays already work this way: Dorm Bay End has *Room: dorm,
   washroom, closed*, the Refectory Bay has eight choices, the chapel's new bay has *Inside: pews, gallery, altar*. A
   *Room* choice on the Classroom Bay (history with a map, science with a bench, drill manual) and on the Admin Bay
   (commandant, adjutant, records) is content, not engine: no format number, and every map gets it. Old maps look the
   same, because the first choice is today's room. **Lane A agreed on 23 December:** the campus session builds it and lane A
   reads it, after the chapel, in a landing of its own. Its conditions: today's room stays the first choice to the last
   block; no choice takes more props or solid blocks than today's room; our own pieces only; a 2 m lane to every doorway and
   nothing within 1.5 m of a door; a test that bots reach every room in every choice. **Built since** (24 December, `CAPACITY.md`),
   with one change: an office may hold seven to ten things where today's holds three (a desk, its chair, a bookcase), because the owner wants every room equipped. In
   solid blocks no choice takes more than today's room.
2. **Wait for the fit-outs.** Best for MapMaker in the long run: any room anywhere can be furnished in one click. Nothing
   inside the halls moves until then.
3. **Furnish by hand.** Possible today, about 70 steps for four rooms on three floors (the officers' floor), too many for
   whole halls, and each copy has to be changed by itself later.

The first does not shut out the second: a room chosen this way can become a fit-out later.

## What the map can still carry

Counted after each of the three approved landings on one copy, in their order, with the tennis court's fence (25 December, 03:50 UTC; the later landings and what each holds: `CAPACITY.md`):

| | Today | **1.** The chapel, and the court's fence | **2.** The first buildings, furnished, with the lighter cadet rooms | **3.** Harlan Pryce | Limit |
|---|---|---|---|---|---|
| Solid blocks | 2,939 | 2,921 | 2,765 | **2,782** | 3,000 |
| Props | 1,494 | 1,494 | 1,415 | **1,444** | 1,500 |
| Kinds of prop | 120 | 120 | 120 | **120** | 120 |
| Lights | 191 | 191 | 210 | **221** | 256 |

The first buildings need 128 blocks more than they free, so by themselves they go over the limit. The room comes from the cadets' rooms: a room's
bunk, desks and closets as one prop and its walls as one tile, the same furniture in the same places, seen and shot at as today. An earlier draft
made the room by hiding 96 partitions that stand twice (a wall less changes what a bullet does) and 13 blocks "nobody can see" (seven of them can be
seen). Both are gone.

**Props and kinds of prop are the tight ones:** seven and two left when all seven landings stand (the court's fence takes one of each), and no kind free before DeVarne. Brennock's classrooms give 17
props back, so they come before Aldergrove, which needs 14. The lead has shared out what is left among the four sessions
(`docs/coordination/2026-12-24-stj-team/` on `wip/stj-baseline`); a saving counts once the Capacity session has measured it.

## The order

The first three are the owner's decision (25 December, 02:01 UTC, oversight list); the rest is the order the drafts were tried in.

1. The chapel's new inside and outside, with the tennis court's fence.
2. The map's first buildings, all nine together, with the lighter cadet rooms: the buildings need the room those bring.
3. The long hall that carries both names, Harlan Pryce and Ravelstone, whole: its new middle, the west wing, windows on both ends.
4. DeVarne: its floors furnished in one change, with its new porch (drafted); its court stays held.
5. The gym, the locker rooms and the pool (Athletics session).
6. Brennock's classrooms, which give back the props the next one needs; Aldergrove's long front; Wexcombe with the clock tower; Lantern Hall (all drafted). With them, if the owner likes it, a colour for each hall.
7. The grounds.

### The other halls, each in one command

Ready since 25 December, 10:02 UTC; **none of it is on the map, and each waits for the owner's yes** (lane B's lead asks). From a checkout of this branch:

```bash
OWNER_YES="<where and when they said yes>" bash docs/map-briefs/st_johns/scripts/landing.sh <a checkout of main> devarne
```

and the same with `brennock`, `aldergrove`, `wexcombe` (the clock tower with it) or `lantern`. Each takes 30 to 50 seconds and commits nothing. **The order:** after
Harlan Pryce; DeVarne before Brennock, Brennock before Aldergrove; Wexcombe and Lantern Hall when you like. The gym, the churchyard and the rest may come before, between or after.

| Landing | What changes | Its lists (`SEED`) | Blocks | Props | Kinds | Lights | Draws |
|---|---|---|---|---|---|---|---|
| (before: Harlan Pryce with the small mends, the walk, the gym, the churchyard and the gate) | | | 2,826 | 1,443 | 120 | 223 | 131 |
| `devarne` | thirteen offices, each furnished for its own work; paintings in six halls; a broad stone porch with one double door in the north, slit windows up its two round turrets, a wide arched window over that door; the stair's head on the roof in stone; a low stone base over the strip of grass that came through the floor by the south stair | `draft-devarne-rooms` (71), `-porch` (72), `-stair-head` (73), `-after-patches` (74), `-lawn` (75) | 2,788 | 1,490 | 117 | 225 | 128 |
| `brennock` | windows on both blank ends, 13 of 23 classrooms by purpose | `draft-brennock` (51) | 2,788 | 1,473 | 118 | 225 | 129 |
| `aldergrove` | a study, a common room and the officers' room behind wide arched windows, the main door's leaves; a gap of 10 cm beside the white tower's porch closed | `draft-aldergrove` (81) | 2,801 | 1,487 | 118 | 225 | 129 |
| `wexcombe` | windows on the blank east end; the clock tower's stair and door frame in dressed stone, a duty desk, a bell | `draft-wexcombe` (41), `draft-clock-door` (43) | 2,807 | 1,492 | 118 | 225 | 129 |
| `lantern` | a blind stone arch on the annex, dark red boards upstairs | `draft-lantern-hall` (42), `draft-lantern-timber` (44) | 2,809 | 1,492 | 118 | 225 | 129 |
| Limit | | | 3,000 | 1,500 | 120 | 256 | 136 |

**Why that order.** Brennock brings a kind of prop, and none is free before DeVarne gives three back (right after Harlan Pryce it would be 121 of 120). DeVarne brings 47 props, so once it stands, Brennock (17 fewer) has to come
before Aldergrove (14 more). The script counts after every landing and stops over a limit before it writes anything.

**How it knows that a landing is the one that was checked.** Every landing, the first ones too, has a number of its own: over the things its lists change, each as it was and as it is then (`landing-own.tsv`; the Athletics session's idea).
The number is the same on every map the lists fit on, whatever else has landed before. If somebody has changed one of those things meanwhile, it is another one and the script stops. It was worked out on four grounds: main (`7d4212bc6`), and
main with lane A's two waiting branches, one by one and together (its MapMaker repairs, `7f3aea5d6`, and PATH-JUNCTIONS, `4a4f99f53`). **Four landings have a second right number there, because MapMaker itself then builds a hair differently:**
two stairs in the houses and the chapel's stair down end exactly at their bay's line (`front`, `mends`: 1 mm), and three points of walks lie 1 to 6 cm otherwise (`pryce`, `gym`). The script says which one it found. The table of the whole map's
number for 131 orders (`landing.tsv`) went with it.

**Tried on main itself** (`7d4212bc6`, 25 December, 11:00 to 11:07 UTC): the first buildings, Harlan Pryce, the small mends, the gym with both choices, the churchyard with the gate, these five and the lowered starts, eleven landings in a row, 21 to 46 seconds each; every one as checked, none refused.
On the last map of the same row without the small mends, an hour earlier, the map check names the same four small things as before, no trap for bots, none of 221,394 faces flickers, and all 1,888 bots' ways are there, in the mean 8 cm shorter than before the five halls (one is 6.1 m shorter, none more than
2.4 m longer; flag to flag as before). Over DeVarne's stone base bodies of all three sizes walk and climb the stair (180 of 180 walks), and nothing holds the largest (60 bodies let loose). **Every test that reads the map is green there** (54 of 54 files, 1,050 tests, 10:12 UTC). All 65 steps of the five were
taken by mouse and keyboard in MapMaker's own page as well (a script at the controls, 10:14 UTC): nothing refused, the same map.
Five of these lists are the Architecture session's (DeVarne's porch, stair head and turrets, the clock tower's door, Lantern Hall's boards); their steps are copied here unchanged, so that the map keeps one writer and one place for what lands on it.

**With every list of the four campus sessions, planned or proposed, on one copy** (`scripts/join-all.sh`, their newest versions as of 13:50 UTC): 2,925 blocks, 1,499 props, 116 kinds, 231 lights, 129 draws, nothing refused. One prop is left then. Ten rows of
headstones instead of fourteen in the churchyard would give four back.

**The strip of grass** (55 cm long, 10 cm wide, there today too): the lawn outside DeVarne's south hall lies higher than its floor, and the drawing let it through under the wall. Lowering the lawn isn't possible there: its points stand 2.5 m
apart, and the nearest two carry the lawn in front of the wall. A stone base 8 cm high along that wall covers it ([before and after](../../verify/2026-12-24-devarne-rooms/7-south-stair.jpg)).

### The pieces, the small mends, the walk and one lamp post

| Command | What | When |
|---|---|---|
| `scripts/pieces.sh <checkout>` | the third set of pieces: eleven patches, the content rebuild, the tests' records, the changelog; no map ([its page](../../verify/2026-12-25-third-set/README.md)) | after lane A's small MapMaker repairs, ahead of the churchyard |
| `scripts/landing.sh <checkout> mends` | the small mends: 52 steps that change looks only, in the chapel, on Harlan Pryce's west wing and on the tennis court ([page](../../verify/2026-12-25-small-mends/README.md)) | straight after Harlan Pryce, in the same check |
| `scripts/landing.sh <checkout> walk` | what a walk through the first buildings found: 54 steps and the houses' doors in gloss paint, two solid blocks more ([page](../../verify/2026-12-25-front-walk/README.md)) | after the mends, a landing of its own |
| `scripts/landing.sh <checkout> backdoors` | an open leaf in each of the seven back doors of the six houses: 7 steps, seven solid blocks more, no prop (the Architecture session's list) | with the map landing after the walk's |
| `scripts/landing.sh <checkout> prycewalk` | what a walk through Harlan Pryce found: cobbles up to the arch, a sofa and an armchair moved, two lamps that reach further, a stone pier at the west wing's second corner, and the old parish church's belfry posts over their plinth's ends: 25 steps, one hidden lamp, no block or prop more; with `CEILINGS=yes` three hidden lamps more for the ground floor's ceilings (the Athletics session's lists) | with the back doors, after the walk's landing and the joined paths |
| `scripts/landing.sh <checkout> lamp` | the lamp post at (63.5, −12.5) moves a metre, onto the lawn beside the joined walks | **done:** step 35, in the train that brings PATH-JUNCTIONS, which lays the ground 16 to 21 cm lower where it stood ([why](../../verify/2026-12-25-path-junctions/README.md)). It is left out of every later run |

**On top of the third set the landings are steps only.** All eleven were tried there in a row (lane A's repairs `14ff66896`, main `7d4212bc6` in it, 11:32 to 11:38 UTC): every one changes exactly what it was checked to change, with the counts of the table above.

**And on the joined paths** (the next train's commit `623eda7dc`, with lane A's repairs and the third set with all eight patches; 13:52 to 13:56 UTC): the nine landings that are left, each by its own command, 25 to 36 seconds; each changes exactly what it was checked to change, nothing hangs or
sinks because of the new ground, none goes over a limit. With everything all four sessions have ready the copy stands at 2,925 of 3,000 blocks, 1,499 of 1,500 props, 116 of 120 kinds and 129 of 136 draws ([the ground and the corners](../../verify/2026-12-25-path-junctions/README.md)).

**MapMaker with the finished map** (a computer without a graphics card, a finished build, one run each, 11:11 and 11:16 UTC; the limits are the nightly run's):

| | Today | After nine landings | Limit |
|---|---|---|---|
| Edit a wall, until it is drawn | 125 ms | 109 ms | 200 |
| Edit a structure in the Build tool, until it is drawn | 104 ms | 73 ms | 600 |
| Open, edit and save in the structure designer | 109, 37, 150 ms | 195, 32, 123 ms | 600, 200, 600 |
| Test, until one can play | 2.7 s | 3.3 s | 10 |
| Open the map | 4.1 s | 4.5 s | |
| Back from the designer to the map (six times each, 14:14 to 14:18 UTC) | 2.3 and 2.6 s | 2.5 s | |

Everything with a limit keeps it. The last line was one sample each at first (1.1 and 3.2 s); measured six times over on a quiet machine the finished map takes no longer than today's. Before the first buildings it was 1.9 s. MapMaker works the whole map out anew there, for every map; a patch for lane A brings it to
0.7 s (`MAPMAKER_REQUESTS.md`, 43).

## Small things for a later map step

Nothing here is urgent, and nothing of it goes on the map by itself; each waits for the next step that touches the building.

- **Six wall lamps of the chapel hung too deep** (15 to 18 cm inside the stone; still so on main). They go with the small mends (steps 47 to 52). Of the finished campus' 29 wall lamps none is buried then.
- **King of the Hill's first hill has the tall flagpole in its middle** (47, −13.5), on its stone base. Bots want to stand just there and
  have to free themselves at the base: 72 of 148 times in two matches, never in the other modes (seen by the weapons session; the bots'
  side is theirs, QUEUE "HILL-ON-A-POLE"). On the map, only if the hill or that lawn is touched anyway: move the hill's middle a few metres
  off the pole.
- **An open door stands free in its opening** at the entrance bay of `setpiece.entrance_porch` (choice `form: bay`, part 86), on the map once, at
  `setpiece_rjf1ygdbb9`, about x 48, z −25.8: the door is 1.5 m wide, the opening 2.0 m, so there is 25 cm of air on either side of its frame.
  From `1a00a41fb1` (30 November). The two smallest cures: the 2 m door of the same family, or a stone jamb 25 cm wide on either side.
- **MapMaker's "floating" note doesn't know what hangs.** On the finished map it names thirteen things: the church's four roof bays and nine pictures
  and boards on walls. "Settle on ground" would drop them all. A wish to lane A: kinds that hang on a wall aren't floating when a wall is behind them.
