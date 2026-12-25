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
| **3. Architecture** | `wip/stj-architecture` | DeVarne's entrance and roof, the front buildings' outside, the outside details, the grounds (STJ-EXTERIOR) | step lists; new pieces of its own in `content/setpieces/campus_fronts.json` and `campus_roof.json`; `docs/verify/2026-12-24-stj-architecture/` |
| **4. Capacity and validation** | `wip/stj-capacity` | counts, ways, collisions, bots' floor and drawing cost of every joined stage; the basin idea, built and measured | `tools/content/kit/set.mjs`, `content/kitprops/room.json`; `docs/verify/2026-12-24-stj-capacity/` |

Nobody else touches the map file. Files not named here belong to somebody: ask the lead first (HANDOFF's claims say who).
`setpiece.entrance_porch` and the rest of `academy.json`, the paths and roads, `settle.ts` and MapMaker's own code are lane A's; the
doors' drawing (`scenarioVisuals.ts`) and the flags (STJ-FLAGS) are core-feel's.

## The common copy

**Since 10:17 UTC on 25 December the common copy is what `docs/map-briefs/st_johns/scripts/join-all.sh` makes at a commit the campus session names** (`claude/cool-allen-ckicpb`, about six minutes; every list of all four sessions in landing order, with what each stage costs). Below is the copy before that, which the older pages stand on.

`wip/stj-baseline`, moved on by the lead on 24 December, 23:10 UTC. The map is main's with **every finished list on it, in the order they go on the map**:

1. the first buildings with every room furnished, and the rectory's two mended windows;
2. the chapel, inside and outside;
3. Harlan Pryce with its offices, and the old showers of two halls out;
4. DeVarne's rooms, its north porch, its slit windows and arched top window;
5. the gym, the lockers and the pool as one building, the gym's front in rough stone, Tide's flag on the court with six of its starts;
6. Brennock, Aldergrove, Wexcombe with the clock tower's door, Lantern Hall;
7. the grounds: walks, beds with mulch, shrubs and white flowers, the oak, the cairn, the two maples.

Under it lie main (5b25bd824) and the second set of pieces with its generated content (`wip/campus-pieces-2` b553868a6). Your branch is one of its
parents, so `git merge origin/wip/stj-baseline` brings you there; where you have pushed since, keep your own file. Then

    bash docs/coordination/2026-12-24-stj-team/base.sh <folder for the copies> [your steps.json …]

writes one copy a building, `4-base.json` with everything, your own lists on top (`5-yours.json`), and prints what each holds. It takes two minutes. If your
`4-base.json` ends in the same content number as below, you stand on the same map as everybody.

| Copy | Solid blocks / 3,000 | Props / 1,500 | Kinds / 120 | Lights / 256 | Draws / 136 | Tiles | File | Content |
|---|---|---|---|---|---|---|---|---|
| `0-today.json` | 2,939 | 1,494 | 120 | 191 | 131 | 255 | 631 KB | 090c69b3b688 |
| `1-front.json`, the first buildings | 2,782 | 1,415 | 120 | 210 | 131 | 255 | 834 KB | de720d951a92 |
| `2-chapel.json` | 2,762 | 1,414 | 120 | 210 | 131 | 263 | 800 KB | 2f5f71845c94 |
| `3-pryce.json` | 2,773 | 1,445 | **121** | 221 | 132 | 258 | 819 KB | ea923e7988b5 |
| `3-devarne.json` | 2,734 | 1,492 | 118 | 223 | 129 | 258 | 820 KB | 3f4f2705c8b9 |
| `3-gym.json` | 2,778 | 1,490 | 117 | 225 | 128 | 258 | 823 KB | cd388d4aac12 |
| `3-halls.json` | 2,798 | 1,492 | 118 | 225 | 129 | 258 | 828 KB | 34d0ae2c95ef |
| **`4-base.json`: the common copy** | **2,811** | **1,492** | **118** | **225** | **131** | **258** | **967 KB** | **8fe4eb004210** |

The counts are MapMaker's own; role 4 takes them again, and what the map costs a player besides. Today's map stands at 56 blocks fewer than before because the
round turrets got lighter, with the same outline. Harlan Pryce alone is one kind of prop over the limit: the pool still holds the last old showers there. If it goes on the map before the gym does, `draft-old-showers-pool.json` (SEED 122) goes with it.

**Not on it:** what is held (DeVarne's court doors, the single walls, the porch's walk until the lawns' edges are in); `steps-gym-stone.json`, replaced by the
rough stone the owner has seen; `draft-old-showers-pool.json`, because the pool's rebuild brings stalls of its own; the lookout on DeVarne's roof, whose piece joins the
game once the owner has seen it; the washrooms and the second list of mulch, still being made.

Only the lead moves this branch, and says so. Work on your own branch from it; don't merge main.

## What each role may spend

Free on the common copy: 189 solid blocks, 8 props, 2 kinds of prop, 31 lights, 5 draws of the estimate.

| | Blocks | Props | Kinds | Lights |
|---|---|---|---|---|
| Athletics: the washrooms of the halls | 45 | 5 | 0 | 3 |
| Architecture: mulch at 12 more walls, the lookout, small mends outside | 30 | 0 | 0 | 0 |
| The campus session: mends | 15 | 2 | 0 | 5 |
| Kept back by the lead | 99 | 1 | 2 | 23 |

Net, after what goes out. Whoever needs more asks before building it. A saving counts once role 4 has measured it on the joined copy;
until then it is zero. No limit is raised, no partition taken out (93 of the 96 with Harlan Pryce's wide offices), no room emptied, nothing made plainer to win room.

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
