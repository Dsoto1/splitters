# CQ01-PROJ-SHOT: the order of work (2026-12-23, lane B weapons)

What changes in which function, in order, so the code can start on the lead's word. **Nothing here is written as code yet.** Approved by the lead with four points, 05:29 UTC; they are worked in. Cases: [proj-shot-cases](2026-12-22-proj-shot-cases.md) (V, P, B, M, E numbers below). Who hears a `shot`: [proj-shot-listeners](2026-12-22-proj-shot-listeners.md).

Lines are 96d87d358's (LANE-B-NEXT-4). **Base: LANE-B-NEXT-5's commit, `wip/lane-b-next-5b` 074c5b0796** (on LANE-B-NEXT-4's check commit). It carries `wip/fix-shot-view`, which changes two of the functions below (`kick`, `remoteFlash`) and already mends the guns without a flash (P8), so no step waits. If its own check changes something, the lead names the commit to merge.

**Start:** on the lead's word: LANE-B-NEXT-4 on main, its trees compared with B0's, 4 of 4 written again. Then the claim in HANDOFF, failing tests, one commit a step.

The guards come before the event, so that no commit on the way shows a wrong flash or loses a bullet hole.

| Step | File and function | Change | Failing test first |
|---|---|---|---|
| **1. Bullet holes** | `ownRounds.ts` `OwnRounds.shot` (120) | An event with no rounds (`stops` and `marks` both empty) still ages the old shots (`this.expire(now)`), then returns `[]` before a shot is looked for: it answers none of yours and drops no hole. (A round still flying has its entry in `to`, so only the cone gun and the new events are empty) | P10. By the code this happens today after a Repulsion Cannon blast too, which sends the same empty event |
| **2. The gun that fired** | `view.ts`: a new small `holds(slot, def)`; asked in `remoteFlash` (3450), in `kick`'s own-body part (4220) and where `session.ts` calls `avatarAction(…, 'shoot')` (3674) | By the gun in the event: **a hand gun** flashes and kicks only on a body that holds it (by weapon id: `weaponByCode(a.weaponSlot)?.id`). **A mounted projectile gun** (its event is new): no flash and no kick on the hand gun. **A mounted gun with bullets** (sends a `shot` today): drawn exactly as today | P9, P11, and in P11's file one case for each of the three kinds; the bullet one is a guard |
| **3. The event** | `match.ts` `fireNow` (4859-4867), one small helper `launched(shooter, def, eye)` beside `shotSeq` | Pushes `{ e:'shot', s, w, from, to: [], hit: [], off?, q? }`, called at both ways out: after `throwDisc` (4860) and after the pellet loop (4864). A second trigger keeps its own line (4865) | V1 (Arena Disc) and V3 (mounted guns) written first, then V2, V4 to V6, V11, V12; V7 to V10 are guards |
| **4. Bots and giving yourself away** | `match.ts` `noteCombat` (3716-3724) | **No line changes.** It already takes any `shot`; with no `to` it stops before "under fire" | B1 to B4, B6; B5 guard |
| **5. Player 1's own motion** | `view.ts` `kick` (4220-4223) | `def.kind === 'hitscan'` becomes "hitscan or projectile"; the comment above it (4216-4219) says launchers send no clip and is corrected. Grapples and medkits are kind `melee`, so they stay out | P1; P2 and P4 guards. In `ownActionClips.test.ts`, whose `play()` learns `shot` events, so P3 is there too |
| **6. Sound and flash for others** | `sessionAudio.ts` (640), `session.ts` (3678) | **No line changes**, proven by test | P5, P7; P6 guard |
| **7. Our own tool** | `tools/bots/feel.ts` (166, 179) | A `shot` with an empty `to` counts nowhere in accuracy | M1. M2 (`botMeasures.ts`) is done on `proto/proj-shot-b0` and stays there: hub hold |
| **8. In the browser** | `e2e/run.mjs`: `splitscreen10` (E1); the moment `nailseen` in `flashing11`'s night list and the split-screen one (E2) | Tests only. If the flicker check fails with Reduce flashing on: a body's flash skips shots, as `PairFlashGate` does | E1, E2 |
| **9. Words** | CHANGELOG, GUNPLAY_SPEC, BOTS.md, LOOK.md | One line for players; what bots hear now | |

One commit a step, each with its test; failing tests in a commit before the change.

## Checked in the code while writing this

- **The event draws no random number and moves nothing,** so arm T (hearing and reveal off) can be the same match tick for tick.
- **T's switch, in the measuring checkout only:** in `noteCombat`, skip a `shot` with no `to`, no `alt`, whose gun has no `cone`. Without the last two the Repulsion Cannon and today's launched second triggers would go quiet too, and T would differ from B0 for the wrong reason.
- **Mounted machine guns stay as they are** (lead): today both their flash and their tracer start at the gun in the gunner's hands (`remoteFlash` 3450, `muzzleOf(ev.s)` in session.ts). Taking the flash away alone would leave an onlooker none at all. Both at the mounted gun's own muzzle is an item of its own, MOUNT-FLASH (filed by the lead), with E3's picture as its "before".
- **Step 2's risk:** other players' bodies are drawn 6 ticks in the past, the event is shown at once. A first shot right after a swap could arrive while the old gun is still drawn, and would then play nothing. The quickest gun to raise takes 9 ticks, so by the numbers there are 3 ticks to spare, less the wait for a snapshot. P11 gets this case both ways round, at 0, 150 and 250 ms.
- **NPCs** (two Launchers, Goo Gun, Plasma Rifle) go through `fireNow` as bots do: no line of their own, no `q`. E4 looks at one encounter.
- **Vehicles** (Tank, Speeder, Gunship, Skyfighter, Hauler, rocket turret) as well: V3 and V12, no line of their own.

## Files, for the claim

`packages/shared/src/sim/match.ts`, `packages/client/src/game/{view,ownRounds,session}.ts`, their tests, `tools/bots/feel.ts`, `e2e/run.mjs`, CHANGELOG and the three documents. No file under `packages/server`, no map, no content, no format or protocol number.

## After the code

T first (368 of 368 the same, or something else changed), then A; both against B0 with [compare.py](2026-12-23-proj-shot-b0/compare.py) (B0's own page follows when it is played).
