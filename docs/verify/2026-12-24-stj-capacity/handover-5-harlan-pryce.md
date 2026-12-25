# Handover 5, Harlan Pryce as it will land: holds

Capacity and validation, 25 December 2026. The map is the chain's third stage: chapel with the tennis court, the nine front buildings (`962feb370edd`), then Harlan Pryce, content
**`9b5f34d45962`**, made from the campus session's three lists (its branch, bba23e310: `pryce-hall` SEED 11, `old-showers` 121, `old-showers-pool` 122). Code: `wip/chapel-map-4`
abb2a6d01 with the piece's own mends (`patches/stall-gaps.patch`), as `landing.sh` takes them along. Everything here ran on exactly that. Nothing here is on the map.

**In short.** The hall can go on the map as far as I can measure it. It draws no more than the front does, on Low, on High and at night; every room is walked in three body sizes; bots play as before; the
map check, the traps, the partitions and the limits are in order. Kinds of prop stay at the limit of 120, so nothing new fits beside it until DeVarne's rooms bring them down (to 117 by Athletics' count).

## What a picture costs

The same 47 places as for [the front](handover-4-front-stage.md), and thirteen new ones in and before the hall ([views-hall.json](views-hall.json)). Low at 844 × 390, High at 1280 × 720. Counts, not times.

| Draws a picture | Today, Low | Front, Low | **Pryce, Low** | Today, High | Front, High | **Pryce, High** |
|---|---|---|---|---|---|---|
| Mean of the phone test's 34 places | 203 | 225 | **223** | 309 | 333 | **331** |
| Mean of all 47 | 202 | 223 | 222 | 309 | 332 | 330 |
| The dearest place, the far start | 375 | 411 | 406 | 520 | 563 | 558 |
| Triangles, million, mean of all 47 | 0.89 | 0.96 | 0.97 | 1.49 | 1.57 | 1.58 |

**The hall costs nothing more than the front does.** At most places the picture has up to 6 draws fewer: 12 old showers and 3 more pieces of the old packs go, and with them a material the whole campus paid for.
More only at the hall's own landing (7 on Low, 5 on High) and in the chapel (5).

In the hall itself, the same thirteen places on both maps:

| Draws a picture | Front, Low | **Pryce, Low** | Front, High | **Pryce, High** |
|---|---|---|---|---|
| Before the hall, on the lawn | 150 | 151 | 238 | 238 |
| Entrance, from under the arch | 144 | 146 | 271 | 274 |
| Washroom, ground floor | 334 | 331 | 488 | 483 |
| Offices, ground, second and top floor | 277, 278, 278 | 273, 274, 274 | 428, 426, 422 | 424, 422, 419 |
| Landings, second and top floor | 352, 350 | 345, 345 | 449, 450 | 446, 447 |
| Officer's home, second floor | 340 | 335 | 449 | 446 |
| Washroom, second floor | 168 | 173 | 242 | 243 |
| Bay window, top floor | 230 | 229 | 296 | 296 |
| West wing, its arches and inside | 110, 88 | 113, 92 | 160, 153 | 164, 157 |
| Mean of the thirteen | 238 | **237** | 344 | **343** |

Most rooms look towards the campus, through walls and windows, and were dear before; none is dearer now by more than five draws.

## At night, 64 players on High (CI's gate, at most 650 draws)

The same eighteen starts as for the front:

| Draws | Today | Front | **Harlan Pryce** | Limit |
|---|---|---|---|---|
| Mean of 18 starts | 472 | 498 | **507** | 650 |
| The dearest of them | 568 | 605 | **607** (`spawn_2913`) | 650 |
| Without the characters, mean / dearest | 418 / 529 | 447 / 555 | **453 / 558** | |

None of these is over the limit. **Corrected, 25 December, 09:35 UTC:** three starts I had left out are, at the campus's east rim: 679 to 683 on main's map of now, 712 to 736 with the front, **715 to 723 with Harlan
Pryce**. CI's gate never sees them. All starts and what helps: [night-starts.md](night-starts.md).

The hall's own share is about none: walls, paths, lamps, plants and the houses' shadows are the same to the draw, and merged furniture is four fewer. What is more moves by itself: guns
on the ground (+7), vehicles' wheels (+3), characters (+3).

**What a fight costs, seen on the way.** At first two starts far from the hall read 537 and 570 (`spawn_2914`, `spawn_2917`), 90 more than in the front's run. They were the last two in one running match, and
a fight stood beside the camera: twice the shadow casters, blood, smoke, muzzle flashes, and the old church's doors moving in the near shadow. At the beginning of a fresh match they read **455 and 484**, which stand
in the table; the front's map, replayed the same way in the same build, reads 480 and 513. So the hall adds nothing there, and one run differs from the next by up to 35 through what moves.

A fight right before one's eyes can cost 80 to 90 draws on any version of this map, today's too. The gate looks at one start by lot at the beginning of a match and won't see it; a player at the dearest start in such
a fight could be near 690. That is an old matter of the whole map, and no reason to hold this landing.

## Counts against the limits

