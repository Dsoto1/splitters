# What is still open in core feel (22 Dec 2026, lane B core-feel; read only, nothing built)

Asked by lane B's lead, 19:36 UTC 12-22, after the owner put core gameplay first. Read for it: docs/GUNPLAY_DIRECTION.md, the
core-feel pass in QUEUE (3b), the review of 11 December and its 12 decisions, everything landed since, and the code of main
f2d779bb1. Each line says what a player notices, the evidence (or "not measured yet") and the size. **Order: what a player notices
most, first.** A line without evidence is a question, not a proposal.

## The short answer

Most of the review is in the game: of its 25 findings about guns, movement and bots, 20 are done, one is half done (M4: the camera on
stairs, not the speed) and four are open (M3, M9, B5, and what is left of B8). What is left is small, except for the bodies' missing
motions. **Suggested first piece: number 2 below, bodies that punch, throw and fire without moving,** because
every fight shows it, the evidence is complete and it changes no rule, no aim and no damage. Number 1 is already built and only waits
for its turn.

## In order

| | What a player notices | Heading | Evidence | Size | State |
|---|---|---|---|---|---|
| 1 | **You stop dead on open floor** with two keys held, mostly right after a spawn | movement | 19 of 2,468 spawn points on 14 maps; on the line itself 540 of 24,208 runs (docs/map-briefs/st_johns/patches/DEAD_STOPS.md on `claude/cool-allen-ckicpb`) | S | built, `wip/fix-diagonal-stop`: 0 of 24,207; its turn is after the mines |
| 2 | **Bodies that don't move when they act.** Player 1's punch, kick, throw and shield plant play nothing on their body on that screen; 26 hand weapons that fire projectiles show no firing motion on anyone | hit feedback, gunplay | 40 recordings, each action alone; code read (2026-12-22-cq01-projectile.md) | S + S | two scopes wait for approval |
| 3 | **A controller's slide starts late, and a sprint can't go into a roll.** B crouches when let go, not when pressed; Dodge needs the aim, which ends the sprint | movement | main's `game/input.ts` still does so; 100-150 ms in the review | S | lane A's controller pass; the button is the owner's choice |
| 4 | **Going up stairs costs 15-20 % of your speed.** The camera is smooth since December, the speed isn't | movement | measured 11 Dec, the step code hasn't changed since; to be measured again before any build | M | not claimed. Every body shares the step, so the same care as number 1 |
| 5 | **Bots halt behind each other** at doors and bridges instead of slowing down | bots | **Measured 22 Dec, smaller than it was.** St. Jasper's, 32 bots, seeds 7-10: 8.6 stops a bot-minute (11.3 on 11 Dec), 2.6 of them in single file (30 %; 44 % then). Each is a hitch of roughly a third of a second (single file is 0.8 to 2.6 % of a bot's time). On Atomic Court (8 bots, seeds 4-8) 10.0 stops (12.7 then), none worth listing in single file; corners and cover lead there. The code still stops a follower dead (`brain.ts`, `singleFile`) | S | small: slow the follower down instead; no hurry |
| 6 | **Bots draw a rocket or special gun and put it away before it is up** | bots | 269 of 911 chosen draws (30 %), but 0.7 % of a bot's time (2026-12-22-bot-short-holds.md) | S | measured, not claimed |
| 7 | **Bots walk or are blown off Sky Islands** | bots | 278 falls in eight 8-minute matches, 121 of them from firm floor (QUEUE) | S | a set of fixes is parked |
| 8 | **Mounted guns that should overheat never do** | gunplay | Mounted MG 0.022 of 1 (2026-12-22-heat-never.md) | S | the owner decides the feel |
| 9 | **The recoil kick shows on the wrong gun** when someone swaps one frame after a shot | hit feedback | seen on a second seat's body; online by the code only | XS | not claimed; goes with number 2 |
| 10 | **Small hitches on flat floor:** about 1 tick in 30 gives 78 % of its step, about 1 % of the distance | movement | measured today on one bare floor, 60,000 ticks. By arithmetic, not looked at: one tick falls 1.8 cm short, so a wall 3 m to the side moves about 5 pixels less that frame on a 1280-wide screen (of about 23) at 60 frames a second; at 30 it is half as sharp. A number until someone looks | M | look before building |
| 11 | **Sprinting looks no faster than running, and a landing has no weight:** the view has no cue for either | movement | not in the code. How much it is missed: not measured, a judgement of the review | S | the camera is "held" by the owner's word: only if they ask |
| 12 | **Bots start a reload in the open** | bots | a third of reloads in CTF on 11 Dec; bots reload when empty wherever they stand (`brain.ts`). Not measured since | S | measure first |
| 13 | **Bots only punch or kick when the gun is empty** | bots | code (`brain.ts`): dry gun and under 2 m. Knives and swords do get kills: 205 of 15,915 in the Standard set | S | a wish, no complaint behind it |

## By heading

- **Movement:** 1, 3, 4, 10, 11. Done since the review: slide and slide-jump speed, hold to crouch, ladders, jump buffer and ledge
  grace, 8 s of sprint, the roll, the camera on stairs.
- **Gunplay:** 8. Done: no lost clicks (a click shorter than a frame too: `input.ts` `fireTap`; GUNPLAY_SPEC section 36 still calls it
  open, that line is out of date), spread recovery, the crosshair that shows spread, the tuning, the third-person recoil.
- **Hit feedback:** 2, 9. Done: the armour break, the kill pulse, damage numbers, the near-miss sound, the kill camera, the death recap.
- **Bots:** 5, 6, 7, 12, 13. Done: sprinting between fights, holding a target, long shots, pickup claims, reading the fight, snipers
  that stay where it pays, Easy bots for a new player. All 20 limits of the scorecard hold on main 4032b904c.

## Not on this list, with another owner

- Hits judged where the picture didn't show the target (LAGCOMP-ROUND): the split-screen session; the owner approved one private evening.
- Bots and mines (BOT-MINE-NAV, BOT-MINE-LAY): the weapons session, own check. Doors bots can't plan for (GR-B2-DOORS): counted.
- St. Jasper's frame rate: the perf session.
- Ground vehicles on the same corner-to-corner line dip into the floor and seldom stop: VEHICLE-DIP in QUEUE's Bugs, measured today.

**How row 5 was measured (23:45 UTC 12-22):** `tools/bots/feel.ts`, Team Deathmatch, 150 s a match, the same maps, bot counts and seeds as
December's table (docs/BOTS.md), on `wip/fix-diagonal-stop` def7bb005. December's figures are that table's, not run again; the bots and
movement have changed in many places since, so no single change gets the credit.
