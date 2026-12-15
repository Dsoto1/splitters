# E2E reliability: causes, fixes and isolation (lane B)

15 December 2026. Analysis only: no test, runner, workflow or game code changed. Lane B owns this work (the owner's CI plan of 2026-12-15: E2E reliability, splitscreen9, expensive test isolation). It builds on GPT's audit (`docs/audits/gpt/CI-THROUGHPUT.md` on `wip/gpt-engine-audit`, CI02 and CI03), `docs/FLAKES.md` and `docs/PROCESS.md`.

## How the numbers were made

- **Window:** every CI run created from 8 Dec 18:30 UTC to 15 Dec 19:00 UTC (380 runs; 354 completed success or failure).
- **Logs read:** each e2e shard that failed (every attempt, re-runs included) and each shard that left an `e2e-flaky-<n>` artifact (the latest attempt). That is 435 job logs. A `RETRY` line followed by `FLOW x FLAKY` is a recovery; followed by `FLOW x FAIL` it failed both tries.
- **Second-try seconds:** from the `RETRY` timestamp to the matching `FLOW` line (the cleanup before the retry marker is not counted).
- **Differences from GPT:** GPT counted first attempts only, to 18:30. These counts include GitHub re-run attempts and the last half hour. Totals: 460 retried flows (GPT 386), 113,093 second-try seconds, 31.4 runner-hours (GPT 29.2 h).
- **Completions** (how often a flow ran) need every shard's log. I did not recompute them. The column uses GPT's numbers where GPT gave them. Most flows ran in nearly every plan (about 250 a week).
- **Local runs:** none. The disk had about 450 MB free, too little for a build. For hostgame I ran a physics probe instead (below), against the arena map and shared source of an existing checkout, read-only.

## Baseline: last 7 days

Sorted by second-try seconds. "Since main fix" counts retries on runs whose commit contains `fix-flakes-b` (on main since 15 Dec 00:01; 44 completed runs since then). It is a rough "still happening on current main" count.

| Flow | Completions (GPT) | Recovered | Failed both | Second-try s | Last seen | Since main fix | State |
|---|---:|---:|---:|---:|---|---:|---|
| editortools | 254 | 4 | 15 | 9,711 | 13 Dec 16:04 | 0 | Causes fixed (below). Isolation still helps. |
| physicsfx | 255 | 18 | 9 | 7,426 | 11 Dec 22:36 | 0 | Fixed by aa908c0a0 (main 11 Dec 21:11). |
| flashing4 | – | 8 | 0 | 6,672 | 14 Dec 02:51 | 0 | Fixed by fix-flakes-b (shelffade). |
| chat | – | 24 | 3 | 6,559 | 15 Dec 17:48 | 1 | Mostly fixed by fix-flakes-b. One wheel failure left. |
| splitscreen | – | 8 | 10 | 6,520 | 14 Dec 07:26 | 0 | Branch work in progress (12-14 Dec). Not analysed. |
| flashing5 | – | 14 | 4 | 6,247 | 15 Dec 14:51 | 1 | **Open.** lootlight contrast. |
| splitscreen2 | – | 11 | 5 | 5,621 | 15 Dec 15:42 | 4 | **Open.** Damage number "inside false". |
| splitscreen9 | 33 | 9 | 13 | 5,257 | 15 Dec 17:49 | 14 | Fix 191a4c79c green, not on main yet. |
| teams | – | 3 | 6 | 5,048 | 15 Dec 09:07 | 1 | Mostly branch layout failures. |
| arsenal | – | 12 | 1 | 4,060 | 15 Dec 15:26 | 3 | **Open.** Quick melee misses. |
| slidepeek | 254 | 28 | 6 | 3,963 | 14 Dec 20:35 | 0 | Fixed by fix-flakes-b. |
| characters3 | – | 12 | 7 | 3,943 | 14 Dec 23:12 | 0 | Fixed (bothands, chars3-crash, characters3). |
| hostgame | 255 | 24 | 0 | 3,829 | 15 Dec 09:15 | 2 | **Open.** Two reasons. |
| fireteams | – | 15 | 1 | 2,872 | 15 Dec 01:28 | 1 | **Open.** Assist not credited. |
| ctf | – | 9 | 1 | 2,496 | 15 Dec 18:29 | 3 | **Open.** Scoreboard read too early. |
| splitscreen6 | – | 5 | 2 | 1,711 | 15 Dec 17:03 | 3 | **Open.** No living Troop Buggy. |
| progression | – | 11 | 0 | 1,426 | 12 Dec 10:30 | 0 | Quiet since 12 Dec. |
| offline | – | 1 | 4 | 1,246 | 15 Dec 17:50 | 2 | Both recent failures on one branch (fixes-20261215). |
| classes | – | 11 | 2 | 1,214 | 15 Dec 16:54 | 4 | **Open.** Mechanic's sentry. |
| flashing6 | 41 (24 h) | 2 | 0 | 1,087 | 15 Dec 18:01 | 2 | **Open.** noticed activity. |
| breakthrough | – | 5 | 0 | 279 | 15 Dec 07:55 | 1 | Not analysed. |

GPT's 24-hour table (second tries: splitscreen9 3,481 s, arsenal 1,229 s, flashing6 1,087 s, classes 526 s) agrees with these where the windows overlap.

## splitscreen9 after 191a4c79c

- 22 retries on 14-15 Dec. Two first-failure shapes: the wall step (`squeezed:false`, 16 times) and R3 third person (6 times).
- `ab04e666` (the first fix) reached main in train 17a143d2e3. The R3 shape still failed after it: run 49570235824 (sha 7f8133ad, that train itself).
- `191a4c79c` ("wait for both players' queued steps to run out") is on no other run yet. Its own check, run 49610256750, ran all 106 flows. Every flow passed on the first try, and splitscreen9 passed in 70 s. **No failure signature has appeared after 191a4c79c (one run).**
- Runs after it on other branches (49586869726, 49586792130, both 15 Dec 17:09-17:49) do not contain it. Their wall failures don't count against it.
- **To confirm after landing:** splitscreen9 retries on runs containing 191a4c79c over the next 20 runs. Expect zero.

## Flow by flow

Line numbers are e2e/run.mjs at main 3a2b25e944.

### editortools (fixed; isolation still worth it)

| Reason | Count | Cause | State |
|---|---:|---|---|
| "Shift+F5 starts a test match … facing its way" (`yaw 0, pitch 0`) | 15 (12-13 Dec) | **Product bug:** the view's stale facing overrode Play-from-here's facing (FLAKES.md root-caused entry). | Fixed by 07c020eb69, on main 13 Dec 19:54. All 15 failing commits lack it. |
| "disposed scenes still in the heap: 1" | 3 (10-11 Dec) | Failed on both tries, on two branches (menus-p3 twice, foliage-look). Points to a leak on those branches, not a race. | Not seen on main. |
| "ran past its limit of 480 s", browser closed | 2 | A slow or dying runner (one on main, 10 Dec, every flow of the shard). | Not a test fault. |

The remaining cost is its length (525-790 s). A retry replays all 16 helpers. See Isolation.

### physicsfx (fixed)

- "broken, the container/log is gone and its debris flies (`debris 0`)": 27 times, 8-11 Dec.
- **Cause: a test race.** One read of the debris count before the debris spawned.
- Fixed by aa908c0a0 (waits for the debris and counts new bodies), on main 11 Dec 21:11. The last three failures (11 Dec 21:04-22:36) are on commits without it. None since.

### slidepeek, chat, flashing4 (fixed by fix-flakes-b)

- **slidepeek:** "Bob sees Alice slide (drawn tipped back 0.00-0.18 rad)", 34 times. **Test race:** the slide ran during shader warm-up, so Bob's page drew no frame of it. Fix: wait for `view.prewarmed` on both pages. 0 since.
- **flashing4:** shelffade eye height, 8 times. **Test race:** the player was pinned 2 cm under where a body rests. 0 since 14 Dec 02:51.
- **chat:** "a quick message reaches Bob's chat log" (empty) and `chatBox`/`lines` undefined. **Test race:** the chat ran during warm-up; a stall past the server's 20 s silence limit made Bob's page rejoin. Fix: wait for `view.prewarmed`.
- **chat, still open:** one failure on a run with the fix (release-0.11.0, 15 Dec 17:48, job in run 49592921376). It is the other chat shape: "the quick-chat wheel sends the line it points at (Thanks!; taken false, Bob never read it)". 9 more before the fix. The wheel showed "Thanks!" as picked (run.mjs:26756). But after `closeWheel(true)` (26762), Alice's own log never showed her line in 90 s.
  - The match was not rate-limiting it: the wait at 26760 covers `sayAt` (shared sim/match.ts `quickMessage`, 60 ticks).
  - Likely: the frame loop closed the wheel before the test did. `updateChatWheel` (client game/session.ts, around line 4840) cancels an open chat wheel when `input.chatOn` is false for a frame, and `chatOn` needs `!!local`.
  - Not proven. **Next step:** on failure, log Alice's `input.chatOn`, `input.wheelOpen`, `local.alive` and the input's `say` just before 26762. Do not add a wait until the cause is known.

### characters3 (fixed)

Three shapes, all root-caused in FLAKES.md:

- "bots' hands … near and far": a product bug. Fixed by fix-bothands, on main 15 Dec 02:29. Last seen 14 Dec 23:12, on a commit without it.
- "your own hands … back to the pistol / third person": a test race. Fixed 14 Dec.
- "Target page … closed": runner shutdowns under pointer lock. Fixed by fix-chars3-crash and the full-Chromium switch.

None since.

### flashing5: lootlight (open, likely a product margin)

- "lootlight, Reduce flashing on: the moment showed what it records": 18 times in 7 days, the single biggest open shape.
- **The same pickup fails every time.** In all 17 logged values, `day_pickup_2` has a mean contrast of **1.26-1.29**, against `LOOT_RING_MIN = 1.3` (run.mjs:19142, check at 18802-18814). The other three are 1.32-1.43.
- That pickup sits on the accessibility limit even when the run passes. This is **a product margin, not a race.** Its floor glow and outline (game/lootGlow.ts `LOOT_OUTLINE`) lift it only just to 1.3 on white tiles with Reduce flashing on. By the label's order ("light ammo, armor, health, a rifle"), it is the health pickup.
- **A second, test-side spread:** the rings' pixel counts vary run to run (`day_pickup_1` 2,531-3,591 px; `day_pickup_2` 1,271-1,572 px). The framing isn't identical, so the measured mean moves too.
- **Fix:**
  1. Product: give that pickup's ring the contrast the others have (the outline, as lootGlow.ts already does for pale floors), so it clears 1.3 with margin.
  2. Test: wait until the camera has settled before `lootRingContrast` (19151) reads, the way the shelffade fix did, so the pixel counts repeat.
  - Keep 1.3. Lowering it would weaken a seizure-safety check.
- **Reproduce:** `pnpm build`, then `CHROMIUM=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome E2E_THROTTLE=2 E2E_ONLY=flashing5 node e2e/run.mjs`. Log the four rings' `mean` each run; `day_pickup_2` should sit at about 1.3.

### splitscreen2 (open)

- "the second player's low-health warning and damage numbers show in their view only (`numbered:[{"text":"19","inside":false}]`)": 7 times, 4 since the main fix (run.mjs:21815-21853).
- Earlier, a separate "pings with two players" shape: 4 times, 12-13 Dec, none since.
- `combatReadouts.ts` hides a new number until the next frame, then sets `visibility` and `transform` in the same call (lines 85-110). So the MutationObserver at 21829-21840 sees the final position. The number really is drawn outside the second view.
- Two suspects, not settled:
  - (a) The number belongs to a different enemy. The flow fires (`buttons: 2`) in a CTF match with bots about, so another target out of view can take the hit.
  - (b) The number is projected with the other seat's camera.
- **Fix first:** record `target` (the victim slot) with each number, plus its projected point and the seat box. If (a), stage the foe and hold the other bots out of the line (`holdBots`), then wait on a number whose victim is the staged foe. If (b), it is a product bug in the seat projection.

### arsenal (open)

- "quick melee with a gun in hand punches the bot in front (… hit false, first-person punches: 1)": 9 times, 3 since the main fix (run.mjs:15337-15367).
- Earlier: "damage numbers (on): the pistol's hit floats its damage over the bot (shown [])" 3 times, and one spear shape.
- The swing happens on the page (`strikes.punch: 1`). Then 2 s of the player's own inputs pass (`meWait(..., 2)` counts input sequence numbers, not the clock) with no damage. So the punch missed in the sim.
- Most likely, a test race:
  - `seenAt` (15342) returns false on a timeout, and the flow carries on anyway. Lag compensation then rewinds the punch to a view in which the bot was not in front.
  - `aimAt` (15351-15359) sets the pitch without waiting for the sim to take it. `face()` does wait, for the yaw (15330).
- **Fix:** check `seenAt`'s result (report it in the message), and wait for `me.pitch` to match before the `once: 2048` input. Keep the 1.3 m and the 2 s.
- **Reproduce:** `E2E_THROTTLE=2 E2E_ONLY=arsenal node e2e/run.mjs`, then look for `hit false`.

### hostgame (open, two reasons)

1. **"the friend sees the host's pair … the host got no pair: no open floor 3 m from the friend"**, 14 times (run.mjs:26564-26629; the scan is 26585-26595).
   - The friend stands wherever the walk test left them: a spawn point and up to four walks, often into a corner. Logged positions: [-3.1,3.1], [12.9,12.9], [4.9,4.9], [19.1,-3.1], [11,16.4] (the stairs) and others.
   - **Static walls are ruled out.** A probe ran the flow's own 16-direction scan with the arena's built physics. At those spots it finds 4-14 open directions (1 on the stairs), with the friend's own body present.
   - So something present only in the live match fills the remaining directions: held bots standing by the spawn points, or the friend's position read mid-step while their queued inputs still arrive.
   - **Fix (test):** don't search around a random spot. Put both players at a fixed, known-open place in the arena: the middle of room_sw at (0, 0) has 14 of 16 open directions. Move the held bots out of the 3 m ring first. If a search is kept, report each direction's reason in the message.
2. **"a friend joins the hosted match by its link (Disconnected: lost the connection to the host)"**, 5 times (26903-26907).
   - The friend gives up when the host is silent too long. The limit is 20 s, or 60 s while the link is up (client game/hostSilence.ts; the host side is matchHost.ts `FRIEND_SILENT_MS`).
   - The flow clicks Host as soon as the host's match is playing (26883). The host page is then still in its shader warm-up, which on a software renderer holds the main thread for 16 s or more at a time (FLAKES.md, chat entry).
   - Most likely the same race fix-flakes-b fixed for chat. **Fix:** wait for the host's `view.prewarmed` before Host (and the friend's before the join check), as chat and slidepeek now do.
   - If it persists after that, a friend joining a busy host is dropped. That would be a product bug in the silence rules.