| | With the front | **with Harlan Pryce** | Limit |
|---|---|---|---|
| Solid blocks | 2,765 | **2,782** | 3,000 |
| Props | 1,415 | **1,444** | 1,500 |
| Kinds of prop | 120 | **120** | 120 |
| Estimated draws | 131 | **131** | 136 |
| Lights | 210 | **221** | 256 |
| File | 802 KB | **823 KB** | 3 MB |

93 of the campus's 96 double walls stand; the other three are Harlan Pryce's wide offices, one on each floor, as the owner decided. No half wall is left over. Of the two old packs 26 pieces are left
(38 with the front, 111 today), none more of any kind.

## Getting about

- **Bots' ways:** 1,888 to every goal, 356.3 km together, none lost, none ends short. 17 are over 5 m longer, 21 shorter; the most +10.2 m.
- **In the hall:** all three floors, the wings and Aldergrove next door, 251 places, walked and run both ways in three body sizes: **2,976 of 2,976 walks arrive for each.** The least room overhead there is 2.57 m;
  the largest body needs 2.12 m.
- **Nobody stays anywhere:** no trap; 144 bodies of each size let loose for 20 seconds on each floor: none shut in, none caught. No new gap that could hold a body in the hall.
- **No floor is shut off** that wasn't before.
- **The roof** is closed everywhere, seen from above, the new middle and the lower west wing too.

What the check still names is old, and on today's map just the same:

- **At the pool,** 36 of 1,840 walks stop at a ladder or in the water. The way climbs there and my walker can't; bots do (the game's own ladder tests). The check counts them by themselves from now on.
- **The largest body has to crouch** on 86 of 1,840 walks, and arrives on every one: nine under Wexcombe's cellar arch (1.90 m), 77 at the pool's stair and lockers. Place by place the same today.
- **In Wexcombe's washrooms,** second and top floor, the stalls open 70 cm wide, and the usual body is 80 cm. Nobody walks in; who climbs over the partition gets out only by jumping. One of 144 loose bodies stood in one.
  Worth a mend one day in the piece `dorm_bay_end`; not this landing's matter.

## How bots play it

Twelve matches of three minutes on each map, 24 bots, the same modes and seeds (four each of Team Deathmatch, Capture the Flag, King of the Hill):

| | Front | **Harlan Pryce** |
|---|---|---|
| Kills a minute | 29.1 | **29.1** |
| Stuck, a bot an hour | 25.9 | **26.9** |
| of them for good | 1.60 | **1.25** |
| Metres a bot walks a minute | 263 | **257** |
| Share of the time in Harlan Pryce | 5.3 % | **4.0 %** (1.3 to 9.2) |
| Deaths there, a match | 0.4 | 0.1 |

Alike, within what one match differs from the next. Bots hardly fight in the hall, before and after: it lies at the campus's west end and has no goal in it.

## What I saw in the pictures

By day I looked at 23 pictures: all thirteen places, two closer ones in the wing and the two upper offices from inside on High, six of the places on Low. At night (the map set to 22:00) at eight more: front, entrance,
landing and bay window, each on High and on Low; they come from the gym's map, which has the same hall. All are software pictures from this container. The rooms are right on both settings, and nothing is missing on
Low. At night the windows are lit, the arch shows bright from the lawn, and one sees one's way in the three rooms I looked at. What I don't like:

- **In the west wing's back corner** a cream strip with a red foot stands in the stone, about a metre long, up to the ceiling. It is the wing's own corner pier (`sp_bld_r4pyyfgjon_18`, stone trim, at
  (−140.3, −75.7)), seen over the red cap of the old hall's buttress. It looks like a leftover. The wall's own stone on that one pier would hide it; it can come with any later landing.
- The sofas' backs are bare slabs, and in the officer's home and in the bay window's room one looks at one from the door.
- In the ground floor's washroom the plaster's relief is coarse where a lamp stands close above it. The whole campus has this plaster.
- The dark strip before the arch ends hard at the cobbles.
- The two lamp posts before the arch give no light at night; they don't today either.
- On Low the pilasters' sides towards the sun glow as thin bright lines, because Low draws no sun shadows. The old ranges beside the hall do the same today.

## Not proven

- **What a phone needs for it by itself.** The owner's phone has measured it only inside the finished copy: at its five places [1.6 to 2.6 ms a picture more than before the chapel, never over 26.2](phone/results-2026-12-25.md).
- How the hall plays with people in it. Bots spend 4 % of their time there.

## How to repeat it

```
FINISHED="<the front's map> <Harlan Pryce's map>" BUILDINGS=touched JOBS=2 bash check.sh <commit> <folder> --places <places.json>
node squares.mjs <built client> <low|high> <out.json> st_johns@views-47.json          the 47 places
node squares.mjs <built client> <low|high> <out.json> st_johns@views-hall.json        the thirteen of the hall; LOOKS=now SHOTS=<folder> takes their pictures
START=spawn_2914,spawn_2917 node gate-starts.mjs <checkout> <map> <map> <out.json> <built client>     the two starts at the beginning of a match
node --experimental-transform-types --no-warnings matches.ts <map> <mode> <seed> <out.json> 24 3 <areas.json>
```

The maps come out of the campus session's `landing.sh` (front, then pryce); their contents' numbers stand at the top. The partitions, the narrow gaps and the old packs are asked by `check.sh` itself.
