# CQ01-PROJ-SHOT: the evidence beside the scorecards

Branch `wip/cq01-proj-shot`. The build is step 1 to 9 plus STORMVOLT-BURST; the arms T and A are on pages of their own.
Lane B's weapons session, 23 December 2026.

## Arm T: the event alone changes nothing

The 368 matches of B0 (all modes, seeds 1 and 2, 180 s) played on dc3d00cff with bots deaf to the new events: **368 of
368 the same to the last tick**, and the same in every other number but the shot counters. 238 of them have fire from a
gun that launches, 130 have none; in 42 a mounted launcher fires.

## E1, E2: what the other player of the screen sees, and the flicker check

| Check | Result |
|---|---|
| `splitscreen10`: rocket launcher, swarm of four, Nailgun; first player in first and third person, then the second player | the body plays the shot once an event: 1/1, 1/1, and the Nailgun 8/8, 9/9, 5/5 |
| `nailseen`: two bots 3 m off, Nailguns, then Stormvolt bursts | Reduce flashing on 0 transitions a second, off 18 (limit 6 with it on) |
| `stormown`: your own Stormvolt, a burst as often as it takes one | on 0, off 18 |
| `nailsplit`: the first player's Nailgun seen by the second from 3 m | on 0, off 25 |

Pictures: `proto/proj-shot-b0`, docs/core-feel/2026-12-23-proj-shot-flicker/sheet.jpg.

## The sound limits

Through the mixer's own rule with the clips' real lengths (`packages/client/test/crowdSound.test.ts`): one Nailgun is 12
sounds a second and all ring whole. Of eight, 3 to 24 m off (96 a second), the nearest keeps every shot whole, the next
(6 m) 6 %, the farthest none; eight LMGs do the same today. Your own gun rings as it would alone.

## E3: pictures

`proto/proj-shot-b0`, docs/core-feel/2026-12-23-proj-shot-pictures/mounts-and-no-flash.jpg, taken in the frame the shot is shown.

- **All six mounts from outside** (tank, hauler, rocket turret, speeder, skyfighter, gunship): `holds` says no each time, no
  kick and no flash on the rider's body. From the seat: tank, turret, speeder, gunship. The skyfighter's and the hauler's
  seat pictures failed in the staging (the mount was wrecked or not taken).
- **Guns without a flash** in another's hands: crossbow, harpoon bolter, Scorpio: the body's shot once, no flash. The
  Heart Taser would not fire in the bot's hands on that page; it rests on its unit case (`launcherShotSeen.test.ts`).
- **Seen on the way, older than this branch:** in split screen and in third person your own page draws a mounted
  launcher's flash at your character's hands (`view.kick` calls `remoteFlash` without asking `holds`). Others on the
  network don't see it. It belongs to MOUNT-FLASH.

## E4: a Story encounter with the four roles that fire these guns

A flat test yard, no shipped map: one Heavy, one D-Newts, one Cyclops, one Oculus, eight seeds of 20 s, with the bots'
hearing of the new events off and on.

| | Hearing off | Hearing on |
|---|---|---|
| Facing you: shots (plasma, goo, launcher) and damage | 459, 443, 261; 9970 | the same |
| You fire once in the air 28 m off, all four turned to you 6 s later | 32 of 32 | 32 of 32 |
| The first turns, in the one seed where nobody looked your way already | after 2.1 s (rifle: 0.4 s) | after 0.4 s, as with the rifle |

So the four are now seen and heard firing, and they hear your launcher as they hear your rifle. The fight is the same.

## E5: tick time

**No difference in the server's tick can be measured.** What goes out to each player grows by 7 to 10 KB a second at the very worst.

One minute, after ten seconds of warm-up, two maps (Sunstone Crag, Sunken Kingdom), four seeds, 48 runs one at a time with no
other job of ours on the machine; the order of the three arms turns round. The time is the whole tick with the snapshots for
eight players. B0 is `proto/proj-shot-b0`'s code; T and A are 04f7add45 with `PROJ_SHOT_ARM` at T (the shots are sent, bots
deaf to them) and at A. T plays the very fight B0 does, so B0 to T is the price of sending alone.

| Milliseconds a tick (16.7 are there) | B0 | T | A | B0 to A, average |
|---|---|---|---|---|
| 16 bots packed together, nothing but Nailguns (32 shots a second): average | 1.53 | 1.45 | 1.48 | -0.05 ± 0.10 |
| the same, slowest 1 in 100 | 3.17 | 3.09 | 2.98 | -0.19 ± 0.51 |
| 8 people holding a Nailgun's trigger all the time, 8 bots (86 shots a second): average | 1.96 | 1.98 | 1.98 | +0.02 ± 0.14 |
| the same, slowest 1 in 100 | 3.71 | 3.68 | 3.66 | -0.05 ± 0.26 |

| Sent to each player, KB a second, before compression | B0 | T | A |
|---|---|---|---|
| 16 bots, Nailguns | 55.1 | 57.6 | 59.5 |
| 8 people, Nailguns held | 153.5 | 160.6 | 162.1 |

Sending alone is +2.5 ± 0.2 and +7.1 ± 0.2 KB a second; the rest up to A comes from the fights going differently. What compression leaves of it
was not measured, nor the tick on the owner's server: this is this machine. Bench and rows:
[tick-bench.ts, tick-rows.jsonl](2026-12-23-proj-shot-evidence/).
