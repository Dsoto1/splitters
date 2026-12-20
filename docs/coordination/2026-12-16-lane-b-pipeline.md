# Lane B: rolling pipeline and feature readiness

Lane B's lead (splitters22, lane B), 16 December 2026. Written for the owner's rolling pipeline instruction of the same day:
- each lane keeps a landing stage, a preparing stage and a developing stage going at once;
- at most 2 completed, unlanded batches per lane beyond the one landing;
- readiness is re-checked after every successful landing;
- one feature per lane once the four conditions hold.

Every protection stays as it was: tests, the 4-run ceiling, the landing lock, holds, the owner's backup and deployment go.

This file is updated after every landing. QUEUE's "When features resume" carries the one-line result.

## Stages (2026-12-16 18:30 UTC)

| Stage | What | State |
|---|---|---|
| **Landing** | Train `check/train-20261216-172032` (8a3800d1b6): MV03 (`wip/fix-mv03-final`), MapMaker save recovery MR01–MR06 (`wip/fix-map-recovery`), lane B's notes | CI running; Autoland on; lane B holds the lock |
| **Preparing** (batch 1) | MapMaker batch `wip/batch-b-mapmaker-20261216` (5c1b2a0e25), one check for four client-only branches: UX01 `+ Add rule` kinds, cross-pack search, remembered panes, doorway sill check | main 0f7188a570 merged; prepush running; its check goes up after the train |
| **Preparing** (batch 2) | Browser resume BR01/BR02 (`wip/fix-browser-resume` 611cee1e18) | main merged; prepush running; check after the train |
| **Developing** | Flaky split-screen flows that lane B owns (splitscreen6, splitscreen9, splitscreen10): root cause, then a fix with a failing-then-passing reproduction. splitscreen2 stays lane A's, inside `wip/ci-throughput` (GR-A1). | A helper of lane B's lead; claim in HANDOFF |
| **Blocked** | Hub batch: BT01 (`wip/fix-spectator-release` 762e414bd2, green), BT02 (`wip/fix-held-places`), listing (`wip/fix-listing-format`) | docs/ci/holds.json, "deploys hub". Waiting for the owner's backup and that day's go; they land in one hub train with lane A's A2 holds (6 hub fixes, as planned). BT02 and listing are refreshed onto main and checked before then. |
| **Next** | Split-screen chain; perf L01; HUD audit (HU06); weapon inverter (the blast session); group-1 sounds; HC03 once the admission fixes are on main | In this order. A new batch starts only while there are 2 or fewer completed unlanded batches. |

## Backlog against the target

The target is at most 2 completed, unlanded batches beyond the landing one.

Lane B today:
- the hub batch (held);
- the MapMaker batch;
- browser resume;
- the split-screen chain;
- perf L01;
- the HUD audit;
- the weapon inverter;
- the group-1 sounds.

That is **well above the target**. Lane B therefore:
- clears the backlog first, in that order;
- groups client-only branches into one check where they test the same area;
- starts no new implementation work except critical fixes, dependency work and flakes that slow landings.

Research, diagnostics and studies go on beside it.

## Feature readiness (the four conditions, QUEUE "When features resume")

Re-checked 2026-12-16 18:30 UTC, the first check since 2026-12-15.

