# A driven vehicle's body, and sounds' parts used again (12-29)

## 1. HULL-AWAY: built, `wip/hull-parked` 8cf280b37 (de24c6693 and one more test, on `wip/match-capsules` c6ad138448)

**What it cost.** A driven vehicle's hull is a physics body that was switched on for its own step and off after it. The next step of the world then costs as if every shape in it were new: 0.84 ms on St. Jasper's, against 0.01 ms when only the vehicle's box has moved.

**What changed.** The hull stays on and is moved 1,000 m under the level between its steps, standing still. Nothing meets it there and no query sees hulls. `physics.ts` only: `hullAway`, `hullReady`, one line in `commit`.

Tried and dropped: taking the hull out of its collision groups instead. That is dearer than today (1.09 against 0.69 ms a tick).

**The host** (St. Jasper's, 64 bots, 2,400 ticks a run, in turns; ms a tick, this machine). Measured with the trial, which parked the hull 300 m down:

| Seed | Physics updates + hull steps, before | after | Whole tick, before | after |
|---|---|---|---|---|
| 5 | 0.66, 0.65, 0.64 | 0.23, 0.22, 0.20 | 4.87, 4.00, 3.97 | 4.10, 3.90, 3.61 |
| 11 | 1.14 | 0.48 | 5.22 | 4.04 |

The first two columns are the saving to trust, 0.4 to 0.65 ms. The whole tick swings by more than that from run to run.

**The page of somebody driving online.** Each time the host answers, the page plays its unanswered steps again. Eight steps again, mean ms of 300 (two runs each way):

| Map | before | after |
|---|---|---|
| St. Jasper's | 13.7, 13.6 | 1.07, 1.05 |
| Canyon | 1.92, 1.05 | 1.14, 1.05 |

So it matters on big maps and does nothing on small ones. Measured on the prediction code in Node (a running page: below); eight steps is my choice (about 130 ms there and back).

**Does it drive the same?**
- Whole matches of 32 bots, 3,000 ticks, before and after: St. Jasper's (seeds 5, 11, 23), Canyon, Norman Shores, Frost Basin. Every vehicle's place and every bot's place and health are the same to the last bit.
- One thing differs. When one tick holds two steps and both touch something, the old way kept the first step's contacts, though its own comment says it doesn't: of 618 repeated steps 12 came out different (by up to 0.00007). Now all 620 are the same. On my test course that begins as 0.0008 mm on a ramp's edge and ends 1 m apart, because the buggy lands otherwise. Against the old way made to forget too, the whole course stays within 1 cm.
- The driver's page against the host, 0 to 150 ms: as close as before (worst without lost packets 3.6 mm both ways; on one course at 150 ms the worst went from 0.3 to 1.7 mm). With 2 % lost packets 0.20 m both ways.

**In a running page, online** (St. Jasper's with 40 bots, the real server, 65 ms each way; before and after in turns in one page load; `online.mjs.txt`, `zz-online.mts.txt`). The course stands on a deck I hung 60 m over the map: kerb, ramp's edge, barrel, a second buggy.

| Drive | catching up at each answer, ms | page's work a picture, ms | pictures a second | worst correction | host, ms a tick |
|---|---|---|---|---|---|
| Circles at 11 m/s | 7.47 → 0.57 | 10.0 → 4.2 | 49.8 → 59.3 | none, none | 7.5 → 5.5 |
| Kerb and ramp's edge, rolling over | 12.24 → 0.76 | 15.0 → 3.4 | 46.8 → 59.9 | 4 cm → 3 mm | 6.0 → 4.6 |
| Into the barrel, then the parked buggy | 13.65 → 0.81 | 18.8 → 3.8 | 39.5 → 59.8 | 0.76 → 0.42 m | – |

The page gains what Node said, so the changelog's line stands. Pictures were not drawn at full cost here (software drawing), so the pictures a second are this machine's, not a promise.

**Two that behave as before, and are not this change's:**
- Pushing the parked buggy along, the page is corrected about 26 times a second, before and after.
- **Ramming a parked vehicle sometimes does nothing** (RAM-IN-BUNCHES). **Corrected 12-29:** I first wrote here that inputs arriving by 2, 4 or 6 at a time never push it (0 of 41). That was one and the same run-up repeated 41 times, not 41 rams. Over 24 different run-ups: one input at a time 0 lost, by 2, 3, 4, 6 and 9 at a time 2, 1, 2, 3 and 2 lost, about one ram in twelve. **Cause, proven:** a crash was looked for once a tick, only if the hull ended within 0.3 m of the other vehicle; two steps in a tick at 16 m/s go 0.53 m, from half a metre off to stopped dead against it. **Mended** on `wip/ram-bunches` 91ae4f067 (`match.ts` `driveRigid`: looked for after every input's step; no message change): 0 lost of 100 run-ups at top speed by 1, 2 and 3 at a time, and 0 of 100 at a shorter run-up. `ramBunches.test.ts`, 11 tests, 7 fail without it; four whole 32-bot matches bit for bit the same; 301 neighbouring tests, types clean. No check, no prepush.

**Two hulls side by side**: two buggies wall to wall, one blown up and set up again: no step of the world of its own, nothing pushed.

**Tests.** `packages/shared/test/hullAway.test.ts`, 4; two fail without the change. 377 neighbouring tests passed before the fourth was added, types clean. Browser flows on a page of 8cf280b37, all pass: `vehicles`, `vehiclekinds`, `passengers`, `traffic`, `splitdrive`, `splitscreen6`, `splitscreen7`, `spliteyes`. No check, no prepush.

## 2. SOUND-REUSE: tried in the game and stopped

`wip/sound-reuse` 84d0f138f holds the trial. Not to land.

40 stretches in turns on St. Jasper's in the page, ms a picture:

| | made new | used again |
|---|---|---|
| Starting sounds | 0.58 | 0.37 |
| One sound | 0.247 | 0.166 |

That is 0.21 ms a picture here, about 0.1 for the owner by the halving used so far: under the 0.2 set as the limit. At the 3.6 to 4.4 sounds a picture of the earlier measurement it would be about 0.3 to 0.35 here, still under.

Why less than the bench said (0.26 to 0.06–0.11 a sound): a reused panner glides from its last place for 53 ms and is plainly wrong, however long it rested. It is right to the sample only if its model is switched away and back, which costs 0.05 ms of the saving. Volume, filter and echo share are right to the sample as they are. The rest of the proof (stolen voices, loud left then quiet right) was not done, since it stops here.

Scripts beside this page.
