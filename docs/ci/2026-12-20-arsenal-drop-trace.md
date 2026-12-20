# Arsenal: tracing drop 18 and the mix-up, for lane A (ARS-TRACE)

Lane B weapons session, 2026-12-20. A proposal only. Lane A owns the arsenal flow, its waits and the FLAKES entries
(GPT MASTER CI02/04). Nothing here has been built, and no wait or timeout changes. It extends "For lane A: opt-in
counters that would split the two 30 s waits" under QUEUE's arsenal item. That entry has four stages: host
snapshot, receive, apply, draw. GPT's CI02/04 note asks for three more things:

1. The same drop ID and tick, logged at every stage.
2. Rerolls.
3. The mix-up's eligibility and the client's agreement, printed separately.

It also says "B can trace lifetime and ammo". This document covers all of that. Code is quoted from main 087009347,
and the CI evidence from run 50598104970, e2e 13/16 (job 156131587988, check/ktx2-loader-prep fb7dcb5b7).

## What the red run already shows

| time (UTC) | attempt | check | result |
|---|---|---|---|
| 08:26:17.66 | 1 | R loads the barrel again | PASS |
| 08:26:47.68 | 1 | drop 18 (core.rifle, 7 + 23) drawn on the ground | FAIL after the full 30 s: `drawn drops []`, no `drop_18` meshes |
| 08:26:58.44 | 1 | walking onto it gives the rifle | FAIL: taken false, gone on the client true (10.8 s for the 2 s `meWait`) |
| 08:31:11.96 | 2 | weapon bar | PASS |
| 08:32:27.05 | 2 | the mix-up, 11 pickups | FAIL after 75 s. The message names only `pickup_128` (rifle → twin rifle) |
| 08:33:44.73 | 2 | drop 24 drawn | PASS in 1.1 s |

Notes on the evidence:
- **An empty list.** `view.dropsDrawn()` returned `[]`: not one drop drawn, though bots had already dropped 17.
  The list comes from `session.drops = msg.dw ?? []` (session.ts:3456), drawn by `view.updateDrops(this.drops, now)`
  (session.ts:5783). An empty list means one of two things: the last snapshot applied carried no `dw`, or no
  snapshot reached the view during those 30 s. A drop that reached the view and was slow to load would still be
  listed. So the model loader is ruled out.
- **An unreadable mix-up message.** It combines three results (`fixed.length > 0 && mixed && drawn`, run.mjs
  ~17024) and prints the first pickup's first host value. From a red line you cannot tell whether the host failed to
  roll all 11, or the client disagreed. 75 s is 15 s (gun loads, `.catch`) plus up to 30 s (`mixed`) plus up to
  30 s (`drawn`), so at least one of the two waits ran to its end.

## Drop lifetime: four ways drop 18 can leave the host before the client draws it

Every way a drop leaves `m.drops` on main:

| exit | where | condition | test-visible sign |
|---|---|---|---|
| expiry | match.ts:8518 | `d.until <= m.tick`; `until = kill tick + DROP_LIE_SECONDS (30) × TICK_RATE` | `m.tick ≥ until` when the drop vanished |
| no ground under it | match.ts:8511 | `until = -1` after its fall finds no floor | `until === -1` on the last sample |
| taken, spent | match.ts:8368–8375 | anyone (a bot included) within PICKUP_RADIUS takes it; removed once `dropSpent` | a `pickup` event with `id: 'drop_18'` and the taker's slot; mag/reserve stepping down first if they already had a rifle (`takeDropAmmo`: reserve before magazine) |
| evicted | match.ts:8394 | a 25th drop pushes out the oldest (MAX_DROPS 24) | `nextDropId` passes 18 + 24 while 18 is still the oldest |

**The one to rule out first is expiry.** The drop's life is 30 s of match time, and the check waits 30 s of wall
time (T(10000) on CI). If the host keeps close to real time while the page draws at about 1 FPS, the drop can expire
inside the wait. Then the walk-on fails too ("taken false"), and "gone on the client" passes because it was never
drawn. That is exactly attempt 1. The 10.8 s the 2 s `meWait` took tells us nothing about the host's pace:
`meWait` needs both input sequence and host tick to move 120, so it shows the slower of the two. This needs the
host's tick at the kill and at the end of the wait.

