# SP01: a local player in third person is drawn ahead of where the other seat's rounds are judged (2026-12-20)

Measurement only; no code changed. The lead's go 13:15 UTC. Main 0336accaa.

## The question

docs/SPLIT_SCREEN.md (section 2, the second player's third person) records a known limit: in split screen, a local
player in third person is drawn where their own prediction has them, in every view. The screen's other players' rounds
are judged against the match's delayed copy (lag compensation at the view tick, `Match.targetsFor`). So while that
player runs, the others see them a step ahead of where they can be hit. In first person the body is drawn as the
delayed copy in the other views (since `wip/split-screen-2q`), so it is hit where it is drawn.

Asked: how far ahead (metres and ms, at 60 Hz and at split-screen frame times); whether a shot that visibly hits the
drawn body can miss; and what a fix would touch.

## How it was measured

`probe2.mjs` (in the folder beside this note): Iron Compound, deathmatch, two seats, at 480×270.
- The match runs on the page (`tiletrigger.sim` = main), and the page's time is stepped one frame at a time by the
  e2e frame clock (`e2e/frameClock.mjs`). Every frame is then exactly 16.7, 33.3 or 50 ms however slowly this machine
  draws; live, it drew about 2 frames a second, too slow to mean anything.
- Player 1 runs along +x at running pace (5.22 m/s, no sprint) across Player 2's view, 9–14 m away, in third person
  (`tp`) or first person (`fp`, the control).
- After each frame, Player 2's aim is put on Player 1's character **as drawn** (its root plus 1.15 m, the chest;
  or 1.65 m, the head; optionally 0.25 m ahead of or behind it along the run), as a player aims at what they see.
  Single pistol rounds at 0.9, 1.3, 1.7 and 2.1 s into each run, two runs: 8 rounds a case.
- Recorded: every frame's drawn position and view tick, and the match's history (the body the round is judged
  against). The match's verdict for every round comes from its own trace (`bulletSegment`/`flyTick`: the victim and
  the zone: 0 torso, 1 head, 2 legs, 3 arms). Raw summary: `summary.txt`.

## Results

**How far ahead.** Drawn body against the judged body at the shot's view tick, running pace:

| frame time | third person: drawn ahead of judged | first person (control) |
|---|---|---|
| 16.7 ms (60 Hz) | 0.49–0.57 m (93–112 ms) | 0.00–0.04 m |
| 33.3 ms (30 Hz) | 0.48–0.66 m (92–130 ms) | 0.00 m |
| 50 ms (20 Hz) | 0.55–0.78 m (105–153 ms) | 0.03 m |

About the interpolation delay (6 ticks, 100 ms) at 60 Hz, growing with the frame time. At a sprint (×1.5 speed) it would
be about 0.75–0.85 m at 60 Hz (scaled, not measured). Standing still: none.

**Can a shot that visibly hits the drawn body miss? Yes, and on the body it changes what is hit.**

| aim on the drawn body (60 Hz unless said) | first person (drawn = judged) | third person |
|---|---|---|
| chest | 8/8 torso | 8/8 **arms** (20 Hz: 8/8 arms; 30 Hz: 2 torso, 6 arms) |
| head | 8/8 **head** (×2 damage) | 8/8 **arms** (×0.9) |
| 0.25 m ahead of the chest, along the run | 8/8 torso | **4/8 miss**, 4/8 arms |
| 0.25 m behind the chest | 4/8 torso, 4/8 miss | 8/8 torso |

- In first person every centre shot hits what was aimed at. The trailing-edge misses there are the round leaving a
  frame after the aim (the body moved 0.09 m meanwhile); the same would happen to any target.
- In third person the drawn torso and head are over the judged body's arms (which reach forward as they run); the
  drawn leading side is over nothing. A clean headshot on a running third-person player, as drawn, does 0.9× instead
  of 2×; a shot on their front edge misses.
- Who it affects: only local players watching another local player who is in third person and moving across their
  view. One view: nothing (no other local view). Online players: unaffected (they are drawn as everyone is, from
  snapshots). Bots: unaffected.

## What a fix would touch

The cure the doc names: **pose a local player once per view**: in their own view at their prediction (their camera
follows it), in the screen's other views at the delayed copy, as in first person.

- **Drawing only.** `game/view.ts`: the per-camera hook that already places each view's own turret
  (`beforeSeatDrawn`/`afterSeatDrawn`) would move that seat's character root to the prediction for its own camera and
  back after. `game/session.ts` and `game/seatPlayer.ts` (`poseBody`, `ownPose`): leave the frame's pose at the delayed
  copy and hand the view the prediction offset (with the turn onto the crosshair point) instead of overwriting it.
- **Not touched:** hit judgement and lag compensation (`Match.targetsFor`, history, `viewTick`), the input pairing by
  tick, the snapshot coalescer and reconcile paths (N01/N02's preserved behaviours), the protocol. The judged body
  stays where it is; only where the character is drawn in the other views moves back onto it.
- **Side effects to handle:** the shadow map is drawn once a frame, so the shadow would come from one of the two
  places (the delayed copy is the honest choice for the other views); the player's own rounds already leave the gun
  as drawn in their own view (`ownShot.ts`), and in the other views would start 0.5 m ahead of the body there, as a
  first-person player's do today; anything else that reads the frame's pose (not checked: name tags, the map) would
  stay with the delayed copy, which is what the other views should show.
- **Size:** small (one hook and the pose split), checked by an e2e step in `splitscreen9`, which already puts each
  player in third person on Iron Compound: Player 2's view must draw Player 1 at the delayed copy, Player 1's at
  the prediction.

## Recommendation

A real bug, small and local: in third person, the other local players' clean hits become arm hits or misses at
running pace. Worth fixing with the per-view pose; it stays in drawing code, so no GPT write-up is needed under N01/N02.
Not urgent (third person in split screen, moving targets only).
