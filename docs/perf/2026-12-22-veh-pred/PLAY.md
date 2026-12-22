# VEH-PRED, second part: do players meet it? (2026-12-22, the weapons session; measurement only, all software rendering)

Main 20dff45d2. Probes and data: `proto/veh-pred` cc4a4ed0d, `docs/perf/2026-12-22-veh-pred-play/`. No game code or limit changed.
- **Harness:** the real Match, VehiclePrediction and LocalPlayer on a virtual clock, with MatchHost's wake loop at a set cost per tick. 20 s a row.
- **Browser:** Canyon with 9 bots, the match in its default worker, reached through the test hook. "60 fps" rows have drawing switched off so the page sends a full 60 inputs a second.
- Buggy flat out (65 km/h) on the straight and round bends; on foot sprinting in the harness, walking in the browser.

## Short answer

**Not in a normal match with a smooth picture.** There are two causes, not one:

| | Cause | Starts at | Who feels it |
|---|---|---|---|
| **A** | The match falls behind, its queue (32) overflows and inputs are dropped | a match under **30 ticks a second**, or one stall over **about 0.53 s** (32 inputs) | everyone in it, driving and on foot |
| **B** (new) | The driver's inputs pause; after 0.2 s (`DRIVE_WAIT_MAX`, 12 ticks) the match drives the buggy on with the last controls, and the page never drove those ticks | **a hitch over 0.2 s on the driver's own page**, or their link | the driver only, on a host in perfect health |

**B is how a host that keeps up passes 1.5 m.** Nothing is dropped in it.

## 1. A normal match (browser, solo, default worker)

| | Frames/s | Ticks/s | A tick costs | Inputs | Dropped | Longest queue | Largest correction |
|---|---|---|---|---|---|---|---|
| Driving, 45 s | 7.5 | 60 | 1.5 ms (worst 6) | 2,722 | 0 | 15 | 0.23 m |
| On foot, 45 s | 6.3 | 60 | 1.3 ms (worst 10) | 2,725 | 0 | 15 | 0.37 m |
| Driving, 14 s, 60 fps | 60 | 60 | | | 0 | | 0 |
| On foot, 14 s, 60 fps | 60 | 60 | | | 0 | | 0 |

A tick has 16.7 ms, so this match has about ten times the room it needs on this machine. Bigger matches and phones weren't measured.

## 2. A host that can't keep up (cause A)

Harness, 60 fps page. Host's own player and a guest (60 ms round trip) are within 0.2 m of each other in the typical size (the host's shown), so one column serves both.

| Match ticks/s | Inputs dropped | Input waits (mean) | Driving: typical / largest | On foot: typical / largest |
|---|---|---|---|---|
| 60 | 0 | 17 ms | 0 / 0 | 0 / 0 |
| 40 | 0 | 50 ms | 0 / 0 | 0 / 0 |
| 30 | 0 | 90 ms | 0 / 0 | 0 / 0 |
| **28** | 5% | **420 ms** | 0.3 / 0.3 m | 0.1 / 0.3 m |
| 25 | 15% | 450 ms | 0.5 / 0.9 | 0.2 / 0.4 |
| 20 | 31% | 470 ms | 1.1 / 1.5 | 0.5 / 0.8 |
| 15 | 47% | 470 ms | **2.2 / 2.6** | 1.0 / 1.2 |
| 10 | 63% | 470 ms | 4.4 / 5.1 | 2.1 / 2.3 |
| 6 | 75% | 470 ms | 9.0 / 9.7 | 4.1 / 4.3 |

Browser, hosted with one guest, the worker slowed after each tick:

| Ticks/s | Dropped | Driving, largest: host / guest | On foot, largest: host / guest |
|---|---|---|---|
| 60 | 0 | 0.05 / 0 m | 0.04 / 0.06 m |
| 30 | 0 | 0 / 0 | 0 / 0.36 |
| 27-28 | 6-8% | 0.34 / 0.01 | 0.17 / 0.60 |
| 21 | 30-32% | 1.20 / 1.19 | 0.92 / 0.79 |
| 14 | 54-55% | **3.00 / 3.90** | 2.13 / 1.08 |