## The trace, test-only, in lane A's flow

Everything below is read through the flow's existing `sim()` and `page.evaluate()`. Nothing is added to the game
for the lifetime and ammo part. It runs only inside the two failing waits and prints only when a check fails.

### A. Drop lifetime and ammo (host side, no game code)

1. **At the kill.** The `fell` sim call already returns `id`, `pos`, `mag` and `reserve`. Add `tick: m.tick`,
   `until: d.until`, `nextDropId: m.nextDropId` and `count: m.drops.length`.
2. **During the "drawn" wait.** Swap the single `waitForFunction` for the flow's `until()` loop with the same
   T(10000), sampling once a second. Each sample is one `sim` read plus one `page.evaluate`:
   - host: `m.tick`; whether drop 18 is still in `m.drops`, and its `mag`/`reserve`/`until`; `m.drops.length`; and
     the slots of combatants within PICKUP_RADIUS of `fell.pos` (who could take it);
   - client: `view.dropsDrawn()` ids, `session.drops` ids, and the last snapshot's tick as received (point B).
   Keep the samples (about 30 small rows) and print them only if the check fails. A pass prints nothing new.
3. **The taker.** On the client, record `pickup` events whose `id` starts with `drop_` (slot, id, item) while the
   wait runs. An event for drop 18 with a slot other than yours names a bot that walked over the body.
4. **On failure, one line** naming the first exit that matches from the table above (expiry, taken by slot N, no
   ground, evicted), or "still on the host". "Still on the host" means stages B–D of the QUEUE counters decide
   it.

This answers "lifetime and ammo" with no change to match.ts. If it says expiry, the fix is in the test: pin
`until` far ahead in the `fell` sim call, as the flow already pins the bot's ammo. It is not a longer wait, and not
a game change.

### B. The same ID and tick across the four stages

The QUEUE counters (host snapshot, receive, apply, draw) each carry a count. Add the **tick** to each one: host
`m.tick` when the snapshot was built; the snapshot tick on receive; the tick of the snapshot last applied when
`updateDrops`/`updatePickups` ran. Add the **watched ID's presence**: drop 18 in `dw`, or pickup_N's roll in `pw`.
Then a failing sample shows where the trail ends. Example: tick 7900 sent with 18 in `dw`, but the last tick
received is 7650: the transport or the page fell behind; the drop was not dropped from the snapshot.
`window.__pipe` stays undefined without `?test=1` (its unit test, as in the QUEUE entry).

### C. The mix-up: rerolls, eligibility and agreement as separate checks

1. **Eligibility, all 11.** The existing `mixed` simWait already tests every pickup (changed, and inside its pool
   with its placed item). On failure, print each pickup that does not qualify: `[id, was, now, inPool,
   placedInPool]`. Make it its own check line, so a red line says "host" or "client".
2. **Rerolls.** Any combatant taking a random pickup rolls it again (`collectPickups` → `reroll`, match.ts ~8364).
   With bots fighting all along, `pickup_128` can change several times during the wait. In the `drawn` loop, sample
   the host's item for **all 11** once a second (one `sim` read). Keep each pickup's sequence of distinct rolls
   with the tick each was first seen, plus the `pickup` events for those ids (taker slot, tick).
3. **Agreement, all 11, separately.** At each sample, for every pickup: the host's item, `session.pickupItems.get(id)`
   (what the last snapshot said), and `view.pickupItem(id)` (what is drawn). Print the disagreeing ones on failure,
   in three cases:
   - host ≠ session: the snapshot is behind or `pw` leaves it out (stage B names which);
   - session ≠ view: the apply step (`updatePickups`) has not run, or has not redrawn it;
   - session = view but ≠ host at every sample: the roll keeps moving faster than one round trip, so the wait is
     chasing a target. The sequence of rolls shows that directly.
   Only the third is a test problem. A fix for it waits on a quiet moment (no bot within PICKUP_RADIUS of the
   pickup), not on a longer timeout.

## Cost and what it changes

- **The flow (lane A):** about 40 lines in the two arsenal steps. The lifetime/ammo sampler and the mix-up's
  per-pickup lines need no game code. Stage B's counters are the ten test-only lines already in the QUEUE entry.
