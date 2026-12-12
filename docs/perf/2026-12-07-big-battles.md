# Big battles hold their frame rate on any map (2026-12-07)

The owner, 2026-12-07: "this is focusing on game-wide large-scale battles that introduce lower frame rates. we want
the frames to be improved overall so it would not be a st. jaspers only job it would hopefully fix performance for any
and all maps. We shouldn't have to go in and tweak each and every map ourselves as the platform encourages custom made
maps which could be just as busy as jaspers."

So every saving here is engine-wide and decided while the game runs or as a map loads, from what is on screen and how
late frames are; no map file is edited and nothing is written for one map. Branch `wip/perf-battles`.

## How it was measured

This container has no GPU (SwiftShader draws on 4 shared cores: a frame takes 0.5-4 s), so frame rates say nothing.
What is compared: the game's own frame split (perfProbe: ms of our script per system per frame), counts that don't
depend on the machine (characters animated, characters casting shadows, effects alive, sparks and chips thrown,
splats built, draws, meshes, materials), and CPU profiles (ms a second, self and inclusive).

`tools/perf/crowd-cost.mjs` (more counts now: materials, effects alive, splats, debris, corpses, sparks and chips;
`CROWD_RAW` the raw CPU profile; `CROWD_STRESS` the stress scene; `CROWD_GOVERN_AB` the governor's A/B), 480 x 270,
High, 40 s warm-up, the player kept alive and turning a quarter turn a second, on four scenes:

| Scene | Map, mode, bots | Kind |
|---|---|---|
| St. Jasper's | `st_johns`, CTF, 57 | the owner's recording; big, built-up, long sight lines |
| Open | `norman_shores`, TDM, 48 | a wide open beach and bluffs (1,522 entities) |
| Small | `pantry_raid`, TDM, 40 | a small indoor map far over its 12 players: the fight is always in view |
| Stress | `frost_basin`, TDM, 60, `CROWD_STRESS=4` | a community map's worst case: the map's props and lights copied four times over, 3-12 m off each (1,040 more), made by the tool and served in place of the map's file (no maps/ file) |

## Where a big fight's frame goes (before)

Per frame, our own script (ms; SwiftShader frames, so per-frame work is a share of a slow frame):

| Scene | frame (ms) | js | render (JS side) | characters (update, clips, skin) | hands on guns | effects | ragdolls + effects physics | shadow maps | mesh evaluation |
|---|---|---|---|---|---|---|---|---|---|
| St. Jasper's | 1,050 | 45.1 | 44.9 | 11.5 (5.2, 6.0, 0.3) | 5.2 | 9.9 | 11.3 | 9.0 | 10.6 |
| Open | 4,319 | 22.0 | 48.8 | 7.7 (3.7, 3.8, 0.2) | - | 8.2 | 1.2 | 11.8 | 8.2 |
| Small | 540 | 42.0 | 31.2 | 17.5 (10.6, 5.8, 1.1) | - | 8.9 | 3.9 | 8.9 | 4.1 |
| Stress | 1,005 | 75.7 | 57.2 | 22.3 (14.5, 6.6, 1.2) | - | 4.6 | 23.0 | 14.6 | 7.6 |

And what grows (averages over 30 s):

| Scene | scene meshes (on) | materials | draws | shadow casters | characters in view | effects alive | splats lying | debris | corpses |
|---|---|---|---|---|---|---|---|---|---|
| St. Jasper's | 4,705 (2,362) | 878 | 552 | 58 | 5.9 | 13 | 17-23 | 34-37 | 9-24 |
| Open | 2,534 (1,369) | 710 | 535 | 101 | 1.9 | 4 | 2 | 0 | 2 |
| Small | 1,823 (527) | 977 | 323 | 87 | 14.6 | 42 | 21 | 22 | 20 |
| Stress | 2,266 (1,267) | 1,477 | 588 | 231 | 21.1 | 16 + 10 | 48 | 230 | 18 |

Where the script time goes, by function (CPU profile, inclusive, ms of every second; Small, the busiest fight):

| What | ms/s | Grows with |
|---|---|---|
| Splats: landing a decal (triangle gathering, `getVerticesData` turning quantized positions into floats every time) | 31.4 | splats asked for (fight) x the geometry round the hit (map density: 25 ms/s self in Stress) |
| Effects' update (`updateEffects`), of which the Godot effects' CPU particles 11.8 | 28.3 | effects alive (fight) |
| Characters (`updateAvatars`) | 18.5 | players |
| Body builds (`instantiateModelsToScene`) | 14.4 | deaths and respawns |
| Babylon's active-mesh walk and world matrices | 18.8 | meshes switched on (map + fight: effect pieces, puffs, shards) |
| Materials' scene-wide dirty walk (`_markAllSubMeshesAsDirty`, self) | 9.2 | effects started (each new effect material walks every mesh) x the map's meshes |

What this says, for any map:

- **The fight, not the map, sets most of it.** The per-frame systems that grow are characters (players near and in
  view), effects alive and the effects' physics (debris, ragdolls), and shadow casters (characters near you). The map's
  size shows in mesh evaluation and the shadow pass's static casters (St. Jasper's 4,700 meshes; Stress 231 casters).
- **Per-event costs multiply by the map.** A splat's cost grows with the triangles round it, a new effect material's
  dirty walk with every mesh in the scene: a busy community map makes each hit and each effect dearer.
- **Debris is the largest physics cost in a dense map** (230 bodies in Stress, ragdoll + physics 23 ms a frame here);
  lane B's `wip/perf-budget-flake` caps it (`effectsPhysics.ts`), so it is left to that branch.

