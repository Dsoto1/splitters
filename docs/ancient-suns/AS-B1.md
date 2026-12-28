# AS-B1 · passages and traversal: first result (barricades)

Lane B, the core-feel session, 2026-12-20 (the lead's order 21:38 UTC; GPT ANCIENT-SUNS.md "Lane B" and "Next work" 3).
Study only: no map edited, no map format number, no game code changed.

## Revision and setup

- **Revision:** main 9b987c761. Headless sim (Match, physics, navmesh and bots as in play), no browser.
- **Fixture:** a unit fixture, not a map file: two `core.room` tiles side by side (8 m rooms, x -4..4 and 4..12),
  joined by the room's own doorway in the shared wall (x 4, z -1.25..1.25: 2.5 m wide). Spawns at (-2, 0, 0) in
  room A and (10, 0, 0) in room B. Team Deathmatch, one bot (Normal, a core profile at accuracy 70) against one held,
  never-hurt human. Four variants:
  - **open:** the doorway as it is (control);
  - **boards:** a **Board barricade** (destructible `boards`, 3 x 3 m, 70 health) in the doorway;
  - **planks:** **Breakable Planks**, a block with behaviour `breakable` (0.3 x 3 x 3 m, 120 health, back after 8 s),
    in the doorway;
  - **tile wall (negative control):** no doorway (the shared wall set to Solid wall on both sides) and that wall
    breakable (tile `breakWalls`, 200 health, shots too).
- **Measured in each state (present, broken, back):** a ray from room A to room B through the passage at eye height
  (1.6 m), a crouched eye (1.0 m) and the legs (0.4 m), and what stops it; the bot's navmesh route from spawn to
  spawn with the doors and openings shut for its team; whether each room counts as inside the play area
  (`NavWorld.stranded`, what the out-of-play return uses). Then a bot walking from room A to its enemy in room B (out
  of sight beside the wall at (5, 3.4)), 3 seeds, 20 s each, and a player standing in the doorway when the barricade
  comes back.
- **Script and raw rows:** `as-b1-study.test.ts` (copy it into packages/shared/test/ and run it with vitest; it writes
  to `ASB1_OUT`) and `as-b1-rows.md`.

## Expected

A barricade blocks sight, shots and movement while it stands; once broken, the passage is like the open doorway for
sight, shots and bots; it comes back as the piece says, never inside a body; a broken tile wall lets sight and shots
through and (BUILDING_KIT.md, "Breakable walls") bots still treat it as a wall.

## Observed

| | Sight and shots | Bot route A→B | Play area | Bot walk (3 seeds) | Back |
|---|---|---|---|---|---|
| **open** | clear at every height | 12 m | both rooms in | through at 3.2 s, or after a fight through the doorway at 14.2 and 14.9 s | — |
| **boards, standing** | stopped by the barricade at every height | **none** | both in | **never through: waits at x 2.3, 1.7 m short; 0 damage to the barricade in 20 s** | — |
| **boards, broken** | clear | 12 m | both in | 1.8 s, 15.0 s, or fighting at the doorway (x 4.6) for 20 s | **only next round**: no logic action rebuilds it |
| **planks, standing** | stopped by the planks | **none** | **room A counts as outside** | **moved to room B through the standing planks by the out-of-play return at 5.97 s** (all 3 seeds); 0 damage to the planks | — |
| **planks, broken** | clear | **still none** | **room A still outside** | through at 1.0–1.2 s | after 8 s (its own time); also at a new round |
| **tile wall, standing** | stopped by the wall section | none | both in | never through (x 2.2–2.3); 0 damage to the wall | — |
| **tile wall, broken** | clear (the hole) | **still none** | both in | **never through in 20 s**: it sees and fights through the hole (a target on ~1170 of 1200 ticks, 18–25 hits) from x 2.4–2.5 | next round |

**A body in the doorway when it comes back** (one player, no bot):
- **Planks:** it waits. With the player overlapping the planks (x 4.0, 4.3, 4.5: overlaps of 0.55, 0.25 and 0.05 m)
  or just clear of them (x 4.6), it stayed down for all 12 s they stood there. It came back on the first tick after
  they stepped away. At x 4.8 it came back on time (7.97 s) beside them. Nobody was caught inside it.
- **Board barricade:** it only comes back at the round reset, and the round then puts everyone at their spawns
  (`Match.startRound`: `scenario.reset()`, then each player's spawn). With only the scenario reset and the player
  left standing in it (x 4.0): the barricade stands around them. They can walk out towards room B (9.2 m in 1 s) but
  not towards room A. At x 4.3 and 4.6 they stand beside it, free.

## What it means for a mandatory passage

1. **A barricade in the only way through is a dead end for bots.** No bot shot a board barricade, planks or a
   breakable wall to open its way (0 damage in 20 s, 3 seeds each). It walks up to where its route stops and waits
   there. A player has to open it for them.
2. **Board barricade (a destructible `boards`) is the only barricade the navmesh reopens.** It is an opening
   (`Scenario.openings`, a navmesh flag): broken, the route is the open doorway's (12 m), and both sides stay in the play
   area while it stands. It returns only at the next round: no rule can rebuild it mid-round (logic offers "Destroy
   object" for destructibles; "Rebuild block" is for blocks only).
3. **Breakable Planks (a breakable block) never reopens the route, and it splits the play area.** The block is part of
   the navmesh's level, so the route stays shut when it is broken. While the planks close the only way, the smaller
   side (room A here) counts as outside the play area. **After 6 s anyone standing there, bot or player, is moved to the
   other side, through the standing planks** (Match.stepOutOfBounds, OUT_OF_BOUNDS.back 6 s). In this fixture that
   is room A's spawn. In a map with another way round, nothing is cut off and this does not happen.
4. **A broken tile wall stays a wall for walking.** Sight and shots pass the hole, and bots use it to fight, but they
   don't walk through it. This is as documented: routes through holes wait for the tiled navmesh (BOTS.md).
5. **Comebacks are body-safe.** The planks' timed return waits for a clear doorway. The board barricade's only return
   is the round reset, which respawns everyone.

## Not tested yet

- Explosives-only barricades and walls against a bot with grenades or rockets: would a bot ever throw at one?
- A barricade on one of two routes: the route choice, and how long until bots use a reopened way (the navmesh flag
  flips at once, but routes already planned are not re-asked until the bot replans).
- Doors and gates: done in part 2 below (closing on a body). Locked and team-only doors' routes, ladders, ziplines
  against moving blockers and alternate routes are still open (part 2's own list).
- The planks' out-of-play move on a real map (the official maps are not read here), and with more than one player in
  the cut-off room.
- Anything drawn: the debris, the remains, Reduce flashing. Those are visual checks; nothing in this study draws.

## The smallest changes that would help (proposals, not made)

- **(Bug candidate, for the lead: claim, failing test, proposal.)** The out-of-play return should not move a body
  through a standing barricade out of a room cut off only by it. Two possible smallest fixes:
  - (a) `Scenario.openings` lists breakable blocks as well, as it does Board barricades. The navmesh flags them,
    routes reopen once they break, and the far side is connected while they stand.
  - (b) `NavWorld.stranded` counts a component reached through a shut opening as in play.

  (a) also fixes point 3 for bots. Its cost: openings are capped at OPENING_BITS, shared with doors.
- **Bots opening their way:** when a bot's route is shut only by a breakable opening, it shoots or blasts it (a "breach"
  goal, like pressing a door's button). This is a design trade-off (bots breaking a defender's barricade), so it goes
  to GPT review before any code.
- **For map makers now (no code):** a passage everyone must use should be a door or a Board barricade, never Breakable
  Planks or a breakable tile wall. A breakable wall makes a firing hole, not a route.
- **Point 3 is being fixed as NAV-PLANKS** (lead 21:45, fix (b): `wip/fix-nav-planks`; all 90 maps measured, only
  dustwater and test_coverage change; bot scorecard identical). (a) waits for GR-B2's opening bits (QUEUE, GPT review
  requests).

# AS-B1 part 2 · things closing on a body: doors and gates, movers, portals, pads

2026-12-20 ~22:40 UTC, same revision (main 9b987c761), same two-room fixture (kit20 `twoRooms`), headless sim, no
bots unless said. Study only. Files: `as-b1-doors.test.ts`, `as-b1-movers.test.ts`, `as-b1-portals.test.ts`,
`as-b1-pads.test.ts` (copy into packages/shared/test/, set `ASB1_OUT`); raw rows in `as-b1-rows2.md`. Each run takes
2–10 s.

## Setup

- **Doors:** a door in the doorway (x 4), styles sliding, portcullis, blast and oak, not auto, starting open; closed
  by logic (`door_close`, as a button or timer rule sends it). (1) A player standing still 0, 0.5, 0.9, 1.05 or
  1.3 m east of the door plane for 2 s, then walking away west. (2) A player running east from x -1, with the close
  sent when the runner is 0.6 to 4.5 m short of the plane, at z -1, 0 and 1 across the doorway. (3) A bot in the
  doorway.
- **Movers:** a lift slab (2.4 x 0.3 x 2.4 m) coming down from 2.6 m onto a standing player, at 1 and 3 m/s. A slab
  (0.5 x 2.5 x 3 m) driven at 1, 3 and 5 m/s to 0.35 m from the room wall, a player standing in the gap. Then the
  slab parked on the player, who walks out.
- **Portals:** a pair, room A (front +z) to room B (front -z). The exit spot is clear, or another player stands on it,
  or a 1 m crate or a 3 x 3 m wall stands on it.
- **Pads:** a pad straight up under a slab 3 m up; a pad pushing a body at the room wall, and at a 0.25 m block wall.

## Expected

Nothing that closes or moves should crush a player, shut them inside a solid, or move them through a wall. A fast
mover (a train) may run a player over: that is its design (MOVER_STRIKE_SPEED, 4 m/s). A lift never does, however fast.

## Observed

1. **Doors never close on a body.** A door holds wherever it is while a player or NPC (any team, bots included) is
   within 1.0 m of its plane: the doorway's box (0.6 m deep each side) plus the body's radius (0.4 m). At 1.05 m it
   closes. Same in all four styles. Once the body leaves, the door closes within 0.6 s.
2. **A runner gets through if the door is still 0.36 open or more when they reach it** (the close sent 3 m or less
   before the plane). Sent earlier, the door is 0.28 to 0.06 open on arrival. The runner is stopped by the leaf and
   **holds the door there for as long as they press on it** (a 0.84 m gap at 0.28, too narrow for a 0.8 m body, at
   every z). Backing off lets it close. Body-safe; the visible effect is a gate that stops part-shut while someone
   leans on it.
3. **Movers slower than 4 m/s pass through a body; they never push it.** The lift came down through a standing
   player at 1 and 3 m/s. At the bottom the player stood on top of the slab (feet 0.32 m), unhurt. The slab at 1
   and 3 m/s went into the player against the wall; the player did not move and was unhurt. **Parked on a body, the
   block lets them walk straight out** (5.2 m west through it in 1 s, or 3.6 m along the wall). At 5 m/s the slab
   killed the player (4.0 s; the train's run-over).
4. **Portals put you 0.7 m in front of the exit whatever stands there.** With another player on the exit spot, the
   two bodies overlap exactly. Players never block each other in the sim: walking straight at a standing player
   passes through them, closest 0.03 m. So this is no worse than anywhere else. A crate or a wall on the exit spot:
   you arrive inside it and walk out through it. Walking back re-enters the portal. Nobody is stuck. The validator
   checks pairs, distance and never-enabled portals, **not what stands at the exit**.
5. **Pads:** a body launched up stops under the slab (head at 2.95 m, slab at 3.0 m). Pushed at the room wall it
   stops against it (z 3.08). Pushed at a 0.25 m block wall it stops 0.43 m off its face. No tunnelling, no damage.
6. **Ziplines (read, not run):** a rider whose body meets something solid is knocked off where they are
   (`rideZipline`: `headroom`). The validator errors on a line with solid geometry along the cable or the hanging
   body (`zipline.blocked`). A door or mover block crossing a line in play is not covered by the validator, but the
   ride's own headroom check drops the rider; not run here.

## Timings

Door close 0.6 s (DOOR.travelSeconds); auto doors close 1.5 s after the last body leaves. Each study file runs in
under 10 s.

## Not tested yet

- Ladders: a ladder whose top is under a solid, or a door or mover across its top.
- Ziplines crossed by a door or a mover in play (point 6 is from the code).
- Locked and team-only doors as routes for bots (bots press buttons: botButtons.test), and auto doors under a crowd.
- Vehicles in a closing doorway (the guard counts players and NPCs; a parked car's body is not a player). Not run.
- A real map. Everything here is a fixture.

## The smallest changes that would help (proposals, not made)

- **Portal exits, a MapMaker warning (validator only):** warn when the spot 0.7 m in front of a portal (a body's
  height and radius) is inside a solid or has no ground under it. Small, no format number. For the lead and GPT
  review.
- **Doors held part-shut (design, GPT/owner):** a body leaning on a closing door holds it part-open indefinitely, so a
  player can keep a logic gate from closing by standing in it. That is the safe choice. Whether objectives that close
  a gate ("seal the gate") need a different rule (close anyway and push the body out to the near side) is a design
  question, not a bug.
- **Movers pass through bodies (design note):** a lift coming down through a player looks wrong but is safe. Pushing
  bodies would mean crush rules. Recommendation: keep it as is. Map makers: keep lifts' paths clear of standing spots,
  and make movers that cross a walkway fast (trains) or not at all.


# Part 3: ladders, ziplines crossed by a door or a mover, a vehicle in a closing doorway

Lane B, the core-feel session, 2026-12-21 ~01:00 UTC (lead's order: "Then the AS-B1 leftovers"). Study only: no map
edited, no format number, no game code changed.

## Revision and setup

- **Revision:** main 6a977924c. Headless sim, unit fixtures (`as-b1-leftovers.test.ts`), rows in `as-b1-rows3.md`.
- **Ladders:** a 4 m ladder up room A's north wall onto a deck; the climber holds forward from the foot. Against: a
  solid slab 0.4 m over the top; a mover slab sliding over the top as the climber arrives (1 and 3 m/s); a lift slab
  coming down over the upper rungs (1 m/s); a closed door standing across the exit at the top, and the same door
  opened after 4 s.
- **Ziplines:** zipline.test's towers (a 42 m line, feet about 3.7 m up mid-line). Across the line at x 0: a closed
  door, the same door open, the door closing as the rider nears; a mover wall sliding across at 1 and 4 m/s; a mover
  wall parked on the line.
- **Vehicles:** a door in the doorway between two rooms (3 m wide, 0.6 s travel). A hover bike and a troop buggy:
  parked empty across the doorway; with a driver in it; driven at full throttle from 6 m back as the door is told to
  close. After the empty cases the door is opened again and someone tries to drive the vehicle out (3 s reverse, 3 s
  forward).

## Observed

1. **Ladders are safe.** A solid over the top holds the climber on the rungs below it (feet 2.4–2.6 m), unhurt, for as
   long as they push; they can let go or climb down. A lift slab coming down over the rungs slows the climb (3.45 s on
   the rungs against 1.42) and does no harm. A closed door across the exit stops the climber standing on the wall top
   in front of it (unhurt); opened, they walk on. Nothing pushes a climber into a wall or kills them.
2. **Ziplines are safe.** Something solid across the line (a closed door, a mover wall moving or parked) knocks the
   rider off where they meet it (`rideZipline`'s headroom check, run here); they drop about 3.7 m to the ground,
   unhurt at that height. A door told to close as the rider arrives does not close on them: the hanging body is in the
   doorway box, so the door waits. A wall that misses the rider's moment changes nothing.
3. **A door closes on an empty vehicle and can strand it (a real fault).**
   - The door's guard (scenario.ts `stepDoors`: "never close on someone standing in the doorway") counts living
     actors only. An empty vehicle is not one, so the door closes through it.
   - **Troop buggy:** the closing door shoved it 3 m sideways and 1 m up, into the wall beside the doorway (ends at
     (3.92, 1.02, -2.96)). With the door opened again and someone in it, it moved 2.27 m in 3 s of reverse and ended
     perched 1.5 m up in the doorway; 3 s forward moved it 0.02 m. **Stuck for good.** No damage to it or anyone.
   - **Hover bike:** the door closed through it without moving it; reopened, it drives away freely.
   - **With a driver in it**, the door holds fully open (the driver is in the doorway box), as for a body.
   - **Driven at it as it closes** from 6 m back: the door shuts in 0.58 s, before either arrives; both stop against it.
4. Not a fault: a door held open by a vehicle with a driver is the same rule as for a body (AS-B1 part 2).

## Not tested yet

- A vehicle half through the doorway when the door is told to close (only centred and 6 m back here), tanks and other
  big hulls, sliding and blast doors (portcullis here), a mover block closing on a vehicle.
- Bots on a ladder under a solid (do they wait on the rungs?), a ladder on a real map.
- A zipline drop from higher than 3.7 m (fall damage applies as for any fall).
- A real map with a door wide enough for a vehicle.

## The smallest change that would help (proposal, not made)

- **VEHICLE-DOOR (bug candidate, for the lead: claim, failing test, proposal):** in `stepDoors`, a door also waits
  while a living vehicle's body overlaps the doorway box (the mounts' boxes are known to the sim), as it waits for a
  body. One condition; the failing test is this fixture's empty troop buggy (stuck after the shut). Trade-off: an empty
  vehicle parked in a doorway then holds the door open until someone moves it, which a team could use to jam a gate;
  that is the same as a player standing in it today, and the safe direction (nothing stranded).