1. **Every open P0 has an owner and a branch, and none has waited 24 h without a named blocker: yes.**
   - Lane B: MR01 and MR03 are in train 172032. I01 landed on 2026-12-16 (1c410bce).
   - Lane A: BT03, ME01, HC01, SV01/SV02 and HU01/HU07 have owners and branches. Those that need the hub are blocked by the named hub hold (the owner's backup and go).
2. **No Ready to land entry has waited more than 4 h without a named blocker: yes.**
   - Lane B's three green branches went straight into trains. BT01 carries its hold.
   - Lane A's three held branches name theirs.
3. **Main is green and no test on docs/FLAKES.md failed more than 3 times in 7 days without an owner: no.**
   - Main 0f7188a570 is green: train run 49811472340.
   - docs/FLAKES.md was regenerated today (429 runs). It lists about 40 checks above 3, led by slidepeek 33, chat 29, hostgame 27 and physicsfx 22.
   - Lane A works the list as a whole, but most entries have no owner of their own. Lane B owns the split-screen entries (splitscreen6/9/10; splitscreen2 is lane A's in ci-throughput).
   - See GPT review **GR-B1**: this condition can't be met as written.
4. **A helper slot is free after the P0/P1 work in hand: yes.** Lane B has 3 helper slots. One goes to the split-screen flakes; the P1 refreshes (BT02, listing) are the lead's own merges.

**Result: no feature starts in lane B yet.** Condition 3 fails, and lane B is above the backlog target in any case. Next check: after train 172032 lands.

## Re-checks

- **2026-12-16 19:30 UTC, after train 172032 landed (MV03, map recovery, at f8c96ed92c):** (1) yes, (2) yes, (3) no (GR-B1), (4) yes. No feature.
  - Stages: landing none (lane A's turn); preparing the MapMaker batch 5ffc281668 and browser resume cdc59935f9; developing the split-screen flakes; blocked the hub batch.
  - Backlog beyond the landing stage: 7 batches. That is above the target of 2, so backlog first.
- **2026-12-16 22:15 UTC, after train 205516 landed (MapMaker batch, browser resume, at c5b7e00edd):** (1) yes, (2) yes, (3) no (GR-B1), (4) yes. No feature.
  - Checking: the split-screen flakes and BT01 (held).
  - Backlog beyond the landing stage: 6 batches: hub (held), split-screen chain, perf L01, HU06, weapon inverter, group-1 sounds.
- **2026-12-17 01:30 UTC, after train 004345 landed (split-screen flakes and stack, at 16cedf1fd4):** (1) yes, (2) yes, (3) yes, (4) yes.
  - (3) per GPT's GR-B1 answer: a named owner per test. Lane B's lead owns slidepeek, chat, characters3, flashing4, splitscreen, splitscreen6/9/10 and teams; `wip/fix-flakes-b` works slidepeek and chat first.
  - Backlog beyond the landing stage: 5 batches (hub, held; perf L01; HU06; weapon inverter; group-1 sounds), above the target of 2, so no feature starts.
  - Lane B's next feature, once the backlog is at 2 or fewer, is the top of the owner's order for lane B.
- **2026-12-17 05:10 UTC, after lane B's train 041935 landed (4f129d351a: BR03, HU03–05, L01; lane A's hub train 023111 landed lane B's BT01, BT02 and listing at b2f41d9757 just before):** 4/4. Backlog beyond the landing batch: 3 (the inverter, waiting for the owner's picture OK; the chat fix, checking; display scale, refreshing with the perf session). No feature until the backlog is 2 or fewer. In development: HC03 (P1). Next after the backlog: group-1 sounds, HU02 (the core-feel session, after crashreport).
- **2026-12-17 08:35 UTC, after lane B's train 074110 landed (9eb057a5b9: crashreport CI02, HC03, display scale DS01–DS04):** 4/4. Backlog beyond the landing batch: 3 (the inverter, waiting for the owner's picture OK; the fixes group: HU02, chat + optics, noticed + farblast staging; group-1 sounds, being refreshed with the weapons session). No feature yet. Next landing: lane A's turn (its flakes2 is ready), then lane B's HU02 and flake batch.
- **2026-12-17 11:35 UTC, after lane B's train 104605 landed (30ae4b1449: HU02, noticed + farblast staging):** 4/4. Backlog beyond the landing batch: 3 (the inverter; group-1 sounds, built on it, so both wait for the owner's picture OK; the fixes group: chat + optics + backdrop teardown re-checking, mapRecovery ready). No feature yet. The owner's OK on the Inverter pictures is the one thing that brings lane B under the target.
- **2026-12-17 13:55 UTC** (after train 123606, 18f2e404a6): 4/4. Landing: the Inverter + group-1 sounds (train 135614, owner OKd the pictures). Backlog beyond it 0: the mode-HUD overlap fix starts (core-feel).
- **2026-12-17 14:50 UTC** (after train 135614, cdbfd0d0ef: Inverter + group-1 sounds): 4/4. Backlog 0. Developing: mode-HUD overlaps. Lane A's train 144606 holds the lock.
- **2026-12-17 19:15 UTC** (after train 181133, 080e228510: the mode-HUD overlaps, owner OKd its pictures): 4/4. Backlog beyond the landing batch 0. Developing: the env template leak + F3 pixels line (`wip/fix-env-template-leak`, checking next), the Inverter effect's third pass (`wip/inverter-ring` 7b4f37c5f, waiting for the owner's picture OK).
- **2026-12-17 23:45 UTC** (after train 233500, eb463fce9b: the Inverter effect's third pass, owner OKd "Looks good, land it"): 4/4. Backlog beyond the landing batch 0. Checking next: `wip/fix-env-template-leak` (env template leak, F3 pixels line, arsenal flake root-caused: a planted Inverter lifted the held bot). Developing: bots laying the Inverter (weapons).
- **2026-12-18 03:45 UTC** (owner direction: start the next batch during CI): Landing: train 031055 green, Autoland queued. Developing: MR06 (core-feel), SAF01 + R03/R04 (perf), Inverter bots feature (weapons), ping diagnostic client side (split-screen). Backlog 0. No blockers but Safari access for SAF01.
- **2026-12-18 03:50 UTC** (after train 031055, a4215c75dd: env template leak, F3 pixels, arsenal): 4/4. Backlog 0. Developing: MR06, SAF01 + R03/R04, Inverter bots (feature), ping diagnostic. Lock free; next check: check/bot-inverter when ready.
- **2026-12-18 06:45 UTC** (after train 062101, 31240c4159: MR06, ping diagnostic): 4/4. Backlog 0. Checking next: fixes-b-20261218 (MR06 leftovers), bot-inverter (fresh), SAF01 (re-run of a flake).
- **2026-12-18 09:25 UTC** (after train 081545, dba6f4c16c: SAF01, MR06 leftovers, lane A's CI07): 4/4. Next lane B train: bot-inverter + HU06 after lane A's 092149. Developing: Repulsion bots (feature), pad-flight fix, driver fit budget, phone Start margin.

- **2026-12-18 12:35 UTC.** Landing: lane B train 112417 landed at abb5e0858 (bot-inverter, HU06); first attempt red on MR06 overlap test (a fixed wait in the test, root-caused by core-feel, fix `wip/fix-mr06-race`), re-run green. Readiness 4/4, backlog 0. Preparing/checking: warm-up variants (run 50295266566), fix-mr06-race. Developing: bot-repulsion (feature), pad flight, crumble floor, driver fit budget, phone Start margin (waits on the owner).

- **2026-12-18 13:00 UTC. Standing instruction (owner):** acknowledged. Lane B runs on its own within approved scope and the rules, escalating only what CLAUDE.md reserves for the owner, with the approval needed, the reason and a recommendation. All checks, holds, backups, creative approvals and deployment restrictions stay. **ART01-ART03 (owner, 13:00):** lane B owns rendering, texture memory, performance, material behaviour and readability. Plan in HANDOFF, "Lane B: MapMaker art collections": the baseline helper starts now on `step_temple` and `sunken_kingdom`; a readability helper starts when lane A's samples exist; one helper is kept for fixes. Current fixes and bot-repulsion keep their places.

- **2026-12-18 15:25 UTC.** Landing: bot-repulsion landed alone (7b449a1c4, train 144652). Lane A's train 150205 holds the lock; lane B's next train carries the colourvision fix (flaky on main since HU06, fix green, run 50314925984) and warm-up variants (green, run 50309743160). Readiness 3/4 until the colourvision fix is on main. Preparing: pad flight, crumble floor, group1-rolls, mr06-race, driver fit budget, Start margin, tab-peek (all merged with main, checks after the lock frees, 4 at a time). Developing: the ART-B baseline (helper), the per-surface budget (perf).

- **2026-12-18 17:05 UTC.** Landing: the colourvision fix landed alone (38bd4bf8c, train 163737) after train 155036 went red on `splitscreen2` (CTF two-player markers, both attempts; warm-up variants dropped from the re-run and held until the cause is known; the split-screen session is on it, the perf session saw 6 of 6 local passes with and without the warm-up fix). Readiness 4/4, backlog 1. Checking: art-b-baseline. Preparing: pad flight, mr06-race, driver fit budget, Start margin, crumble floor, group1-rolls (owner: "Leave as built"), tab-peek, warm-up variants 2 (held). ART-B: baseline measured (Medium, High and Low; High with two views needs a GPU), budget B1-B7 in docs/perf/2026-12-18-art-budget.md.

- **2026-12-18 21:00 UTC.** Landing: lane B train 195527 landed at 3930f828b (MR06 test race fix, splitscreen2 CTF flow fix, warm-up variants, ART-B baseline tooling). Before it: 155036 red on splitscreen2 (cause found: flag state before the read, crowding rule), 184013 red on the MR06 race, 195527 attempt 1 lost to a GitHub outage at checkout. Readiness 4/4, backlog 0. Preparing/checking: pad flight, driver fit budget, Start margin, warm-up variants 2, then crumble floor, group1-rolls, tab-peek. Developing: R03 St. Jasper's follow-up; ART-B waits for lane A's ART01-a samples (budget and baseline published).

- **2026-12-19 00:30 UTC.** Landing: lane B train 223814 landed at fa697237a (phone Start margin, tab-peek fade). Lane A's train 002547 holds the lock. Readiness 4/4, backlog 1 (pad flight, green). Preparing: warm-up variants 2, crumble floor, bot stuck-wedge fix, then driver fit budget, group1-rolls. Developing: ART-B readability harness (split-screen session, the before set running), R03.

- **2026-12-19 02:10 UTC.** Landing: lane B train 015650 landed at 184253a58 (bot pad flight, bot crumble floor), first attempt. Readiness 4/4, backlog 0. Checking: bot stuck-wedge fix, warm-up variants 2; next group1-rolls, then driver fit budget (after the stuck-wedge fix lands). Developing: ART-B readability before set done (proto/art-b-readability 17eeb1afa; lead looked, sent to the owner: Low loses the flag's shadow separation, phone and split halve marking sizes, Sunken's shaded sand is near-black on Medium; the Sunken overhead framing gets fixed before the after-run); waits for lane A's ART01-a samples. R03 continues.

- **2026-12-19 03:15 UTC.** Landing: lane B train 022424 landed at 9d2c27572 (bot stuck-wedge fix, warm-up variants 2), first attempt. Lane A's train 031434 holds the lock. Readiness 4/4, backlog 0. Preparing: group1-rolls, driver fit budget (checks after lane A's train). Developing: R03 (the intermittent splat variant, cause first); ART-B before set refreshed (e99471fff: overhead hold fixed, ground measure added), waits for lane A's ART01-a samples.

- **2026-12-19 06:35 UTC.** Landing: lane B train 054246 landed at daf4ee917 (group1-rolls, inv-slab-edge), first attempt; group1-rolls' own check needed its one re-run for flashing6's farblast (FLAKES.md; split-screen session is root-causing it on wip/fix-farblast-flake, thresholds untouched). Lane A's train 063438 holds the lock. Readiness 4/4, backlog 0. Preparing: give-way fix (core-feel), measured bands for all 77 guns (weapons; the Heavy Revolver's curve held in one named exception while the owner decides between the 11-16 range rule and G2a's reach, lead recommends tuning the Revolver back to 40 m). driver-fit-budget dropped as superseded by lane A's S04. Developing: R03 splat variant (perf), ART-B waits for lane A's ART01-a samples.

- **2026-12-19 10:10 UTC.** Landing: lane B train 091309 landed at d6d5677b5 (farblast flake fix + flashing7/8 split, measured bands, bot give-way fix), first attempt. Readiness 4/4, backlog 0. Checking next: wm-ballistics (Weapon Manager Ballistics choice; lead looked at its pictures, sent to the owner), fix-bot-open-holes (falls onto gone ground 121 → 13 on Sky Islands). Developing: perf on the late Mannequin build seen in train 054246, then the splat variant and clumpPerf's tight ratio; ART-B waits for lane A's ART01-a samples. Waiting on the owner: the Heavy Revolver's range (40 m rule vs its measured 55 m; lead recommends tuning it back to 40 m).

- **2026-12-19 13:05 UTC.** Landing: lane B train 120104 landed at 51e6ad355 (bots avoid open holes, Weapon Manager Ballistics choice), first attempt. Readiness 4/4, backlog 0. Next train: split-flashing6, fix-warm-rows, clumpperf-paired (all green, hub diff empty). Save priority (owner, MASTER.md): `wip/fix-mr02-swap` 17af745cc (MR02/MR04) takes its check now and lands alone on green; `wip/fix-mr06-delete` 1fe18408c has its first failing case (mapRecovery.test.ts, 2 fail on main, 2 controls pass), fix in work, then MR05 and recovery keys. Checking: perf-body-readiness (run 50490018633, recorder fields only). Developing: colourvision diagnostics, flashing splits (flashing10–13).

- **2026-12-19 14:40 UTC.** Landing: lane B train 130057 landed at 8777589b9 (split-flashing6, fix-warm-rows, clumpperf-paired), first attempt. Readiness 4/4, backlog 1. Landing next, alone: `wip/fix-mr02-swap` 54e70c3d0 (MR02/MR04, run 50490393866 green first attempt). Preparing (save priority): `wip/fix-mr06-delete` (MR06 fixed, MR05 rev token in work; checks after MR02 is on main), `wip/fix-cl01-library-full` (CL01: a full My set pieces / My styles refuses instead of evicting; limit unchanged). Ready: perf-body-readiness 7307b985. Preparing: colourvision diagnostics, split-flashing-more (flashing10–13). Developing: Lumen low-charge hold (weapons).

- **2026-12-19 15:10 UTC.** Landing: lane B train 143648 landed at 7c5162756 (MR02/MR04: an edit made during Open/Import/Restore survives the switch), alone, first attempt. Readiness 4/4, backlog 1. Checking next (save priority): `wip/fix-mr06-delete` (MR06 + MR05 rev token + recovery keys), `wip/fix-cl01-library-full` (CL01). Then colourvision diagnostics, split-flashing-more. Ready: perf-body-readiness. Held by its own numbers: `wip/fix-lumen-hold` (Pharaoh's Reach, 24 seeds: hits per shot 24.6 → 20.7 %, kills 64 → 51; cause being found before any check).

- **2026-12-19 17:05 UTC.** Landing: lane B train 163902 landed at 3b61cfdfd (MR06 delayed delete, MR05 rev token, recovery keys), alone, first attempt. Readiness 4/4, backlog 1. Owner (16:10 UTC): mandatory cross-lane coordination; lane B's claims block is in HANDOFF, all four sessions confirmed. Owner (16:30): the gun-report tool change stays on main. Checking: CL01 (run 50506728335), colourvision diagnostics (tests green; release job re-run after a concurrency cancel), split-flashing-more (new check owed at 489157553). Ready: perf-body-readiness. Prepared: Sky Islands parked-hull fix, R03 star-draw test, medkit-held (pictures to the lead first). Developing: owner's Safari capture of 16:50 UTC (16.3 FPS, St. Jasper's 63 bots High; perf session analysing, data on proto/safari-capture-20261219).

- **2026-12-19 20:30 UTC.** Landing: lane B train 193646 landed at 46c995bfb (CL01 library-full refusal, split-flashing-more: flicker check in flashing10 to flashing13, perf-body-readiness recorder fields), first attempt. Readiness 4/4, backlog 1. Left off: `wip/fix-colourvision-redraw` (FLAKES.md conflict with main; merged with main at 248824049, re-check next). Lane A's train 202542 holds the lock; lane B's checks wait for it: colourvision, `wip/medkit-held`, `wip/fix-r03-star-draw`, `wip/perf-shader-names`, and the hull fix's one re-run (run 50516679101 red on e2e 3/16: colourvision flake then intermissionvote cut off at the job deadline; not the fix's files). Decisions: the tank give-ups on Iron Maw are two lane B driving bugs (progress measured from the route's first point; a road aim point behind a wall), fixes approved on `wip/fix-tank-giveups`, failing tests first, GPT review requested; effects batching dropped (the headless effects timing was a warm-up artifact; the settled run shows no kind of draw worth more than noise; the draw-submission question waits for the owner's Timelines recording); the weapons session withdrew its split-screen held-copy finding; the held Medkit close-up was reviewed and sent to the owner.

- **2026-12-19 23:05 UTC.** Landing: lane B train 224555 landed at ee2c2e276 (MR06 equal-time: the delete note carries the copy's rev; loss reproduced in 6 of 6 cases on main before the fix, failing test first), alone, first attempt. Readiness 4/4, backlog 1 (`wip/fix-bot-west-stuck`, green on its one re-run). Check order for lane B's waiting branches: colourvision, tank fix (fix 1 only: progress measured from the vehicle; the road-aim fix withdrawn to `proto/tank-road-aim`, the cause goes to the nw_spur map edit), R03 (first check red on its own new step: a 55 ms star window on a 2 FPS runner; test-only fix, shown to fail with the star broken), shader-names; medkit-held in check (run 50545821727). Bug filed: far muzzle stars can be skipped when a frame is longer than 55 ms.

- **2026-12-20 02:25 UTC.** Landing: train 002418 landed at b841b5e3c (lane B: `wip/fix-bot-west-stuck`, `wip/medkit-held`, `wip/fix-colourvision-redraw`; lane A: `wip/fixes-20261219-match`, BT04), held by lane B on lane A's turn with every Ready branch, as recorded for lane A in HANDOFF. One failure, `perf (mapmaker)` (Save with 10 copies 818 ms against 750, then a Build edit 282 against 244, slow runner), green on its one re-run. Readiness 4/4; backlog 3 Ready (R03, shader-names, tank fix), so nothing new is finished into the backlog before the next train. Owner directive 12-20: M01 (perf session: reproduced on ee2c2e276 with GPT's path; fix `wip/fix-m01-recap-retention`, module-level loaders, guard test, e2e flow `sceneretention`; check next) and N01/N02 (split-screen session: cause is the `seats` message after every snapshot defeating the coalescer and a reconcile per delivery; cost 1,780 reconciles / 1.95 s per 30 s at 23 bots under software rendering; candidate `wip/n01-seats-coalesce` built, not checked, waits for GPT's review and reversed-seat run). GPT's MASTER (01:21 UTC) also asks lane B to confirm KTX-P1 feasibility before lane A starts pipeline work.

- **2026-12-20 04:20 UTC.** Landing: the train timer's train 021824 landed at aaa6c767d (lane B: `wip/fix-r03-star-draw`, `wip/perf-shader-names`, `wip/fix-tank-giveups`), first attempt. Readiness 3/4 (lane A's train 041649 holds the lock, with `wip/fixes-20261220-net`); backlog 2 green (M01 108808203 run 50569475533, split-colourvision ef4b1a488 run 50569262290, both first attempt). The mapmaker perf retry is settled as a slow runner (core-feel: Save 331 → 320 ms, Build edit 1195 → 1191 ms, main before the save work against ee2c2e276, 5 runs each, alternated). Decisions since 02:25: `?glnames=1` Safari diagnostic approved (off by default; `wip/perf-glnames`); M01-css-retry given to the core-feel session and built (`wip/fix-m01-css-retry`, checks after M01 lands); CI03 dusk moved from flashing5 to flashing11 (`wip/split-flashing5-dusk`, checks unchanged) and review request FLICK-dim posted for GPT (a dim 10 Hz full-screen blink passes the flicker check; only a stricter gate is on the table); arsenal's quick-melee and Spear poke steps root-caused as timing artefacts of slow frames (test-only fix, `wip/fix-arsenal-melee-reload-step`); the slab-edge and stair items closed (lane A: the tiles are a pipe rack); the going-slab bot fix approved (`wip/fix-bot-fall-rest`, brain.ts only). Next: after lane A's train, M01 merges main (session.ts) and lands with split-colourvision in lane B's train; check slots in order far-star, save-wording, ktx2-loader-prep, then the rest.

- **2026-12-20 06:45 UTC.** Landing: lane B train 050526 landed at 280252986 (`wip/fix-m01-recap-retention` 805f0f633, `wip/split-colourvision` f8a7fe847), green on the one re-run of e2e 8/16 (vehicles flake, retry passed in 1135 s, progression cut at the job deadline; neither branch touches them). Readiness 4/4, backlog 0. GPT's answers (MASTER 03:28 UTC) acted on: N01/N02 option A replayed in both seat orders (seat 2's stop was a 1 m corridor wall on both builds; 495 of 495 inputs applied on clear lanes), merged with lane A's spawn guard, 37/37 tests, full check next; M01 integrated series starts on 280252986; M01c (key card, range picker pad listener, test hook hold a session) built; M01-css-retry waits scoped to each chunk's own stylesheet. Decisions: hull west face not landed while whole-match stuck is above main (bridge-head stall in work, 2 h box); KTX2 loader prep held: a test-only fixture showed restore detection never fired (fixed) and that a gate in front of Babylon's pool cannot bound a wait, so the gate takes over the queue (rebuild, aged held gun, characters, others), with body readiness on shipped assets required unchanged; arsenal quick-melee and Spear steps fixed test-side with fault proofs. The Safari capture checklist (9 runs) went to the owner at 04:25 UTC with the build.json check.
