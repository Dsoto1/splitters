# St. Jasper's in four sessions (owner, 24 December 2026)

The owner, 24 December, 14:08 UTC: four sessions under lane B's lead; one common start, copies for
everybody, one hand on the map; claims and handovers written down; the order of deliveries stays as it is. "Preserve all 96
partitions, furnishings and visual detail. Validate savings before counting them." Placing something on the map and publishing it
stay decisions of their own, both the owner's.

The owner, 24 December, 19:17 UTC: "i will take your recs on harland layout, make it look good and work, thats all. we have made most of this map look great, now i think we can take some liberties against the original descriptors."
So: Harlan Pryce keeps its wide offices, 93 of the 96 double walls (this hall alone; everywhere else all of them stay), and what looks good and
plays well comes before being true to the reference. The limits below, furnished rooms, the held steps and pictures before anything goes on the map stay as they are.

## Who does what

| Role | Branch | Does | Writes |
|---|---|---|---|
| **1. Chapel and map** (the campus session) | `claude/cool-allen-ckicpb` | the chapel after the owner's playtest and its approved outside; joins what the other three hand over | alone `maps/st_johns.json` and `docs/map-briefs/st_johns/`; the kit's shared files as until now |
| **2. Athletics** | `wip/stj-athletics` | the gym, the pool, the bathrooms, the locker rooms and the ways between them (STJ-ACCESS) | in `content/setpieces/campus.json` only `setpiece.gym_bay`, `gym_entrance`, `gym_front`, `pool_hall`, `pool_locker_wing`; new pieces of its own at the end of that file; `docs/verify/2026-12-24-stj-athletics/` |
| **3. Architecture** | `wip/stj-architecture` | DeVarne's entrance, the front buildings' outside, the outside details, likeness to the references (STJ-EXTERIOR) | step lists; new pieces of its own in `content/setpieces/campus_fronts.json`; `docs/verify/2026-12-24-stj-architecture/` |
| **4. Capacity and validation** | `wip/stj-capacity` | counts, ways, collisions, bots' floor and drawing cost of every joined stage; the basin idea, built and measured | `tools/content/kit/set.mjs`, `content/kitprops/room.json`; `docs/verify/2026-12-24-stj-capacity/` |

Nobody else touches the map file. Files not named here belong to somebody: ask the lead first (HANDOFF's claims say who).
`setpiece.entrance_porch` and the rest of `academy.json`, the paths and roads, `settle.ts` and MapMaker's own code are lane A's; the
doors' drawing (`scenarioVisuals.ts`) and the flags (STJ-FLAGS) are core-feel's.

## The common copy

`wip/stj-baseline`: lane A's tools batch, the campus pieces (`wip/campus-pieces`) and the campus session's lists. The map is main's
with four drafted landings on it: the first buildings, the chapel's new layout, Harlan Pryce, DeVarne; every room furnished.

    bash docs/coordination/2026-12-24-stj-team/base.sh <folder for the copies> [your steps.json …]

It writes the five stages, and your own list on top, and prints what each holds. If your `4-base.json` ends in the same content
number as below, you stand on the same map as everybody.

Pinned 24 December, 14:36 UTC: the pieces at 601bf8a185, the campus session's lists at 25f9eb946b.

| Copy | Solid blocks / 3,000 | Props / 1,500 | Kinds / 120 | Lights / 256 | Draws / 136 | Tiles | File | Content |
|---|---|---|---|---|---|---|---|---|
| `0-today.json` | 2,995 | 1,494 | 120 | 191 | 131 | 255 | 631 KB | 99ac3b18ba40 |
| `1-front.json`, the first buildings | 2,838 | 1,415 | 120 | 210 | 131 | 255 | 834 KB | e59dcc3a53f7 |
| `2-chapel.json`, the chapel's new layout | 2,814 | 1,414 | 119 | 210 | 130 | 255 | 814 KB | 41a1966a8f19 |
| `3-pryce.json`, Harlan Pryce | 2,803 | 1,444 | 119 | 216 | 130 | 250 | 827 KB | bbf569268a55 |
| **`4-base.json`, DeVarne: the common copy** | **2,745** | **1,491** | **116** | **216** | **127** | **250** | **828 KB** | **867005247fb0** |

(The last column can't confirm a copy: every export stamps a new version id and date into it. With those two left out the common copy is `9f7b0a5cbda7`: `weigh.ts counts` in docs/verify/2026-12-24-stj-capacity/ on `wip/stj-capacity`. And 15 of the 96 double partitions are missing from `3-pryce.json` on; they are put back before Harlan Pryce is asked for.)

The counts are MapMaker's own; role 4 takes them again, and what the map costs a player besides.

Only the lead moves this branch, and says so. Work on your own branch from it; don't merge main.

## What each role may spend

Free on the common copy: 255 solid blocks, 9 props, 4 kinds of prop, 40 lights. The four halls still to come (Brennock,
Aldergrove, Wexcombe, Lantern Hall) take 15 blocks, 2 props and a kind.

| | Blocks | Props | Kinds | Lights |
|---|---|---|---|---|
| Chapel's outside | 70 | 0 | 1 | 0 |
| Athletics | 70 | 0 | 1 | 10 |
| Architecture | 40 | 2 | 0 | 4 |
| The four halls | 15 | 2 | 1 | 0 |
| Kept back by the lead | 60 | 5 | 1 | 26 |

Net, after what goes out. Whoever needs more asks before building it. A saving counts once role 4 has measured it on the joined copy;
until then it is zero. No limit is raised, no partition taken out, no room emptied, nothing made plainer to win room.

## Handing over

A handover is a commit on your branch and one message to the lead. It holds:

1. your step list (`steps-<what>.json`, applied by `base.sh` without a refusal) and, if there are any, your pieces with their tests;
2. matched pictures, before | after, from the same places in the same light: from above, from the ground, on the way in and through
   the openings, on High and on Low; looked at by you, flaws named;
3. walks with a small, a usual and a large body, both ways, on every stair, doorway and new way; the bots' ways; headroom;
4. what it adds and takes (blocks, props, kinds, lights, draws), counted by `base.sh`;
5. what isn't proven.

The lead looks at it, role 4 checks it on the joined copy, role 1 takes the list over and joins it, one building at a time. Then the
owner sees the pictures and decides. Nobody pushes a check, runs `pnpm prepush` or lands anything but the lead.

## Rules everybody forgets once

- Names are the game's own everywhere: St. Jasper's, DeVarne, Harlan Pryce … in pages, commits, file names and captions.
- Pictures the owner gives as references stay out of the repository.
- No Kenney or Quaternius piece, not one more. Our own pieces first, any map can use them.
- MapMaker's steps only: no hand edits of a map, no script for one map, no map format number.
- Software pictures and times are called that. A real phone's speed isn't known until somebody holds one.
- One build or browser at a time, no helpers of your own, no waiting loops. Everything pushed at each milestone.