### fireteams (open)

- "your kill (10) and your squadmate's assist (5) go to your squad (`mate: 0`)": 16 times (run.mjs:17827-17838).
- Fully synchronous in the sim: `m.damage(foe, 10, mate)`, then `m.kill(foe, me)`. The assist counts only if the damage landed. `Match.damage` returns early when the victim is invulnerable, has an overdrive power-up, is sheltered or mounted, or the mode blocks it (shared sim/match.ts:7735-7742).
- The flow takes the first living enemy and clears only `shieldUntil`.
- **Cause: the test** picks a foe its damage can't reach. **Fix:** choose a foe in the open (no mount, no shelter, no power-up), and check that its health fell before the kill (report it).

### ctf (open)

- "your row is visible on the scoreboard (row 0–0, list 0–0) | the scoreboard's Caps column counts your capture (0)": 10 times (run.mjs:14722-14736).
- The wait at 14725 only needs the board shown with a `.sb-row.me`. Then three single reads follow, one of them a frame too early: the row isn't laid out yet (0 height) and still shows 0 caps.
- **Fix:** wait on the checks' own condition: the me row has a height, and its Caps cell reads 1. Then read.

### splitscreen6 (open)

- "Cedar Lane has its Troop Buggy (null)": 7 times from 14 Dec 00:40 (run.mjs:22716). The `mount()` helper (22686) returns no living buggy.
- Bots drive and wreck vehicles during the warm-up, and the flow reads once. The first failures came as the new weapons were landing (frost-harpoon, new-guns-2), which may wreck vehicles more often.
- **Fix:** wait for a living `troop_buggy` (wrecked vehicles come back), or hold the bots before they can reach it.

