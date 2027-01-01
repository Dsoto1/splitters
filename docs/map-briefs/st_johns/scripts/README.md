# Working scripts for St. Jasper's

The scripts the campus work is measured and photographed with, as they are. They change nothing: the map is only ever changed
by step lists through MapMaker's own tools (`tools/maps/apply-steps.ts`). Times are from a 4-core machine with nothing else running.

`<tree>` is always the absolute path of a checkout whose pieces the map needs, `<map>` an absolute map file. `.mts` files run with
`node --experimental-transform-types --no-warnings <script> …`. In the game's axes +x is east, +z north, y up; the chapel's altar is east.

## A checkout and a copy of the map

```bash
git worktree add --detach /path/tree origin/wip/campus-pieces
```
```bash
bash docs/map-briefs/st_johns/scripts/link-modules.sh /path/tree
```
```bash
cd /path/tree && node tools/content/kitprops.mjs && node tools/content/setpieces.mjs
```
```bash
cd /path/tree && SEED=8 node --experimental-transform-types --no-warnings tools/maps/apply-steps.ts maps/st_johns.json /path/copy.json docs/map-briefs/st_johns/draft-chapel-layout.json
```

A list applied after another needs its own `SEED` (each list's is in CAPACITY.md), or their new parts get the same ids.
`link-modules.sh <tree> [repository]` shares the installed packages: never run `pnpm install` or `rm -r` through those links, and
`git clean -fd` removes them. The two generators take 30 and 10 s, a list 5 to 15 s.

## 0. The approved landings

| Script | What it does | How | Time |
|---|---|---|---|
| `landing.sh`, with `landing-own.tsv` | one landing whole, in a checkout of main: the map from its step lists, both records, the lists under the next free step numbers, the changelog; for the first buildings the menu's picture with its card and one test's number, for Harlan Pryce, the mends and the walk a piece's mend, for the gym and the pool one test's two points, for the churchyard its new pieces. Choices have to be said (`FLAG`, `MAPLES`, `GATE`), and what the owner hasn't approved yet asks for their yes. It stops if its lists change something else than they were checked to change (`landing-own.tsv`: one number a landing, good for every order and on whatever has landed before). It counts against the limits and stops over one | `landing.sh <checkout> front`, then `pryce`, `mends`, `walk`, `backdoors`, `gym`; `yard` and `starts` any time after the front; `devarne`, `brennock`, `aldergrove`, `wexcombe`, `lantern` after `pryce`, in that order; the head of the script says the rest | 20 to 60 s; a landing's number anew, `landing.sh <checkout> own <landing> <map>…`, 10 s a map |
| `land-parts.sh` | several landings one after another, a commit for each: the five halls (`halls`), or gym, outdoor lists, the walks to the front's doors and the churchyard (`rest`), or some by name; stops at the first list that changes something else. Pushes nothing | `land-parts.sh <checkout> "<where and when the owner said yes>" halls`; `rehearsal` instead of the words tries it | about 1 min a part |
| `pieces.sh` | the third set of campus pieces whole, in a checkout of main: the patches, `pnpm content:rebuild` with the new pictures, the three records, the changelog. With it on main the later landings are steps only | `pieces.sh <checkout>`; or only some, by name | 8 min |
| `join-all.sh` | does everything fit together: every step list planned or proposed for this map, the other campus sessions' as well, in landing order on one copy, with what each stage costs against the limits; names lists that are refused or don't fit | `join-all.sh <checkout with the new pieces> <map> <out folder> [first stage]` | 6 min |

## 1. Pictures

| Script | What it answers | How | Time |
|---|---|---|---|
| `studio.sh` + `studio.mjs` | how a map looks from fixed places, on High or Low, with the clock where you want it | `studio.sh <tree> <studio folder> <high\|low> <port>`; the folder holds `request-1.json`, `request-2.json` … (form at the top of `studio.mjs`); put a file `stop` there to end it; a view with a `probe` line prints what the page answers | 2 to 3 min for a map to load, then 8 to 12 s a view; one browser, 3 GB; at most two at once |
| `sheet.py` | matched pictures side by side with labels, as many columns as you like, each row in its pictures' own shape; a cell may have a label of its own (`near::a.png`) | `W=960 python3 sheet.py out.jpg "Title" "Today\|New" "Caption\|a.png\|b.png" …` | 2 s |
| `contact.py` | many pictures on one page for your own eyes, each with its name | `python3 contact.py out.jpg 3 640 *.png` | 1 s |

`page-*.js` are the pieces of page code `studio.mjs` uses (one frame a call, its own camera, the hour, levels of detail by the
picture camera). An `hour` before noon works since 25 December, 15:36 UTC; before that it was drawn as 12:00. The camera
keeps the game's own far plane (4,000 m) since 27 December, 03:45 UTC; before that, shadows on High were right only up to about 70 m from it. Pictures for the owner: High and Low, the same eye, target, angle and hour (15) on both maps.

## 2. Players and bots on foot

| Script | What it answers | How | Time |
|---|---|---|---|
| `walkers.mts` | does a small, standard or large player get from every named place to every other; can one get stuck moving at random; can one climb through windows | `PLACES=places.json … walkers.mts <tree> <map> <small\|standard\|large> <walks\|random\|windows> [seed] [bodies] [seconds]`; `NAV=match` before it walks the floor a match gives its bots, jumps over low things included (it finds where one hangs at a fence); `pairs` in the places file names single ways | 15 s to 2 min |
| `botways.mts` | the bots' way between named places, its length, and the least headroom over it (stairs, arches) | `… botways.mts <tree> <map> places.json` | 15 s |
| `rows.mts` | can a body of each size walk between rows of pews or shelves, from both ends, walking and running | `ZONE=[x0,x1,z0,z1] LEVELS=[…] … rows.mts <tree> <map> <tag>` | 10 to 60 s |
| `botrows.mts` | the same for the bots' own floor | `… botrows.mts <tree> tag=<map> …` | 15 s |
| `office-loops.mts` | can a body of each size walk round the desk, round the long table and through a wide office from one door to the other (Harlan Pryce; steered from point to point, for lanes of 1.1 m that the bots' planner leaves out) | `… office-loops.mts <tree> <map>` | 10 s |
| `stalls.mts` | can a body of each size step into the new shower stalls and out again | `… stalls.mts <tree> <map>` | 10 s |
| `bare-rooms.mts` | which rooms look empty: indoor floor from which no thing stands or hangs within 3.5 m in sight, room by room with its middle and its area | `… bare-rooms.mts <tree> <map> [metres] [least m²]` | 12 s |
| `gaps.mts`, then `gaps-walk.mts` | gaps on the whole map just as wide as a body, and whether that body jams in one | `… gaps.mts <tree> <map> 0 2 > a.jsonl` (part 0 of 2), then `… gaps-walk.mts <tree> <map> a.jsonl 0 2` | 30 s; 8 min in two parts |
| `given-heights.mts` | whether everything a step list places or moves stands at the height its step gave it (request 42 of `MAPMAKER_REQUESTS.md`) | `… given-heights.mts <tree> <map> <seed>:<list.json>…` | 2 s a list |
| `ground-under.mts` | what hangs or sinks by more than 5 cm when two states of the code lay other ground under the paths, and which floors the ground covers then | `… ground-under.mts <tree of today> <tree with other ground> <map>…` (`ALL=1`: everything whose ground moves) | 5 s a map |
| `path-corners.mts`, then Capacity's `walks.ts` | can a body of each size get past every place where paths meet and up every doorstep beside one, where the ground came out otherwise | `… path-corners.mts <new tree> <tree of today> <map> places.json 12`, then `… walks.ts <map> places.json <size>` | 10 s, then 50 s a size |
| `wedge.mts` | what stands round a spot, and can a body put there leave | `… wedge.mts <tree> <map> x y z large` | 30 s |
| `doors.mts` | from which spots a player opens which automatic doors | `… doors.mts <tree> <map> out.json x0 x1 z0 z1 y` | 1 min |
| `climb.mts` | how high bodies get that run and jump at a building from the ground, and by which path | `RND=<n> … climb.mts <tree> <map> <size> x0 x1 z0 z1 [bodies] [seconds]` | 20 s for 60 bodies |
| `open-edges.mts`, then `open-edges-walk.mts` | every raised edge a player can reach on foot with a free drop of 1.5 m or more, then whether a body falls there in a real match | `… open-edges.mts <tree> <map> edges.json`, then `… open-edges-walk.mts <tree> <map> edges.json out.json` | 11 s; 1 to 2 min |
| `ledges.mts` | can anybody climb up by a buttress, a sill or a turret: 180 aimed tries at every place | `PLACES=places.json SEEN=1 … ledges.mts <tree> <map> <size> [names …]` (form: `places-chapel-ledges.json`) | 10 to 20 s a place |
| `roomspots.mts` | of a room's open spots half a metre apart, how many a bot walks to from the corridor, and which of the rest it doesn't see either | `… roomspots.mts <tree> <map> rooms.json` (`[{"name", "x": [from, to], "z": [from, to], "y", "from": [x, y, z]}]`) | 12 s |
| `squeeze.mts` | can a body get through an opening it shouldn't (a barred window, a gap in a fence): eleven ways of moving, from both sides; run it once where the opening is open, to see that it would notice | `DAMAGED=1 … squeeze.mts <tree> <map> <size> x y z <x\|z> <half its width> [seconds]` (`DAMAGED=1`: everything that can break is gone) | 40 s |
| `start-lives.mts` | how dangerous is a start in real matches: for every life that begins on one of the map's own starts, when and from where the first enemy hit and the death came | `start-lives.mts <tree> <map> <mode> <seed> <seconds> [points]`, one JSON line a life; `points`: nobody respawns beside a teammate, so more lives begin on the starts; play the same seeds on both maps | a 300 s match with 24 bots 70 to 80 s |

`places-chapel-front.json`, `places-chapel-rear.json`, `places-chapel-outside.json`, `places-chapel-corners.json`, `places-pryce.json` (Harlan Pryce, 55 places) and `places-washrooms-….json` show the form of a places file. A body: small 0.62 m wide, standard 0.80,
large 0.94 (2.12 m tall); a step 0.3 m; bots want 2.0 m clear in a straight gap. Check breakable furniture too: it isn't in
`buildMapGeometry`, these scripts add it.


## 3. Ways and the bots' floor

| Script | What it answers | How | Time |
|---|---|---|---|
| `ways-all.mts` | the length of all 1,888 ways from every start to every flag, hill, pickup and mounted gun | `… ways-all.mts <tree> <out folder> <tag> <map>` writes `<map name>-<tag>.json` | 10 to 45 s |
| `waydiff.py` | how they change: lost, new, longest, by kind of goal | `python3 waydiff.py today.json new.json <new map>` | 1 s |
| `strips.mts` | where the ground shows between two floors: a doorway without a floor of its own | `… strips.mts <tree> <map>` | 5 s |
| the map check | does it load, what the validator says | in `<tree>/packages/server`: `node node_modules/tsx/dist/cli.mjs src/tools/validate-map.ts <map>` | 10 s |
| the bots' traps | places a bot can't leave | there too: `… src/tools/nav-audit.ts <map> --all` | 20 s |

## 4. Shots and boxes

| Script | What it answers | How | Time |
|---|---|---|---|
| `shots.mts` | do shots meet the same things on two maps, through up to five things: where, what it is made of, how thick | `… shots.mts <tree> <before> <after> 50000 x0 x1 y0 y1 z0 z1` | 20 s and 1 s per 4,000 |
| `whatshere.mts` | every solid box in a region and the piece it comes from | `… whatshere.mts <tree> <map> x0 x1 y0 y1 z0 z1` | 5 s |
| `near.mts` | every entity near a spot, set pieces expanded | `… near.mts <tree> <map> x y z [radius]` | 3 s |
| `gym-roof.mts` | how many shots fall through the gym's curved roof and go through its high windows | `… gym-roof.mts <tree> <map> …` | 8 s |
| `chapel-roofs.mts` | the same for the chapel's low rear part, straight down and from all round | `… chapel-roofs.mts <tree> <map> …` | 20 s |
| `chapel-corners.mts` | the same for the chapel's two rear corners, with 16,704 shots from the side at the turning wall | `… chapel-corners.mts <tree> <map>` | 10 s |
| `inwalls.mts` | furniture that reaches into a wall or a floor by more than so many cm, on the whole map (a plan or a picture rarely shows it) | `… inwalls.mts <tree> <map> [4]` | 6 s |
| `hairlines.mts` | edges that lie within 6 mm of another part's face: they draw as dashed dark lines from near | `NEAR=6 … hairlines.mts <tree> <map> x0 x1 y0 y1 z0 z1 [id pattern]` (`+` stands out of the face, `-` lies behind it) | 5 s |
| `boxes-of.mts` | a prop's collision boxes in its own frame | `… boxes-of.mts <tree> kit.seat.pew_pair_long[:variant]` | 3 s |

The corner tiles and the pointed door front are too many boxes to write by hand: `tiles-corner.py` and `tiles-door-front.py`
(`python3 tiles-….py <tree>/content/tiles/core.json`, the door front first, then `node tools/content/tiles.mjs`) hold their arithmetic, with the
measures at the top. The tiles themselves are ordinary entries of `core.json`; run on the finished file, both scripts change nothing.

## 5. What it costs

| Script | What it answers | How | Time |
|---|---|---|---|
| `counts.mts` | solid blocks, props, kinds, lights, tiles as the map check counts them | `… counts.mts <tree> <map> …` | 5 s |
| `bars.mts` | the same as MapMaker's bars, with draws and size | `… bars.mts <tree> <map> …` | 5 s |
| `kinds.mts` | how often each kind of prop stands on the map; with a pattern, where | `… kinds.mts <tree> <map> [pattern]` | 4 s |
| `budgets.mts` | what a map uses of MapMaker's limits, counted as the map check counts them | `… budgets.mts <map> …` | 3 s |
| `overlaps.mts` | does furniture reach into its neighbours or a wall | `… overlaps.mts <tree> <map> 'desk_chair\|armchair'` | 5 s |
| `onwalls.mts` | does a sign, picture, cabinet or other wall piece stand in its wall, or does a door's leaf cut through it | `… onwalls.mts <tree> <map> [cm]` | 4 s |
| `planpic.mts` | a drawn floor plan of a part of the map, one picture a floor (SVG): walls, furniture with names, lights, ladders, starts | `… planpic.mts <tree> <map> x0 x1 z0 z1 0,4,8 <out>` | 4 s |
| `floorplan.mts` | a floor drawn in letters: walls, sills, open floor, stairs down (a room's true inner size before furnishing it) | `… floorplan.mts <tree> <map> x0 x1 z0 z1 <floor height>` | 3 s |
| `lawn-under.mts` | does the lawn stand over a low bed's mulch, as the file has it and as it is played | `… lawn-under.mts <tree> <map> class_bed 3.2 1.1` | 3 s |
| `heights.mts` | does what a list sets down stand on its floor (`**` = no) | `… heights.mts <tree> <map> <list.json>` | 4 s |
| `aisle.mts` | what the chapel's middle aisle lets people see: the line along it, who sees the start in it, how far one sees in from outdoors | `… aisle.mts <map> …` | 40 s a map |
| `starts.mts` | can a body of each size stand at every fixed start and walk off | `… starts.mts <map>…` | 20 s a map |
| `course.mts` | the drill course: over all twelve obstacles on eleven lines, along the balancing logs and over them from the side | `… course.mts <map> <old\|a> <size>` | 25 s |
| `over.mts` | off the tower's deck, along the footpath through the course's gap (and single obstacles) | `OBST='[]' DROP='[-180.4,7.5,72.8,0]' PATHX=-138.9 … over.mts <map> <size>` | 15 s |
| `sight.mts` | which of the fixed starts a player on the tower's deck sees (leaves hide nobody) | `… sight.mts <map>=0,-0.4,112` (how far the tower stands from its first place) | 10 s a map |
| `drives.mts` | a bot at the wheel round the north-west junction, eight drives | `… drives.mts <map> <troop_buggy\|hauler\|speeder>` | 20 s |
| `drives-out.mts` | does a bot at the wheel get from where the vehicle stands to each place, and how much of the way did it stand still | `… drives-out.mts <map> places.json` | 1 min |
| `vehicle-fits.mts` | where on a bot's way is it too narrow for its vehicle (no match played) | `… vehicle-fits.mts <tree> <map> places.json` | 10 s |
| `crossing.mts` | the one drive between the north road and the south-west, both ways, four seeds: does a bot set off, which way, how long; the walkers' way its check runs along, its narrowest place, and whether the ways by the road and through the course's gap are wide enough | `… crossing.mts <map> <troop_buggy\|hauler\|speeder> [seeds]` | 25 s |
| `drives-any.mts` | a bot at the wheel between any places you name: does it arrive, how far, how close to a point of interest (a gate) | `… drives-any.mts <map> <troop_buggy\|hauler\|speeder> <drives.json>`, its form at the top of the file | 2 s a drive |
| `drives-home.mts` | a bot at the wheel of each vehicle from where it stands to 14 places | `… drives-home.mts <map>` | 3 min |
| `course-move.mjs` | writes step 79 from the maps before step 41 and after step 42 | `node course-move.mjs <before> <after> <list out> ['{"line":[[x,y],[x,y]],…}']` | 1 s |
| `samebag.py` | what differs between two map files, whatever the order | `python3 samebag.py a.json b.json` | 1 s |
| `phone.sh` | draws, triangles and materials of 34 views on Low at a phone's size, map beside map | build once: `cd <tree>/packages/client && node node_modules/vite/bin/vite.js build --outDir <build>`; then `phone.sh <build> <port> <out folder> today=<map> new=<map>` | build 4 min and 1.3 GB; 8 min a map |
| `unseen.mjs` | which drawn batches nobody can see from the views you name (hidden behind something, or beside the picture), with their triangles, on High | `… unseen.mjs <built client> views-draws.json out.json` | 4 min for 14 views |
| `phone-probe.mjs` | a phone's page with 64 players standing still: draws, triangles and materials of the views you name (and from all fixed starts), textures on the card, files and megabytes fetched | `PLACES=places.json VIEWS=views.json STARTS=1 node --experimental-transform-types --no-warnings phone-probe.mjs <built client> out.json [pictures' folder]`; forms at the top of the file | 2 min a map, 4 with all starts |

`dist-swap.py` (used by `phone.sh`) puts another map into a finished build; `phone-table.py` lays the results side by side. The
counts are exact; frame times from this kind of machine say nothing about a phone.

## Habits that saved time

- One browser at a time where you can, never a build beside two browsers, at most three helpers a lead.
- Look at every picture before you call it right: sunk signs, trees through roofs and door leaves in rooms never show in counts.
- Count kinds after every landing, not only at the end; count after refurnishing, not before.
- A measurement that prints nothing has measured nothing: check that the numbers are there.