- **Waits:** none longer, none removed. The two `waitForFunction`s become `until()` loops with the same T(10000),
  so they can sample.
- **Output on a pass:** unchanged. On a failure: one added line per check, with about 30 samples behind a
  `E2E_TRACE`-style switch if lane A prefers the log short.
- **Proof:** a fault check in the usual way for each new line. Expire the drop at once (`d.until = m.tick` right
  after the kill) and the trace must say "expiry". Have a bot take it and it must name the slot. Delay the client's
  `pw` apply by one snapshot and the mix-up must say "session ≠ view".

## Open

- **The host's real pace on CI's slow pages** (match seconds per wall second during the arsenal steps). This
  decides whether expiry is likely. The first red run with trace A prints it. Lane B can also measure it locally
  under the software renderer, if lane A wants that before building.
- **Run 50598104970's mix-up red** cannot be split after the fact: the log has only the combined line. The next
  red needs part C to be read.

## Measured: the host's pace, and how drops leave (lane B weapons, 21:30 UTC)

The lead asked for this at 20:35 UTC. It is measurement only: no game or test code. The probe is
docs/verify/2026-12-20-arsenal-pace/paceprobe.mjs and the rows are in results.jsonl.
- The page is the arsenal flow's: Rockfall Canyon, Standard weapons, bots on, `god=1`, built from the weapons batch
  4639e6e37, software GL, 960×540.
- CPU throttling (CDP) was set to 1×, 4× and 8×.
- For each setting, 20 s of samples are taken. Then a bot is killed holding a rifle with 7 + 23, as the flow does,
  and the drop is sampled once a second. Rows 1–3 come from the first probe, which had no taker log. Rows 4–5 log
  every `takeDrop`, test-side: the probe wraps the match's method from `sim()`.

| run | page FPS | host ticks / wall s | inputs / wall s | drop drawn by the client | drop left the host | how |
|---|---|---|---|---|---|---|
| 1× | 1.51 | 57.8 | 22.6 | at 2 s, every sample | **31 s** (1845 ticks; its life is 1800) | **expiry** |
| 4× | 1.28 | 57.9 | 19.2 | never | 2 s (119 ticks) | (not logged) |
| 8× | 0.86 | 57.4 | 13.4 | never | 3 s (106 ticks) | (not logged) |
| 4× | 1.33 | 59.1 | 20.0 | at 2 s, every sample | 27 s (1543 ticks) | **a bot took it all** (slot 9, left 0 + 0) |
| 8× | 0.93 | 57.8 | 14.6 | **never** | 3 s (101 ticks) | **a bot took it all** (slot 9, near the body) |

What this shows:
1. **The host keeps real time.** It runs 57–59 ticks a wall second (out of 60) at every throttle, while the page
   draws about 1 FPS and sends 13–23 inputs a second. It is in its own worker (`MatchHost`, a `setTimeout` loop),
   so the page's slow frames don't slow it. **A drop's 30 match seconds are about 30 wall seconds, the same length
   as the check's T(10000) on CI.** Any delay before the client draws it eats into a window that ends with the
   wait.
2. **Bots take drops.** Bots fighting nearby walk over the body and take the whole gun (`collectPickups` →
   `takeDrop`, spent, removed). Twice that happened within 1.7–2 s of the drop falling, before the client had drawn
   it: exactly CI's `drawn drops []`. The rows without a taker log (4×, 8× in rows 2–3) look the same.
3. **Expiry happens too**, at 30–31 s, when nothing takes it.

So the red attempt is fully explained by the host: the drop was gone, taken or expired, before the client drew
it. No transport or render stall is needed. Stages B–D of the QUEUE counters are then only needed if a red run with
trace A shows the drop still on the host.

Test-side fixes for lane A to weigh (they own the step, so this is not a decision):
- **(a)** In the `fell` sim call, keep the drop for the check: `d.until = m.tick + 3600`, and no bot takes it. The
  second can be done by moving the other bots off for the step, as the flow already sets `speedMul`, or by testing
  the drop at a spot no bot reaches.
- **(b)** The taker log above, as the trace: the first red line then names the exit.
- Neither lengthens a wait.

The flow's own drop sits at the player's feet (x 8, z −71, you at about −78) with bots fighting you, so a bot
stepping on it is likely. My probe killed bots wherever they were.