## Step 1: the frame governor (`game/frameGovernor.ts`, `?perfoff=govern`)

Nothing can know ahead what a map or a fight will cost on a player's machine, so the game now watches. Each frame's
interval is judged against the frame budget (the frame cap, at most 60 fps: 16.7 ms, 33.3 with a 30 cap): in
half-second windows, when 40 % or more of the frames are late (past 1.2 x the budget) two windows running, the **load
level** steps up a quarter (0 to 1); after 4 s with every frame on time it steps down a quarter. A step down that brings
lateness back doubles the next wait (up to 32 s), so a machine at the edge settles instead of swinging. The level the
knobs read eases toward the stepped one at half a level a second. Frames over 250 ms (a hidden tab, a pause, a load) are
left out. A new match starts at 0.

What it cuts (each knob only what the player can't see; near combat feedback is never cut):

| Knob | At level 1 | Never cut |
|---|---|---|
| Characters' animation rate (`governedShare`, animLod.ts bands) | a character counts as 45 % smaller on screen: a far one steps a rung slower (each rate still smoothed between evaluations) | within ~8 m (bigger than `ANIM_SHARE_FINE`): every frame, full detail |
| Characters' shadows (`governedShadowCharacters`, view.ts updateAvatars) | the nearest 6 in view cast instead of 12, and a crowd's none past 18 m instead of 30 | within 10 m, and never fewer than 4 |
| Ragdoll tier (ragdollBudget.ts `tierFor`) | a body small on screen takes the cheap ragdoll a little nearer | within 10 m: full |
| One-shot effects (godotVfx.ts `play`) | past 15 m, a minor effect's cap 60 % lower, another's 40 % | within 15 m: the full cap |
| A hit's sparks and chips (impactVisuals.ts) | past 15 m, 40 % of them | within 15 m: all of them |
| Optional splats (splatPlace.ts `SplatBudget`) | 4 a second instead of 8, 0.75 ms of building a frame, none past 20 m (30) | a kill's pool always lands |

No knob flashes or flickers (Reduce flashing): a knob changes what starts from then on (effects, splats, bits, a
ragdoll's tier), or moves a distance band a little at a time as the level eases (a far character's shadow goes as the
reach passes it, as one already does walking out past 30 m). Lasting effects (fires, pads, portals) and anything already
drawn are not touched.

Browser tests (`?test=1`) and any page a script drives (`navigator.webdriver`: the e2e flows and the perf budgets of
`tools/perf/perf96.mjs`) hold the level at 0 unless the address says `?govern=<0..1>` (held) or `?govern=auto`: their
pictures stay put and the perf budgets keep measuring the whole cost (SwiftShader runs every frame late, so the
governor would always be at its most there). The performance overlay's report shows the level and its steps, and the
match recording's per-second rows have a `governLevel` field, so the owner's next recording says what was cut.

Tests: `packages/client/test/frameGovernor.test.ts` (on time with vsync jitter: nothing cut; late: a quarter after a
second, eased; a hitch, a hidden tab, a load: nothing; calm: back a step at a time; at the edge: no swinging; held
levels; each knob's near rule), `splats.test.ts` (the governed budget).

## After: the governor's knobs, measured in one match

`CROWD_GOVERN_AB=6`: the same match, its level held at 0 and at 1 by turns of 6 s (the first second of each left out)
over 72 s, so both levels see the same fight. Per frame (ms of our script) and counts:

| Scene | level | js | characters (upd + clips) | effects | ragdolls + physics | shadow maps | sparks + chips alive | characters animated a frame |
|---|---|---|---|---|---|---|---|---|
| St. Jasper's | 0 | 44.3 | 13.3 | 4.17 | 10.6 | 6.8 | 20.2 | 1.1 |
| | 1 | 46.5 | 15.1 | **2.70** | 7.9 | 7.3 | **9.1** | 1.8 |
| Small | 0 | 44.8 | 17.0 | 7.81 | 4.9 | 10.3 | 24.9 | 4.2 |
| | 1 | 47.6 | 14.1 | **5.34** | 5.9 | 8.0 | **10.8** | 3.4 |
| Stress | 0 | 66.2 | 19.3 | 5.00 | 19.0 | 12.6 | 0.9 | 3.7 |
| | 1 | 59.7 | 17.6 | **2.64** | 13.8 | 10.9 | 0.3 | **1.9** |
| Open | | 5 and 3 frames in 72 s (4 s frames): too few to compare | | | | | | |

- **Effects: 35-47 % less script a frame** on every scene with a fight (4.2 → 2.7, 7.8 → 5.3, 5.0 → 2.6 ms), and a
  far hit's sparks and chips more than halved.
- The characters' and shadows' times barely move here, and that is expected: at a frame a second every character is due
  every frame by its time rule, so the bands only show at real frame rates. They are counted instead
  (`tools/perf/anim-census.mjs`, now with the governed bands and the shadow casters: the distances of the characters in
  view sampled four times a second over 40 s, the evaluations a second worked out at a real frame rate):

  | Scene | characters in view | evaluations/s at 39 fps, level 0 → 1 | at 60 fps | characters casting shadows, level 0 → 1 |
  |---|---|---|---|---|
  | Small | 11.4 (3.7 within 15 m) | 229 → **161** (-30 %) | 343 → **238** (-31 %) | 5.9 → **3.5** |
  | St. Jasper's (the fight 40 m+ off) | 7.6 | 53 → **46** (-13 %) | 68 → **58** (-15 %) | 0 → 0 |
  | Open (none in view from the spawn) | 0 | - | - | - |

  Each evaluation is a character's clips, bones and aim (Performance round 4: the bulk of "characters" in a crowd), and
  each character caster is a skinned body drawn into the shadow maps (the most expensive casters, round 5).

On the owner's St. Jasper's recording (26 fps, effects 5.9 ms a frame, characters 4.4) the governor would sit at level 1
within a few seconds; from the figures above that is about 2 ms less of effects a frame and 13-30 % fewer character
evaluations, more in a close fight. Whether that reaches a given frame rate on the owner's Mac needs his recording (the
recording now says the level).

## Pictures

`tools/perf/crowd-cost.mjs` with `CROWD_SHOTS` (the camera put behind the nearest character at 2.2, 9 and 28 m, and
the crowd view), each scene played once at a held level 0 (`?govern=0`) and once at a held level 1 (`?govern=1`),
1280 x 720 at deviceScaleFactor 1, High: `docs/pictures/govern-small-{level0,level1}-{near,mid,far,crowd}.jpg`.
The two runs are two moments of two fights (the knobs change what starts and how often a far body is posed, which a
still picture can't show side by side); what the pictures check is that nothing near looks worse at level 1: the
near and mid characters are drawn and posed alike, their shadows are there, and the hits and blasts near the camera
keep their sparks and effects.

What I saw (looked at, each pair). Small (pantry_raid, 40 bots): at level 1 the near and mid characters are posed and
shadowed as at level 0 (B1-near: a character firing behind cover with its muzzle flash; level 1 mid and far: a
rocket's whole fireball and smoke a few metres off, the characters beside it posed, their tracers drawn); the crowd
view at level 1 has its smoke rings, splats and blast debris. Nothing near is missing or coarser; the level 0 near
and crowd shots fell on the countdown and the intermission, so they show the room rather than the fight. St.
Jasper's (57 bots) was shot too, but the camera never found a character there (the fight was past 70 m, `characters
0` in both runs: the scene, grass, trees and HUD alike at both levels), so those pictures are not kept. Not a
same-frame comparison: two live matches, the same places. A frozen-moment pair (one page, the level switched with
the simulation paused) is the better check and is listed in the next steps.

## Step 2: a splat finds what it lands on faster (`game/splatDecals.ts`, `game/splatSurfaces.ts`)

Next step 1 below, built on `wip/perf-battles-2` (on top of step 1). A splat (blood, oil, a scorch's drip) gathers the
drawn triangles round it before Babylon clips its decal from them; on any map that search was most of a splat's cost,
and it grows with the map, not the fight. Profiled (`tools/perf/splat-cost.mjs SPLAT_PROFILE=1` on an unminified
build): on Pantry Raid the triangle test of whole small meshes (under the old 2,000-triangle grid line, a thin-instanced
pickup once per instance) and the quantized positions turned into floats again for every splat (`GetFloatData` and its
garbage); on St. Jasper's the walk over all ~3,200 scene meshes for every splat, most of them shadow stand-ins, effect
templates and culled cells.

What changed, for every map alike (nothing per map, nothing stored):

| | Before | After |
|---|---|---|
| Meshes looked at | every scene mesh, every splat | a kept index of the meshes that can take a splat (not characters, effects, splats, shadow stand-ins, backdrop, foliage): the still ones (frozen, or the same world box as 2 s before) by 16 m cells, the moving ones and any added since in a short list; made again every 2 s. Every candidate's box, on/off, visibility, material and kind are still checked for each splat as before |
| A mesh's triangles | a grid only past 2,000 triangles; a smaller mesh walked whole (through a generator) | a grid past 256 triangles (built once, in idle moments or at the first splat); a triangle in several cells taken once by a stamp, not a Set |
| Positions and normals | turned into floats for every splat (quantized and interleaved buffers) | kept per vertex buffer while its data is the same |

The same triangles are gathered (a unit test checks the grid against walking the mesh, splat after splat with one grid,
and the index against plain boxes), so the decals are the same; the physicsfx flow's splat wraps the canyon floor as
before (54 of 54 corners on the ground; its picture looked at).

`tools/perf/splat-cost.mjs` (new): an offline match with no bots, 144-176 splats landed whole at fixed places round the
middle of the map's drawn world (found by picking, Math.random seeded), 4 rounds, the median of rounds 2-4 a splat; the
first round also builds grids. Medians, interleaved runs on the same machine (a run's own spread is up to ±30 % here):

| Map | gather before → after (ms a splat) | whole land before → after | first round before → after |
|---|---|---|---|
| St. Jasper's (3,200 meshes) | 1.30 → 1.05 (-19 %) | 1.58 → 1.46 (-8 %) | 2.76 → 2.2 (-20 %) |
| Frost Basin | 0.65 → 0.37 (-43 %) | 1.15 → 0.78 (-32 %) | 1.90 → 1.5 (-21 %) |
| Pantry Raid (pickups move, so the places vary) | 0.63 → 0.40 (-37 %) | 0.90 → 0.65 (-28 %) | 1.43 → 1.2 |

(Before: 5 runs of the base build; after: the 2 runs of the final code. The intermediate versions measured between,
the receiver list alone and the index without the "same box" rule, fell in the same range.)

In a fight's terms: the Small fight's 31 ms/s of splats (8 a second at most, SplatBudget) was mostly gathering, so about
a third of it goes; on a map of thousands of meshes every splat's search is about a fifth cheaper. What is left of a
splat on St. Jasper's: the still-loose list (about 1,100 meshes looked at a splat in a fresh index: unfrozen kit
pieces, prewarm guns, templates), the decal's clip (0.2-0.3 ms) and its material.

Found on the way (not changed here, for the fix batch): splats are laid on the player's held gun, first-person head and
the turning pickups (`held_`, `char_#_fpHead`, `pickupBatch_`: they pass `receives`), where they stay in world space as
the thing moves on. Those receivers should be left out (a moving or first-person mesh takes no splat).

Port lesson: a measuring tool's preview server on a port another session already serves measures that session's build
(`--strictPort` fails quietly and the page loads); splat-cost and crowd-cost now refuse a busy port.

## Step 3: net in and the start of a match (`game/eventFx.ts`, `content/freshMaterials.ts` installMaterialWalk)

Next steps A and B below, built on `wip/perf-battles-3` (on top of step 2). `tools/perf/net-in.mjs` (new): an offline
match from its start, a CPU profile of the first 30 s, every message-handling task (the worker's onmessage and the
coalescer's flush) timed from the samples and the longest ones broken down by what under `Session.onMessage` they ran,
with the frame split's net in and effects per frame. St. Jasper's CTF, 51 bots, High, 480 x 270, unminified build.

**What the long tasks were.** Not the state: a snapshot's state is a few ms, and snapshots queued between frames were
already merged into one (`SnapshotCoalescer`: newest state, every event; its tests pin that). The time was what a
message's events start on screen, inside the handler: remote players' muzzle flashes (11 ms/s of the 39.5 ms/s in the
handler), a blast's scorch (6.4), a kill's blood pool (6.2), rounds' holes (3.6), glass (1.8). Most of the flashes'
cost was one Babylon walk: each new material, and each texture, mode or alpha it sets, walked every mesh in the scene
(`Material._markAllSubMeshesAsDirty`) looking for the meshes it is on. A character's first flash makes a material and
sets six of them; with ~5,000 meshes on St. Jasper's that is 1-2 ms a character, and as the first fight comes into view
40 characters fire their first shots within a second. The owner's recording says the same of the start (B): between 14
and 20 s the scene's materials went from 1,762 to 2,235 (flashes, flash rigs, blood and scorch splats, effects), net in
averaged 31-106 ms a frame and "other game" (the frame-start flush of the same messages) 25-58 ms. No body was built in
those seconds (`built` 0-0.25 a second: bodies already go one a frame); the 315 ms outside the frame at 19 s came with
the heap dropping from 1,445 to 1,085 MB, a full garbage collection.

What changed, for every map alike:

| | Before | After |
|---|---|---|
| A material's dirty mark | walks every mesh in the scene | walks the meshes it is on (`material.meshMap`, which Babylon already keeps) and their instances; a multi-material's subs, a render pass's material and the default material walk as before. The same submeshes are marked (`test/materialWalk.test.ts` compares with Babylon's walk on clones, instances, a mirrored instance, a multi-material, a pass material, a moved and a disposed mesh). `?perfoff=matwalk` |
| A message's visuals (flashes, tracers, impacts, holes, blood, blasts, scorches, glass, debris, arcs, pickup sparkles) | run inside the message handler | handed to the frame: run at the next frame's start, before it draws (so with time to spare they show on the same frame as before). Near the camera (15 m) or with no place: always that frame. Further off: oldest first within 4 ms a frame (2 ms at the governor's full level), at least one a frame; a passing one (flash, tracer, sparks) already put off a frame and waiting over 0.4 s is let go, a lasting one (hole, pool, scorch, glass, debris) always runs. `?perfoff=eventfx` |
| What the handler still does at once | | everything the game needs from an event: scores, the feed, hit and kill markers, damage numbers, sounds, the kill cam, prediction and reconciliation, a body's shove and flinch, a prop's break state, camera shake. The match, hit registration and the interpolation clock (`renderTick`, sent with inputs) are untouched |

Browser tests and driven pages run every visual at the frame's start with no budget (`?fxbudget=<ms>` or `auto` to
measure the budget); a hidden tab runs them in the handler as before (no frames come); a new round drops what waits.
Tests: `test/eventFx.test.ts` (on time when there is room, a burst spread oldest first, near always first, what may be
let go and what never, the governed share, a visual added or failing while the queue runs, hidden and off), and
`test/materialWalk.test.ts`.

Measured with `net-in.mjs`, the same build, `?perfoff=matwalk,eventfx` and without by turns, 2 runs each (two fights,
so the counts differ by run; frames are 0.9-1.2 s here, so each frame handles about a second of the fight's messages):

| | off (run 1, 2) | on (run 1, 2) |
|---|---|---|
| Message handling outside the frame (ms/s) | 33.0, 24.3 | **5.6, 7.2** |
| Its tasks over 30 ms / the longest (ms) | 14 / 75, 7 / 45 | **0 / 11, 0 / 16** |
| Net in a frame, avg / p95 (ms) | 54.5 / 107, 40.5 / 109 | **9.0 / 23, 8.3 / 24** |
| The visuals run at the frame's start (ms/s) | - | 22.6, 19.1 |
| Materials' dirty walks (ms/s, all of the page) | 16.8, 14.6 | **0.0, 0.0** |
| Remote muzzle flashes (ms/s) | 5.7, 7.5 | 1.0, 0.7 |

So the handler's long tasks are gone (none over 30 ms, the longest 11-16 ms, in a software-drawn page that handles a
second of a 51-player fight a frame), the dirty walks (15-17 ms/s) are gone everywhere, not only in messages, and the
visuals run where the frame can budget them. Here, unbudgeted, their total is about what it was (the moved work is
mostly blood pools and holes, splat building); on a player's machine at 24-60 fps a frame meets a few messages' worth,
the near ones at once and the far ones at 4 ms a frame. Expected on the owner's recording: the 55-91 ms onmessage tasks
down to a few ms, the first-fight hitches (200-360 ms, 470 new materials each walking 5,000 meshes) without the walks,
and net in's 5.4 ms a frame average to about 1-2. The 19 s garbage collection: step 4.

## Step 4: garbage, made less of (`wip/perf-battles-4`)

The owner's recording has a 315 ms stall at 19 s: the heap went from 1,445 to 1,085 MB, a full garbage collection, and
the heap climbs 12-20 MB a second between them (another one at 50 s, 1,595 → 1,053). What fills the old space is what
lives past two scavenges: on a 26 fps machine, anything kept more than about half a second (an effect's particles, a
fight's tracers and puffs) or made in a burst while other work is in flight. So what a big fight makes per frame and per
event was measured and cut where it is made, for every map alike (nothing per map, nothing stored).

**How measured.** `tools/perf/match-profile.mjs` has a `gc` step now (a trace of the page thread: scavenges and full
collections, their ms a second and longest pause, MB freed a second, and how fast the heap left after each scavenge
grows, i.e. what reaches the old space) beside its allocation step (V8's sampling heap profiler, garbage included,
summed by function and by what of ours called it). It refuses a busy port now, like the others. St. Jasper's CTF 51
bots and Pantry Raid TDM 40 (the Small fight), High, 40 s warm-up, 30 s each step, an unminified build of origin/main
(a4765f7bf) and of this branch by turns. SwiftShader makes 1-3 frames a second here, so a frame's garbage is reported
per frame (KB) and the rest per second of play.

**What made the garbage** (before; KB a frame or MB a second of play; St. Jasper's / Small):

| Where | How much | Kind |
|---|---|---|
| Effects' particles (`godotVfx.ts` Emitter): a new particle object with two vectors and an array, and every frame for every particle a matrix, a quaternion, several vectors, the list filtered into a new array; props' matrices; tracks' keys split and their vectors made | 1.8-3.7 MB a frame, about 50-130 KB per effect alive per frame | frame |
| Splats: triangles written into the gathered arrays and cut off again when they faced away (the arrays trimmed and regrown) | 3.8-4.4 MB a frame of splatting; 12 MB/s in the Small fight | event |
| A body built: each skinned part cloned re-skinned all its vertices on the CPU to work out its bounds (a copy of the positions, the bone weights read out again) | 4.5-7.4 MB/s while bodies are built | event |
| Debris removed: Rapier's `removeRigidBody` copies every collider of the world into a new array and asks the WebAssembly side about each (the map's thousands of static shapes) | 2.5 MB a frame when debris goes (St. Jasper's) | event |
| A character's first long-gun grip: the torso measure made a vector and a string for every torso vertex and triangle centre | 0.6-1.1 MB a frame round the first fight | event |
| Burning patches and blast smoke (`patchFire.ts`): the frame's cards pushed into new arrays, then copied again into more arrays before the instance buffers; puffs and embers filtered into new arrays | 0.5-0.9 MB a frame in the Small fight | frame |
| Smaller, every frame: Godot curves read by destructuring (an iterator a call), blood drops and tracers and impact puffs (a vector a step, filtered lists), ember texels (an array a texel), the shadow casters' moving list (its store let go and regrown), the message visuals' queue (a record and an array a visual) | 0.1-0.6 MB a frame together | frame |

Net decode is not among them: binary snapshots already read into a ring of reused player objects, and the message
handler makes 0.4 MB/s.

**What changed** (each the same result as before, made without the garbage):

- **Effects' particles in place**: a particle is taken from a shared pool (up to 4,096 kept) and given back when it ends
  or its effect goes; its start written into its own vectors (the cone's axes worked out once per emitter); the frame's
  update uses scratch matrices, quaternions and vectors and compacts the list in place, in order. Props use scratch;
  a track's "node:property" is split once; a key's vector written into scratch the prop copies at once. Same draws in
  the same order: `test/godotVfxReuse.test.ts` plays every effect of every pack (100 plays, one-shot and lasting) with
  seeded draws and compares every frame's particle matrices, colours and extras with what the old code drew
  (`test/fixtures/godotVfxFrames.json`, written from origin/main's code).
- **Splats**: a triangle is placed in scratch and added only when kept (`splatSurfaces.ts` gatherTriangles; lengths
  by `Math.sqrt`, as `Math.hypot` allocates every call). The same triangles in the same order (the grid test).
- **Body builds** (`content/pointCache.ts`): while a character is instanced, a skinned clone's bounds reuse the skinned
  positions its first clone computed, as long as the bones and morph influences are the same numbers (a clone shares
  its source's geometry and, while it is built, its rest-posed skeleton); Babylon's own bounds code then runs on them,
  so the mesh's and its submeshes' bounds are as before (`test/pointCache.test.ts`: equal to a plain clone's, skinned,
  computed again for another pose).
- **Debris removal** (shared `sim/effectsPhysics.ts` `removeBodyQuick`): Rapier unmaps the body's own colliders before
  it removes it, so its walk over every collider afterwards finds nothing; it is skipped for that call
  (`test/effectsPhysics.test.ts`: the collider map agrees with the world collider for collider after removals, joints
  go, the world's list is never copied).
- **Torso measure**: cells keyed by a number, points tested in scratch and copied only when kept (the same points in
  the same order: `test/torsoSurface.test.ts`).
- **Fires**: the frame's cards in float64 lists kept between frames, written straight into the instance buffers;
  puffs and embers aged out in place (`test/patchFireFrame.test.ts`).
- **The rest**: `sampleCurve` indexed, `emberTexels` without a colour array a texel, `burningShare` without an
  iterator, blood drops, tracers and impact puffs moved in place with scratch, the shadow casters' moving list kept at
  its longest, the message visuals' queue reusing its records and its two lists (`test/eventFx.test.ts`).

No look changes: nothing here decides what is drawn, only how the same numbers are made; Reduce flashing is not touched.

**After.** Allocation by function, before → after (St. Jasper's 2 runs each at 480 x 270, 1 each at 128 x 72; Small 3 and 4
at 128 x 72, 1 and 1 at 480 x 270; every run its own fight, so the counts differ by run):

| | St. Jasper's before | after | Small before | after |
|---|---|---|---|---|
| Effects, per effect alive per frame | 62-128 KB | **26-44 KB** | 49-105 KB | **19-35 KB** |
| Effects, a frame (13-20 effects St. Jasper's, 33-48 Small) | 0.85-3.2 MB | **0.34-0.53 MB** | 2.1-3.7 MB | **0.6-1.6 MB** |
| Bodies' bounds (MB/s of play) | 3.4-7.7 | **1.4-4.5** (what is left: each part's first skinning, the glTF loader's bounds on a body file's first load, Babylon's min and max) | 2.9-4.5 | 1.7-3.7 |
| Debris removal's collider walk (MB/s) | 0.4-1.9 | **0** | 0.2 | **0** |
| All the page's script (MB/s) | 23-29 | **19-24** | 46-56 | **27-46** |
| Splats' triangle gathering, per splat (Small, 1 and 2 runs of the last build, 101-109 splats in 30 s) | | | 195 KB | **117-164 KB** (what is left: the kept triangles themselves) |

What it means on a player's machine: the per-frame part grows with the frame rate. At the owner's 26 fps, a St.
Jasper's fight with 13 effects alive made about 0.8-1.7 MB of effects garbage a frame before, 20-45 MB a second (each
particle's objects living as long as the particle: the kind that reaches the old space), and makes about a third of that
now; the per-event part (splats, bodies, debris) no longer scales with the map's colliders or a body's vertices. Here,
at 1-3 frames a second, the trace's scavenges and old-space growth are set by the per-event part and the fight
(2-5 MB/s growth either way, no full collection over 30 s in most runs, the longest scavenge 15-53 ms before and
15-28 after), so the full-collection stall itself has to be read from the owner's next recording: fewer and later
full collections, each over a heap that grew slower.

What is left, by size: Babylon's own decal clipping (`CreateDecal`: a DecalVertex and vectors per vertex, 1.5-2 MB a
splat-heavy frame), a material's defines rebuilt for each new submesh of a transparent effect (Babylon), Rapier's
ray results (a WebAssembly object and its finaliser a cast), the glTF loader's bounds on a first load. A body file's
first load and Babylon's decal builder would be the next cuts (a decal clipper of our own writing into kept buffers).

## Step 5: far effects at a lower rate, fewer far chunks, kill pools spread over frames (`wip/perf-battles-5`)

Engine-wide, nothing per map. All three act only while the frame governor cuts (its level above 0), except the pools.

- **Far effects step every second or third frame** (`game/godotVfx.ts` `frame()`, rule `frameGovernor.ts`
  `governedStride`; `?perfoff=fxstride`). Each playing effect is tested against the camera's frustum (a sphere of 8 m
  times its scale) and its distance: within GOVERN_NEAR (15 m) and in view every frame, as before; in view out to
  GOVERN_FAR (40 m) every 2nd frame; past it, at a level of 0.5 or more, every 3rd; out of view every 2nd (3rd at 0.5
  or more). A skipped frame's time is owed and the next step takes it all, so an effect keeps its timing and ends on
  time (within its stride). Effects are spread over the frames by their id, a moved lasting effect (one following a
  body or a gun) never skips, and nothing gameplay reads comes from these meshes (they are drawn only).
- **Far blasts throw fewer, shorter-lived chunks** (`view.ts` `debris()`, `governedDebris`): past 15 m, at the
  governor's level, the count is `1 - 0.5 × level` of it (at least 2) and the chunks live as long times that share
  (at least 1.5 s). Debris is drawn only (effects physics, not the match's).
- **Kill pools wait for a later frame** (`splatDecals.ts` `LandOptions.later`, `bloodVisuals.ts`): the owner's
  St. Jasper's recording of 2026-12-08 (65 players, build 12c5d66) had 40-52 ms of effects a frame at 128-135 s round
  (0,0) with ~25 effects alive. A profile of a 63-bot St. Jasper's fight here puts it in the kill handler's blood pool:
  `kill → land → splat → build` 512 ms of 30 s, of it `gather` 348 (a burst of kills near the camera, which eventFx
  always runs at once, built every pool in one frame; a kill's pool was never put off). godotVfx itself was 100 ms
  update + 29 ms play + 4 ms of its dimmed steps' materials over the same 30 s, and no shaders were built in play
  (shadersNew 0). Now a pool is built at once while the frame's splat time (1.5 ms, less while the governor cuts) has
  room, otherwise in the next frames, at least one a frame, oldest first (never dropped; at most 24 wait, past that
  the oldest is built at once). A pool spreads in over a quarter second anyway, so a frame or two later doesn't show.
- What else rose in the recording's window (materials 1622 → 2357, textures 641 → 880, both falling again): by name
  (`CROWD_CENSUS=1`), a splat's own material (`splat_blood`, one each), the characters' bodies (`avatar_#_mat`,
  `meshy`, a respawn's new body with its materials cloned) and unnamed textures (+59 in 40 s, with the characters'
  textures sharpening as they come near: charTexMB 5 → 27-38). The profile's 752 ms of `texImage2D` in 30 s was image
  uploads outside the frame (load callbacks), and the PBR programs built mid-fight (`isReadyForSubMesh →
  createEffect`, 700 ms) were opaque meshes' (a body's material getting its texture), not effects'. Those are the
  characters' (lane B's far characters work), not the effects'.

**Measured** (`tools/perf/crowd-cost.mjs`: `CROWD_STRIDE_AB=6`, the governor held at 1, the stride off and on by
turns; this container was shared with another helper's tests, so frames were slow and few and only the effects'
own timer is worth reading). Pantry Raid TDM 40: the effects' update **16.6 → 12.6 ms a frame** (-24 %), steps
130 → 79 a frame (57 put off). St. Jasper's CTF 63: **6.4 → 4.4 ms a frame** (-32 %), 29 → 8 steps (14 put off).
Splats there: 109 built in 40 s, 5.8 ms each in this container (the longest 125 ms, a big mesh's first grid), 107 of
them waited a frame (each splat here costs more than the frame's 1.5 ms, so one a frame).

Tests: `vfxStride.test.ts` (near effects identical at level 1 and 0 over four packs; a far one keeps its timing;
off-screen and middle distance; a moved one never skips), `frameGovernor.test.ts` (`governedDebris`),
`splatsLater.test.ts` (a pool waits once the frame's time is spent, is built in the next frames, a long queue builds
its oldest at once, a new round drops what waits).

## Step 6: far explosions every frame, fewer, larger particles (`wip/far-blasts`, 2026-12-11)

The owner (2026-12-11): "some of the animations (explosions) seem like they stutter, could that be due to how far away
I am? looks like the vfx is missing frames ... Are we able to do that without impacting performance?" It was step 5's
stride: while the governor cuts, an effect in view past GOVERN_NEAR (15 m) stepped every 2nd frame, past GOVERN_FAR
(40 m) every 3rd, its missed time summed into the next step, so a far blast's fireball and shrapnel jumped in steps of
three frames. One rule, `game/frameGovernor.ts` (`governedStride`'s `blastAge`, `farBlastShare`, `farBlastAmount`),
used by `godotVfx.ts` for plays marked `blast` (`view.ts` `blastFx`, the one explosion play: grenades, rockets,
barrels, vehicles); `?perfoff=farblast` brings back the old way (stride and every particle).

- **The burst every frame.** An explosion in view steps every frame through its burst (`FAR_BLAST_BURST_S`, its first
  0.8 s: fireball, flash, rings, shrapnel flying out fast), at any distance, then every second frame (its smoke rising
  and thinning, under a pixel a frame that far off). Off screen it strides like any effect. Within 15 m nothing changed.
- **Fewer, a little larger particles far off.** As it starts, each of its emitters of 4 or more particles puts out
  `farBlastShare` of them: all within 25 m (`FAR_BLAST_FROM`), down to half at 60 m (`FAR_BLAST_TO`) and beyond, a smooth
  ramp between, times the governor's level up to half (with nothing cut, every particle as made). Each is drawn
  (amount / count)^0.25 larger (`FAR_BLAST_GROW`: 1.19 at half). The area-preserving √2 was tried first: a blast's
  puffs overlap in a dense cloud, so the larger cards swelled its outline by about a fifth in the pictures; the fourth
  root keeps the outline. The core, rings and single flashes keep theirs; colours, timing and fades are the pack's; a
  sub-emitter's particles follow their parent's count and size.

**Measured** (`tools/perf/far-blast-cost.mjs`: a 96 m map made in MapMaker, the governor held at 1, the page's clock
frozen and stepped at 30 fps, a grenade blast every 5 frames at 30-75 m in a 40-degree cone ahead, 300 frames; the same
build with and without `?perfoff=farblast`, two runs each way alternating; this container shared with other sessions'
builds and tests, so only paired numbers mean anything):

| a frame, 9 explosions alive | before (`perfoff=farblast`) | the first try (every frame, √2) | after |
|---|---|---|---|
| Effects' own update (script ms, real time) | 1.20 / **1.42** | 1.86 (+55 %) | **1.42** (runs: 1.252 / 1.251, 1.581 / 1.595) |
| Particles alive (mean, peak) | 1,149, 1,610 | 781, 1,087 | **768, 1,074** (-33 %) |
| Effect steps taken / put off | 3.86 / 5.23 | 9.23 / 0 | 5.88 / 3.33 |
| Frame (SwiftShader, GPU waited for) | 772 ms | 754 ms | 741 ms (drawing pixels on the CPU: noise) |

(The first try's column is from an earlier pair of runs, whose "before" was 1.20.) Stepping every far blast every frame
for its whole life cost 55 % more effects time than the stride saved, as each step has a fixed part (tracks, props,
buffers: about 0.07 ms) the fewer particles can't pay for; every frame through the burst only, and every second frame
after, costs the same as before within the runs' spread. A NullEngine bench of the same barrage (600 frames, four
alternating pairs) agreed: 0.204-0.220 ms before, 0.186-0.193 after.

Pictures (`BLAST_SHOTS=docs/pictures`, a 960x540 view at device scale 2, each frame a square round the blast drawn at
twice its size): `docs/pictures/far-blast-before-after.jpg`, six frames in a row of a grenade blast 55 m off, 0.4-0.57 s
in: before, frames 1-3 and 4-6 are the same picture; after, every frame moves. `docs/pictures/far-blast-look.jpg`, one
frame 0.4 s in, before | after: the same outline and colours with half the smoke puffs.

Flicker check: the night scene's `farblast` moment (three grenade blasts 50 m off in 1 s, the governor held at 1),
in flow `flashing6`.

Tests: `packages/client/test/farBlast.test.ts` (the stride rule with an age; a marked blast 55 m off never put off through
its burst at the full level, every second frame after, an unmarked one or with `farblast` off put off; behind the
camera it strides; the share's ramp; the count and size; a far blast's emitters halved and a little larger, near or
with nothing cut as made, its core and rings whole, its particles alive about half).

## Next steps (by expected payoff)

The owner's recording of St. Jasper's CTF, 51 players, build acc4ba4 (M1 Pro, High, no governor yet; `compare.mjs`
against r1206b): 41.6 ms a frame (24 fps), 254 hitches over 50 ms a minute-and-a-bit, 3 over 250 ms. Besides the hands
on guns (+4.5 ms, another helper's `wip/fix-hands-cost`), two costs the steps below don't cover, placed by payoff:

- ~~**A. Net in: the match's messages handled in one go**~~ (step 3 above) (5.4 ms a frame avg, p95 22; in the worst mid-match hitches
  `Worker.onmessage` (matchCode) is a long task of 55-91 ms, net 81-118 ms of a 120-154 ms frame). Expected payoff:
  most of those spikes and 2-3 ms a frame. Shape: when several state messages queue between frames, apply only the
  newest state and keep every event (hits, deaths, sounds) from the rest; and move what a message starts (a death's
  body, an effect) onto the frame's own budgets (the start slices, the governor) rather than inside the handler. First
  measure which part of onMessage the long ones are (a sampling profile of a recorded fight's worst seconds).
- ~~**B. The start of a match: 200-360 ms hitches at 16-19 s, all in one place**~~ (step 3 above; the garbage collection at 19 s left) (net 100-118, effects 21-38 and 220-315 ms
  of long tasks outside the frame: 40 characters coming into view at once round the first fight). Expected payoff: the
  worst three hitches of the recording down to the ordinary 50-100 ms. Shape: the first sight of many characters and
  effects at once spread over frames (bodies' first builds and first effect starts in the load order's slices; the
  shaders were all warm: 0 built in play), and A's coalescing for the first fight's burst of messages.

1. ~~**Splats' triangle gathering**~~ (step 2 above; what remains of it there) (31 ms/s in the Small fight, 25 ms/s self in Stress, more on a denser map): keep each
   surface mesh's positions as floats once (today every splat converts the quantized buffer again) and find the
   triangles near the hit through a coarse grid per mesh. Expected: a splat 3-5x cheaper on any map, and its cost no
   longer growing with the map's density.
2. ~~**Effects' particles without garbage**~~ (step 4 above), ~~**and far ones at a lower rate**~~ (step 5 above) (`Emitter.update`: new vectors and matrices per
   particle per frame, the list filtered into a new array each frame; 11.8 ms/s for 42 effects): in place, then far
   effects stepped every second frame while the governor cuts. Expected: a third or more of the effects' update.
3. ~~**The materials' dirty walk through the material's own mesh list**~~ (step 3 above) (`scene.useMaterialMeshMap`): a new effect's
   material walks only its meshes, not the map's thousands (9 ms/s; each effect start on a big map). Needs care with
   multi-materials and per-pass materials: the e2e pictures decide.
4. **Fewer live meshes in a fight**: a smoke grenade's cloud is a dozen meshes (198 on St. Jasper's), glass shards one
   each (141): thin instances would take them out of the active-mesh walk (mesh evaluation, 10 ms here).
5. ~~Debris and its physics~~: lane B's cap (`wip/perf-budget-flake`) first; then the debris could join the governor (step 5 above: far blasts' chunks).
6. Pictures of one frozen moment at both levels (one page, the simulation paused, `__governor.held` switched, the
   animation bands and shadow choice run again): the exact before/after the two-match pictures above can't give.

## CI (check/perf-battles)

Run 47887082635 on a33d3bfeb: every job green but **perf (budget) "starting explosion"** on pantry_raid fixtures,
over its 40 ms on both attempts (attempt 1: Medium 40.5, Low 26; attempt 2: Medium 37.8, Low 40.4). The same probe on
today's other check runs: 11-28 ms. It is the GC-in-a-start flake class of docs/FLAKES.md ("starting explosion" over
40 ms), but this branch sits at its top twice running, so it is not called a flake yet. In the probe the governor is
held at 0 (a driven page), and on that path the code it adds to an explosion is one comparison (`governor.level > 0`
in GodotVfx.play); nothing new allocates per frame. Local runs of perf96 on origin/main 7168fc97 and on this branch
(4 each) gave 12.8-16.8 and 10.9-23.8 ms: no difference measured. Run 47906253045 on 7a41bb8ba: over again, Medium 41.6 (Low 37). On pantry_raid the explosion start is not the
~1 ms-plus-GC of frost_basin: other branches' runs today read a steady 11.3-23.4 ms there (medium and low, first
starts 41-71), this branch 26-41.6 on all three runs (first starts 66-85). So it is a real cost on this branch, CI
only, and still unexplained: a driven page holds the governor at 0 (checked in the built page: `navigator.webdriver`
true, `held` 0, level 0, no steps), and at 0 every knob returns its input. Next: run the probe on CI with a CPU
profile of the explosion starts on this branch and on origin/main (a diagnostic check branch, as fix batch
`ci-recurring-1128` did), and bisect by turning the knobs' call sites off one at a time (`?perfoff=govern` keeps the
calls, so a build without the godotVfx and impactVisuals hooks is the first split).

**Resolved (run 47922013105 on ec26ac5d5, origin/main acc4ba4b merged):** green, the explosion start 11.7 ms Medium,
16.8 Low on pantry_raid. Main had gained lane B's `wip/perf-budget-flake` (the perf checks wait for the warm-up to end
before the probes; debris instanced and capped at 160), most likely what fixed it: this branch's probes probably landed in the warm-up's tail (not proven).
Nothing on this branch changed for it.