### classes (open)

- "a Mechanic bot builds a sentry and it is drawn": 13 times. The message carries no observed values (run.mjs:15740-15749).
- One check covers two steps:
  1. 1,200 sim ticks run in one synchronous loop, and a Mechanic bot must build its sentry in that time.
  2. The view must draw `mount_1xxxx` within 10 s of wall clock.
- The second is a timing threshold on a slow runner. The model is created on the client after the snapshot arrives.
- **Fix:** split it in two. First check in the sim that a sentry exists (report the Mechanic's slot and the tick). Then wait until the view has drawn a tick at or past that one, and check the node.
- The resupply shape (12 Dec) is already fixed (FLAKES.md).

### flashing6 (open; isolation candidate)

- "noticed: the moment was recorded, every frame, and it happened (… up to 0.3 % … off, 0.3 % on)": 2 times, both 15 Dec (run.mjs:20159-20188, moment at 19075-19097).
- In both failing tries the moment's own check passed, with the same eye values as the passing retries (`shown` 0.81 and 0.31). In the retries, activity read 3.9-4.7 %. In run 49610256750 it read 3.2 %.
- So the eyes alone change about 0.3 % of the picture between two frames, which is the bar (`> 0.003`). Whether the moment passes depends on other motion in the background (cloud shadows, the water) at the time.
- **Cause: the test.** The generic "it happened" measure doesn't fit a small, eased, deliberately calm cue.
- **Fix (needs the lead's call):** keep the 0.3 % bar, but give `noticed` a measure that fits it. Compare frames against the frame before the eyes appear (like `slow`'s drift), and freeze the background's motion for this moment, so the check measures the cue. Record unrounded activity, as GPT suggests.
- Separately, give the no-uniform-buffer scene its own flow (next section). A retry then replays about 300 s, not 500-590 s.

## Isolation plan (GPT CI03)

Every cut below falls where the code already opens a new page or scene. So a part adds only the runner's per-flow overhead (seconds), not a new page load. Part times come from run 49610256750 (all 106 flows, a slowish runner) and GPT's medians over 40 runs.

| Flow | Cut points | Parts | Seconds (GPT median / run 49610256750) |
|---|---|---|---|
| editorux | run.mjs:962-1717 \| 1718-1719 \| 1720-1725 | editorux (its own page, through `page.context().close()`), **editorux2** (`editorInterfaceChecks`, `editorLayoutChecks`), **editorux3** (selection sync, minimap, theme view, assets fit, tall wall, tour) | 261 / 358 · 162 / 229 · 245 / 362 |
| editortools | run.mjs:6952-6955 \| 6956-6959 \| 6960-6967 | editortools (paint, theme warning, turn, transform), **editortools2** (tile view, tile view move, phase 5, workflow), **editortools3** (part B, terrain grid, bot hints, tile options, buried pick, below ground, door fit, build up) | 161 / 140 · 171 / 154 · 263 / 231 |
| flashing4 | FLASHING_PARTS (run.mjs:18397) | flashing4 `night` (blood, alarm, goostream, areas), **flashing4b** `day` (lowhealth, scope, frozen, shelffade, eyeout, clouds, cloudsun) | 203 / 200 · 363 / 344 |
| flashing6 | FLASHING_PARTS (run.mjs:18402) | flashing6 `night` + `day: ['water']`, **flashing7** `dayNoUbo` (clouds, cloudsun, noticed, repulsion) | about 400 / 526 · about 280 / 318 |

What changes:

- **run.mjs:** two wrapper functions each for editorux and editortools, entries in `flows` (27948), and two new `FLASHING_PARTS` keys. `flashingFlow` (18379-18386) needs no change. The scene check that every moment has a place (20089-20093) already reads every part.
- **e2e/flowMap.mjs:**
  - Add `flashing4b` and `flashing7` to `FLASHING_FLOWS` (line 23), and `editorux2`, `editorux3`, `editortools2`, `editortools3` to `EDITOR_UX_FLOWS` (line 30). Every rule that spreads those lists picks the parts up.
  - Two rules name a flow directly. Line 301 (`noticedCue.ts` → `flashing6`) becomes `flashing7`. Line 273 (`pathMeshes.ts` → `editorux`) stays on the part that draws paths; check which part that is first.
  - `MAIN_THREAD_FLOWS` (run.mjs:73) spreads `FLASHING_FLOWS`, so it follows.
- **CLAUDE.md "Accessibility":** names `flashing` to `flashing6` (and the `E2E_ONLY` list) as the flicker check. Add `flashing4b` and `flashing7` there and in docs/LOOK.md. A new moment still goes in the shortest flow by FLASHING_PARTS.
- **Timings:** a new flow with no measurement counts as `UNKNOWN_FLOW_S = 60` (e2e/shards.mjs:7). The first plans would pack the parts as 60 s each, a 4-5x underestimate. Seed `e2e/timings.json` with the medians above for the first run, so the parts are packed right until CI measures them. (The committed table is stale: editorux 55, editortools 47. CI plans from the newest `e2e-timings` artifact.)

Expected effect:

- **Total cost:** about the same. The parts already open their own pages and scenes. Budget about 10 s per new flow, so about 60 s more per full run (0.3 % of ~20,900 s).
- **Longest shard on a full run:** little change. With 106 flows the planner sits at the 16-shard cap (about 1,300 s each). LPT already packs to within one small flow of the mean. Smaller pieces might trim the planned maximum by tens of seconds. Real finish times vary far more with runner speed: shards took 14-31 min in run 49610256750.
- **Targeted runs:** this is where it pays.
  - A MapMaker-only change is bounded by its longest flow: editorux, 667 s median (950 s here), plus startup. Split, the longest editor part is about 263 s, so the slowest shard of such a plan ends 5-10 minutes sooner.
  - A change mapped to `noticedCue.ts` runs about 280 s, not the whole of flashing6 (526-844 s).
- **Retries:** a retry replays one part.
  - flashing4's 8 retries this week (all in the day scene) would each save about 470 s (834 s → about 363 s): about 3,700 s a week.
  - flashing6's would save about 250 s each.
  - editortools' (19 this week, causes now fixed) would cost 140-260 s, not 440-790 s.
- **Trial:** split one flow at a time, starting with flashing6. Same moments, modes, frames, thresholds and assertions before and after. Compare total runner seconds and the last shard's finish on the same selections for a week, as GPT asks.

## Ranked fix order

Order is weekly second-try cost still being paid × ease. Saving is the second-try seconds of that shape this week; GitHub re-runs and lock time come on top.

| # | Flow | Cause | Fix | Expected saving / week |
|---:|---|---|---|---|
| 1 | splitscreen9 | Test: queued steps still running when players were put (lane A's finding) | Land 191a4c79c (green). Watch 20 runs. | 5,257 s, plus about 6,500 s of re-run repeats (GPT) |
| 2 | ctf | Test: single read of the scoreboard a frame early | Wait on the me row's height and Caps = 1 | 2,500 s |
| 3 | fireteams | Test: picks a foe that damage can't reach | Pick an open foe; check its health fell | 2,870 s |
| 4 | hostgame (placement) | Test: 16-direction search from a random corner; live bodies block it | Fixed open spot, bots moved off; per-direction reasons | about 3,000 s |
| 5 | hostgame (join) | Test, probably: Host pressed during the host's shader warm-up | Wait for `view.prewarmed` on both pages | about 800 s |
| 6 | splitscreen6 | Test: one read; bots wreck the buggy first | Wait for a living buggy, or hold bots earlier | 1,700 s |
| 7 | arsenal | Test: `seenAt` result ignored; pitch not awaited | Check `seenAt`, wait for `me.pitch` | 4,060 s |
| 8 | flashing5 lootlight | **Product margin:** `day_pickup_2` contrast 1.26-1.29 vs 1.3; framing varies | Raise that ring's contrast; settle the view | 6,250 s |
| 9 | classes | Test: one check over two steps, 10 s wall-clock draw wait | Sim check first, then wait on the view's tick | 1,200 s |
| 10 | splitscreen2 | Unknown: a number drawn outside the second view | Record victim and projection first, then fix | 5,600 s (after diagnosis) |
| 11 | flashing6 noticed + split | Test: a calm cue measured by a generic activity bar | Moment-fit measure (lead's call); own flow for the noUbo scene | 1,090 s, plus about 250 s a retry |
| 12 | Isolation: flashing4, editortools, editorux | Length | Cut at the lines above; seed timings | about 3,700 s of retries; 5-10 min faster targeted checks |
| 13 | chat wheel | Unknown (1 since the fix) | Log `chatOn`, `wheelOpen`, `alive` on failure | about 600 s |

Already fixed and only to be watched: physicsfx (7,426 s), editortools' facing (9,711 s), slidepeek (3,963 s), flashing4 shelffade (6,672 s), chat chatting (about 6,000 s), characters3 (3,943 s). Together these are about 37,700 s, or 10.5 runner-hours of the week's 31.4.

## Possible product bugs

- **flashing5 lootlight:** the third pickup's floor ring sits at contrast 1.26-1.29 under the 1.3 the accessibility check requires, every failing run, with Reduce flashing on. This is the game's margin, not the test's.
- **hostgame join:** if the join drop survives the warm-up wait, a friend joining a host whose page is busy is dropped by the silence rules.
- **splitscreen2:** if the damage number's victim is the staged foe, the second seat's numbers are projected outside its view.
- **editortools' heap check:** two branches (menus-p3, foliage-look) failed "disposed scenes still in the heap" on both tries. They had their own leaks. Not on main.
- **offline:** "no old Custom match screen stays in memory (old screens 1 → 1)" failed both tries twice, on one branch only (fixes-20261215: runs 49514450726, 49599756797). It's that branch's owner's to check before it lands.
- Already fixed product bugs this week: Play-from-here facing (07c020eb69) and far bots' hands (fix-bothands).

## Reproducing locally

- Build first: `pnpm build`.
- One flow, slowed like CI: `CHROMIUM=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome E2E_THROTTLE=2 E2E_ONLY=<flow> node e2e/run.mjs`.
- Each fix above names the value to log on failure. A fix counts as done when its shape stops appearing in CI. A local pass alone doesn't prove it.
- To recount: list runs with `gh api repos/Dsoto1/splitters/actions/workflows/ci.yml/runs?created=<window>`. For each run, read the jobs of every attempt and the `e2e-flaky-<n>` artifacts. Read the logs of failed and flaky e2e shards. Match `RETRY <flow>` to `FLOW <flow> FLAKY|FAIL` by job.
