# Bringing the physics world up to date: what it costs, and what could go

Core-feel, 2026-12-31. Measured only, nothing built. Code: lane A's `wip/fixes-20261226-campaign` (12e3a1f32e), which holds DOOR-TICKS.

**Closed by the lead, 31 Dec: left as it is.** What would reopen it: ticks with a driven Hauler showing up as hitches in a recording of the owner's.

**In short:** the updates that doors and vehicles ask for are needed, and joining them saves almost nothing. The engine already looks only at what moved. One thing is dear without need: a vehicle's probe (the capsule that feels the way for it) is switched off, and moving a switched-off shape costs 0.6 to 1.2 ms on St. Jasper's. Leaving it on saves that, but matches then don't stay the same move for move, so I did not build it.

## Who asks, and what it costs

One minute of one match each, ms spread over all ticks:

| who | St. Jasper's, 64 bots, team deathmatch | St. Jasper's, 24 bots, capture the flag |
| --- | --- | --- |
| after the vehicles have moved | 14.7 a second, 0.082 ms a tick | 53.7 a second, 0.072 ms a tick |
| a buggy's own step (its contacts) | 19.9 a second, 0.051 | 56.3 a second, 0.173 |
| doors | 3.4 a second, 0.013 | 1.8 a second, 0.003 |
| glass and other things breaking | 0.4 a second, 0.009 (1.2 ms each) | 0.3 a second, 0.005 (1.0 ms each) |

- **Is all of it needed?** Yes, but for 6 to 7 updates a minute, and a buggy's 88 to 177 small ones (0.001 to 0.002 ms a tick), that nothing reads before the next.
- **One update for doors and vehicles?** Doors' whole share is 0.013 ms a tick at most, and only part of it could be joined. Not worth it.
- **Only the moved parts?** The engine does that already: with nobody else in the world, one moved door on St. Jasper's (18,000 shapes) takes 0.006 ms, six take 0.017. 64 walking players add 0.08, and whichever update comes first in a tick pays for them.

## What is dear: the switched-off probe

Hauler, speeder, jeep, tank, hover bike, truck, sled and aircraft move with such a probe; the buggy doesn't. Two copies of one match in one process, tick by tick in turns, today and with the probe left on (in a group nothing meets, as the players' capsules since 12-29). 50 s each:

| map, bots | ticks in which such a vehicle moves | those ticks, ms | all ticks, ms | updates, ms a tick | ticks in which the two matches differ, of 3,600 |
| --- | --- | --- | --- | --- | --- |
| St. Jasper's, 64 | 200 of 3,000 | 4.50 → 3.41 | 3.37 → 3.25 | 0.203 → 0.144 | 0 |
| St. Jasper's, 24 | 200 | 4.02 → 3.05 | 3.08 → 2.99 | 0.225 → 0.165 | 0 |
| Norman Shores, 32 | 888 | 4.09 → 3.87 | 3.53 → 3.45 | 0.192 → 0.139 | 761 |
| Iron Maw, 32 | 2,204 | 3.24 → 3.09 | 3.11 → 3.01 | 0.218 → 0.128 | 1,045 |
| Glacier Line, 24 | 2,056 | 2.83 → 2.84 | 2.82 → 2.83 | 0.148 → 0.130 | 0 |
| Sunstone Crag, 32 | (not noted) | | 4.16 → 4.09 | 0.222 → 0.208 | 1,689 |
| Canyon, 32 | (not noted) | | 4.16 → 4.14 | 0.114 → 0.143 | 3,354 |

Today against today (St. Jasper's, Norman Shores, Iron Maw): never a tick apart, whole tick within 0.012 ms. Norman Shores and Iron Maw a second time: 3.64 → 3.60 and 3.34 → 3.24. Iron Maw with another seed: 3.02 → 2.95, 692 ticks apart. On Canyon the updates came out dearer; I did not look into why.

**Why they part.** The shape that stays on stands in the engine's tree and changes the order in which it answers. The first differences: a player's step 1 mm apart (Canyon, tick 239), a buggy's place 1.3 mm apart (Iron Maw, first tick). It is the same tie without a right answer as with the players' capsules (`2026-12-29-match-capsules`), where a scorecard judged it.

**Other ways tried:** moving it and putting it back, only turning it, hanging it on a switched-off body. All cost the same 0.63 to 0.67 ms as today's. I found no way that keeps the order.

**Not measured:** the driver's own page. It moves the same probe ahead of the host and may pay the same.

## What I would do

Leave the updates as they are. The probe is three words in `physics.ts` (`createVehicleProbe`, `createLowVehicleProbe`); its worth is about 1 ms in a tick with a driven Hauler or speeder on St. Jasper's, 0 to 0.1 ms on the average tick. If it is wanted, it needs what the capsules had: a scorecard before and after instead of "move for move".
