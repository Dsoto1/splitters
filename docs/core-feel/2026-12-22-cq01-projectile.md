# CQ01-RECOIL-PROJ: what could cue a projectile gun's firing motion, and player 1's other actions (2026-12-22, lane B weapons)

Evidence only; nothing built. Probes and data: `proto/cq01-recoil-combined` 866eb05b6,
`docs/core-feel/2026-12-22-cq01-projectile/` (`cues.ts`, `actions.mjs`).

## 1. Projectile guns: one cue a discharge

`cues.ts` fires every hand weapon that launches a projectile in the match itself (main f96af5d8a), 9 s each, into open air
and at the floor at the shooter's feet, and compares the discharges with what a client could count.

| Source of the cue | Main trigger (26 guns) | Second trigger (5) | Pellet guns (Flak 7, Frost Bore 6, Swarm and Bamboo Rockets 4, Flechette 3) |
|---|---|---|---|
| The match's `shot` event, as today | **0, every gun** | one a discharge | 0 |
| Each new projectile in a snapshot | one a round | one a round, **on top of the event: doubled** | **3 to 7 a discharge** |
| New projectiles of one shooter, once a snapshot, main trigger only | right in open air, all 26 | (left to the event) | one a discharge |
| The same, at the floor | **3 guns fail**: Blaster X-42 0 of 90, Stormvolt 0 of 45, Plasma 39 of 78 | | one a discharge |

- Why those three fail: a snapshot goes out every 2 ticks, and a round that lands before the next one is never in any. At
  the Blaster's 110 m/s that is anything within about 3.7 m, the Stormvolt's 120 m/s 4 m: a close fight, where the motion shows most.
- A snapshot can't say which trigger fired, so the client rule would also have to tell the Plasma's and Oil Slicker's two apart by projectile look.
- Throws: a grenade names no shooter in the snapshot (only a gun's rounds do), so it would not be counted as a shot; it has its `throw` event.
- Remote observers get every projectile (interest trimming cuts players only: `net/interest.ts`), so they'd count the same,
  close-range misses included. By code; no hosted run was made for projectile guns.

## 2. Two seats, each action by itself

R1 + R2 build (0ae6fc352 + c3819ad5b), Ser Brannock, clock frozen, input queue empty first. Clips asked for on the
actor's own character, which is what the other player sees. The match sent its event for every action marked here.

| Action | Player 1, third person | Player 1, first person | Player 2, both views |
|---|---|---|---|
| Rifle shot | shoot | shoot | shoot |
| Knife swing | melee | **nothing** | melee |
| Punch | **nothing** | **nothing** | jab |
| Kick | **nothing** | **nothing** | kick |
| Throw (frag) | **nothing** | **nothing** | throw |
| Plant (Riot Shield) | **nothing** | **nothing** | interact |
| Second trigger (Plasma) | shoot | shoot | shoot |
| Launcher, Plasma main, Flak | **nothing** (no event) | **nothing** (no event) | **nothing** (no event) |

One clip each, none doubled. Cause: `session.ts` 3702, 3961 and 3963 skip the first player's own events (`ev.s !== this.slot`),
and the knife's own clip (`view.ts` 4210) needs third person: the same fault R1 fixed for gunshots.

## Recommendation (both need approval first)

1. **Projectile guns: the match says it.** One `shot` event a discharge on the main trigger, sent once after the pellet
   loop, as the second trigger already does. It is exact for all 26 at any range. It touches `packages/shared` (the
   match) and adds one event a shot, and whatever else listens to `shot` (sound, flash, stats, bots' hearing) must be
   checked against doubles before it is built. The client-only guess is cheaper but wrong at close range for three guns.
2. **Player 1's melee, punch, kick, throw and plant:** client only, R1's rule widened: play the clip when their body is
   drawn for somebody. Its own claim, with a two-seat test per action.