One stall of the match on an otherwise healthy host: 0.4 s gives nothing (browser and harness). 0.6 s gives 1.2 m driving and 0.5 on foot, 0.8 s 4.7 and 1.9, 1.2 s 12 and 5.2 (harness); 0.7 s gave 3.0 and 0.9 in the browser.

**The page's frame rate moves the line.** Under 4 fps a page sends fewer than 60 inputs a second (at most 15 a frame), so a match at 21-29 ticks dropped nothing at 2.6 fps.

## 3. The driver's own hitch (cause B)

| Hitch on the page, every 3-4 s | Harness, driving | Browser, driving | On foot (both) |
|---|---|---|---|
| 0.15-0.2 s | 0 | 0 | 0 |
| 0.3 s | 1.3 m | **1.5 m** | 0 |
| 0.4 s | 2.9 m | **3.3 m** | 0 |
| 0.5-0.6 s | 4.6 m (0.5 s) | 6.9 m (0.6 s) | 0 |
| 1.0 s | 13.4 m | not run | 0 |

- A guest's link stalling: from 0.25 s the buggy is shoved up to 0.6 m a frame while it lasts. From 0.7 s cause A joins in (up to 3 m; 8 m at 1 s).
- Steady low frame rates: nothing down to 4 fps, 0.3 m at 3, 1.2 m at 2.5, 3 m at 2 (harness). Drawn in the browser at 1-3 fps: up to 4.0 m alone on the road, and 12.9 m once, in a run whose worst frame took 3.2 s.
- Two buggies meeting head-on at 60 fps: 0.98 m at most in three crashes.

## What a player would see

- **Match at 30-60 ticks:** no jumps. The world runs slow while you move at full speed.
- **Just under 30:** controls suddenly answer nearly half a second late, and you are tugged back a little several times a second. The delay is worse than the tugs.
- **At 15 and below:** you can't get anywhere: pulled back 1 m on foot and 2 m or more in a buggy, 3-4 times a second.
- **A hitch while driving:** the picture freezes for a moment and the buggy is somewhere else, by more than its own length from about 0.5 s.
  Under 6 m it slides there in a tenth of a second; over 6 m it jumps.

## 4. Options, none built

**For A (a slow match).** The cap on speed is `MAX_INPUTS_PER_TICK` (2 a tick); the queue's length only bounds the delay.

| Option | Helps | Cheating | Cost |
|---|---|---|---|
| An ack that says which inputs were dropped | **Doesn't remove the pull:** the page already replays from the right place, the steps are simply gone. Useful for logging | none | small |
| A longer queue (say 48) | stalls up to 0.8 s; not a slow match | none: still 2 a tick | the half-second delay on a slow host grows to three quarters |
| More than 2 inputs a tick while behind | stalls and slow matches | **safe only if the match grants it from the ticks it knows it lost itself,** never from how much a client sent | more work for a host that is already behind; firing and cooldowns need checking |
| The page slows its own prediction when the queue grows | slow matches: slow but steady, no pull, no delay | none | feels like slow motion; needs the queue's length in the snapshot |

**For B (the driver's hitch).**

| Option | Helps | Cheating | Cost |
|---|---|---|---|
| The page drives the ticks it missed, with its last controls, past the 0.2 s | most of the jump | none: the match still decides | an estimate, so a small correction is left |
| A longer wait than 0.2 s | hitches up to the new wait | a driver could hold a buggy still in the air or in fire a little longer | others see it freeze for longer |
| Draw the correction out over longer | looks softer, same distance | none | the buggy is drawn where it isn't, for longer |

**Recommendation: build nothing yet.** A normal match has plenty of room, and I have no measurement of how often players' pages hitch for 0.3 s while driving:
that number, from real hardware, decides whether B is worth it. If it is, the page driving its missed ticks is the one to try. For A, the page slowing itself is the best fit for a slow
host and touches no cap.

**The `vehicles` check** (1.5 m) fails for the test machine, not the game. Moving its match to the worker would cure A but not B at 3 fps.
It would have to count only corrections made with nothing dropped and no gap in the driver's inputs over 0.2 s; the bound can stay.

## Not measured

Real hardware; phones; matches with more bots; a host whose tab is hidden; more than one guest; other vehicles.
Set aside: the first hosted runs, whose driving rows had both buggies wedged against each other (`hosted-foot.json` keeps that run for its on-foot rows only).
