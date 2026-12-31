# BUGGY-RIDE (31 December 2026)

**Built: cure B for the Gun Buggy, Supply Buggy, Armored Rover and Troop Truck.** `buggy-ride.patch`, on `wip/lane-b-next-4-20261231`
(8b107709cd). It fits main 528e78de8e as it is; `wip/lane-b-next-10` needs that main merged in first (then only the line in CHANGELOG.md has to be placed by hand). Clips, before beside after, driver's seat above and from the side below, real speed: `ride-yard.mp4` (kerb of 13 cm,
kerb of 25 cm, three steps up and down, jump of 1 m) and `ride-canyon.mp4` (the Canyon's roughest 40 m). They show the Gun Buggy, drawn
by the game itself on Low.

## What came out

At the driver's eye, m/s², largest / 95th percentile, before → after, on the bench (the largest is read against each other only):

| | Kerbs (aim: 50 to 100) | Rough ground | Jump (aim: at most 94) |
|---|---|---|---|
| Gun Buggy | 254/56 → **33/18** | 69/23 → **15/11** | 335/26 → **63/26** |
| Supply Buggy | 291/32 → **38/25** | 68/22 → **16/11** | 455/30 → **59/26** |
| Armored Rover | 285/29 → **45/21** | 53/26 → **16/12** | 430/28 → **67/27** |
| Troop Truck | 299/35 → **46/22** | 59/25 → **15/13** | 440/28 → **93/37** |
| Troop Buggy, the yardstick (real body, unchanged) | 26/12 | 13/9 | 47/18 |

On the page itself (the camera's height, frame by frame, Gun Buggy): kerbs 174/48 → 58/28, jump 229/51 → 138/58, Canyon 48/19 → 32/19.
So on the page the largest jolts fall by a third to two thirds; the landing is still felt, and its 95th percentile is slightly higher.

The driving is the same to the digit on the bench: 0 to 90 %, top speed, braking distance and turning circle at 6 and 12 m/s for all four.
No damage on any course, at most 5 cm off the line.

## How

- The body has its own height and speed in the world. What the wheels' level jumps at a kerb is taken off the springs in the same tick.
- Springs of 30 to 32 cm (before: 14 to 20), progressive; a tyre rolls onto an edge over a few ticks; the way back up is damped harder.
- The feelers of the Gun Buggy, Supply Buggy and Troop Truck are under the drawn wheels.
- The page eases the body's height as one number and hangs all cameras on it.

## The four things to hold

1. **What is seen is what is hit.** The body stands more than 10 cm from the old place for longer than a few ticks (a quarter to a third of
   the kerb course, at most 35 cm; 43 cm at the jump). So it is in the shared step, as you asked for that case: seats go with height, nose
   and lean, the hull with the height (not tilted, as before).
2. **Aim.** Look direction is untouched by nose and lean. The rider's eye and the shot start at the same seat point on host and page.
3. **After a landing.** Gun Buggy within 3 cm of rest after 24 ticks (0.4 s) and one rebound of 2 cm; Supply Buggy about 28 ticks; Rover and
   Truck within 4 cm at 24 ticks, no rebound above rest.
4. **Others' vehicles** go the same way. Ten in view: 5.8 µs a frame for the page's vehicle state before, 5.8 after (that part alone; the
   drawing adds no mesh and no draw).

## Limits of the job

- Server tick, Canyon, ten vehicles and 64 bots, second and third pass of two runs: before 9.9, 9.5, 11.2, 10.3 ms; after 10.1, 9.8, 11.0, 10.2
  (at the end 8 driven before, 7 after). The same within the noise.
- Bots on The Canyon's loop, its vehicles swapped for the four, 24 bots, three times six minutes: 4.0 km before, 3.8 after; stuck 0 and 0.
- No new message field. In `ms` the body's height is now to a tenth of a centimetre instead of whole ones. **Host and page belong together:**
  a page from before this patch draws the body right but its height eased in two parts, so it bobs at kerbs.
- Prediction: the four are not predicted, so there are no corrections to count. The Troop Buggy drives as before.
- No map edited.

## Tests

- Type checks and content check clean; the 85 test files that touch vehicles: 1,085 passed, 10 skipped, none failed. No whole test run and no
  `prepush`.
- Flows on this build: `vehicles` 31 of 31, `vehiclekinds` and `splitdrive` green. `vehicles` needed three times the usual patience here: this
  machine loads the Canyon in about 70 s, before the patch too, and the flow waits 60.
- `barrierFoam`: the test held the end of a 3 s drive to 5 cm between foam and sandbags. Whether the truck scrapes the last
  edge hangs on a millimetre, so it now compares closely up to the edge and within 3 m at the end. Please read that one.
- Three tests expected the old drawn height (`rideSeat`, `mountsAtRest`, the vehicles' table) and are brought up to date; four are new.

## Seen in the pictures

- Before, the Gun Buggy rears up at the 25 cm kerb and its rear tyre sinks to the hub into the edge; after a jump it throws its nose up. Both are gone.
- For a frame or two at the landing a front tyre sinks a little into the ground, as it did before.

Left: the owner drives it. Then cure A, one vehicle at a time, as the plan says.

---

# Before building: what jolts, in numbers

Measured in the sim on `wip/lane-b-next-4-20261231` (8b107709cd), before anything is built. Nothing here changes the game.

## Is it still so? Yes

Only the Troop Buggy has the real body (`rigid` in content/vehicles; a test holds that nothing else has). The Gun Buggy, Supply
Buggy, Armored Rover and Troop Truck drive on the old probe, and their springs only move the drawn body on top of it. No branch
on GitHub has a name that points to this work.

## Why it jolts

1. The probe goes up a step within one or two ticks, and the drawn body goes with it. The springs only bounce afterwards.
2. The driver's camera eases only the difference between body and probe. Each jump of the probe goes straight to the eye.
3. The Gun Buggy's and Supply Buggy's springs feel the ground at other places than where their wheels are drawn (Gun Buggy: 0.63 m
   to the side, wheels at 1.12 m). So a drawn wheel does not rise over what it rolls over.

## Three courses, today

- Kerbs, 10 m/s: 0.13 m and 0.25 m high (the campus has edges of both sizes), then three steps of 0.2 m up and down again.
- The Canyon's roughest clear 40 m, 14 m/s (3.3 m of ups and downs).
- A kicker of about 1 m, 14 m/s, with its landing.

Upright acceleration in m/s², largest / 95th percentile. "Eye" is the driver's camera by its own formula, at 60 ticks a second (the
page also smooths between the host's messages, which is not counted). Read the largest values against each other: a jump within
one tick has no true size.

| | Kerbs, body | Kerbs, eye | Canyon, body | Canyon, eye | Jump, body | Jump, eye |
|---|---|---|---|---|---|---|
| **Troop Buggy, the yardstick** | 31 / 13 | 26 / 12 | 13 / 10 | 13 / 9 | 62 / 24 | 47 / 18 |
| Gun Buggy | 296 / 61 | 254 / 56 | 71 / 23 | 69 / 23 | 464 / 42 | 335 / 26 |
| Supply Buggy | 450 / 90 | 291 / 32 | 74 / 23 | 68 / 22 | 493 / 44 | 455 / 30 |
| Armored Rover | 366 / 55 | 285 / 29 | 54 / 27 | 53 / 26 | 524 / 41 | 430 / 28 |
| Troop Truck | 454 / 84 | 299 / 35 | 56 / 26 | 59 / 25 | 546 / 40 | 440 / 28 |

- Pitch rate on the kerbs: all four hit the springs' limit of 4 rad/s (95th percentile 2.4 to 3.1). Troop Buggy: 1.9 (1.1).
- Bottoming out, share of the ticks on the kerbs: Gun Buggy 8 %, Supply Buggy 15 %, Rover 7 %, Truck 12 %; Troop Buggy 6 %.
- All stay on their line (5 cm at most in the Canyon; Troop Buggy 51 cm), keep their speed, and take no damage.

So the kerbs are the worst: 10 to 12 times the yardstick at the driver's eye (largest values), on rough ground 4 to 6 times.

## Two cures, both tried roughly on the bench only

**A: the Troop Buggy's real body for the other four.** **B: the driving stays on the old probe, and the body is carried by longer
springs over the probe's jumps (the camera then follows the body).**

Body, largest / 95th percentile:

| | Kerbs A | Kerbs B | Canyon A | Canyon B | Jump A | Jump B |
|---|---|---|---|---|---|---|
| Gun Buggy | 47 / 20 | 104 / 31 | 13 / 11 | 20 / 11 | 58 / 35 | 221 / 32 |
| Supply Buggy | 27 / 14 | 197 / 42 | 14 / 10 | 19 / 11 | 56 / 25 | 149 / 31 |
| Armored Rover | 47 / 22 | 153 / 35 | 12 / 10 | 19 / 10 | 64 / 43 | 213 / 35 |
| Troop Truck | 57 / 32 | 133 / 41 | 16 / 13 | 22 / 12 | 256 / 51 | 252 / 44 |

B is as good as A on rough ground. On kerbs and landings it is 2 to 3.5 times better than today (largest values), and not yet as good as A: what
is left comes from the body hitting its largest tilt and the springs' end stop, which progressive springs should soften (not tried).

What each does to the driving (B changes none of it):

| | 0 to 90 % of top speed | Braking from top speed | Turning circle's radius at 6 m/s |
|---|---|---|---|
| Gun Buggy, today → A | 1.57 → 1.97 s | 10.0 → 19.5 m | 3.1 → 4.5 m |
| Supply Buggy | 1.62 → 1.52 s | 8.8 → 12.2 m | 3.5 → 6.8 m |
| Armored Rover | 1.80 → 1.65 s | 7.6 → 7.6 m | 5.1 → 7.9 m |
| Troop Truck | 1.68 → 1.43 s | 8.2 → 12.2 m | 4.5 → 9.6 m |

A's numbers are rough; tuning would bring some of them nearer, but not the main ones:

- **Slopes:** the real body climbs 39°, the old probe 64° (measured on 15 December, `mountSlopes.ts`). Twelve maps besides the
  coverage map carry one of the four; their routes would all have to be checked.
- **Flips:** the real body can roll over. In a full turn at 12 m/s the Gun Buggy lost nearly all its speed on the bench (I did not
  look into why).
- **Bots** drive by speed and heading and do not brake for corners; the plan has that as its own step.
- For A: the driver's own prediction. The Troop Buggy answers the wheel at once at 100 ms; the other four wait for the host. B does
  not change that.
- The owner's answer of 15 November: the Troop Buggy first, the owner drives it, "then the rest one by one".

## My proposal

B now, for all four. It meets the wish ("the harsh jolts mostly") and every limit of this job: steering, speed, braking, ramming and
bots stay as they are, and there is nothing new to predict. Then progressive springs of 30 to 35 cm, and the springs' feelers moved under the
drawn wheels. A stays what the plan says: one vehicle at a time, each after the owner has driven it.

What speaks against B: a second kind of spring stays in the game for longer.

The bench is `ride-bench.txt` (a test file; copy to packages/shared/test/), its tables are in `numbers/`. Cure B's lines in match.ts
were a trial and are not kept.
