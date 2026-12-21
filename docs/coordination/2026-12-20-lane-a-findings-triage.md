# Lane A findings triage: performance, stability, match integrity, reliability (2026-12-20)

Written by a helper of lane A's lead, 2026-12-19 23:15 UTC, for the owner's "review outstanding performance,
stability, match integrity and reliability findings". Research only: no code changed, nothing pushed.

**Read against:** origin/main `ee2c2e276` (train 224555, landed 23:04 UTC; main at GPT's last review was `65c773985`),
`wip/gpt-engine-audit` `450f25e74` (MASTER.md stamped 19 Dec 22:22 UTC; FINDINGS, STATUS, PLAN, PHASE3, PHASE4*,
AUDIT, ARCH-NETWORK, AUDIO), `wip/notes-lead` and `wip/notes-b` as fetched at 23:00 UTC, docs/FLAKES.md
(generated 17:13 UTC) and docs/ci/2026-12-19-landing-delays.md on main, docs/ci/holds.json (same four holds on
main and notes-lead).

**How state was checked:** by reading the code on origin/main (`git show`, `git grep`, `git log --grep`, `git log -S`,
`git merge-base --is-ancestor`) and by reading CI through `gh api`. **No unit test, build or browser was run** (no
doubt needed one; the throwaway worktree was never created). "Not verified" means I did not look at the code or a
run for it; such rows repeat GPT's or the lanes' own statement.

Sizes: XS under an hour, S half a day, M a day or two, L more. "Safe now" is judged against the lead's constraints
(nothing under packages/server or infra without a "deploys hub" hold; no map format number; no protocol change
without review; lane B's files and flows left alone).

## 1. Already in flight or held for lane A (shown, not proposed again)

| ID | What | Where | State today (evidence) |
|---|---|---|---|
| BT04 (bullets) · P2 · match integrity | An in-flight round credited to a replaced seat; friendly fire with the setting off; shot order changes the victim | `wip/fixes-20261219-match` 9276f4ebf | Not on main. Check run 50548323010 **queued** since 22:32 UTC. On main the earlier part only (c95a6b26f fresh awards, 5e6e47cd4 one death). |
| BT04-P · P2 · match integrity | Rockets, grenades, mines, discs, fire zones, sentries and burn still credit by slot | review request filed (QUEUE) | GPT answered in MASTER "Other lane priorities": follow-up under BT04 after bullets, mines first, each source reproduced first. Not started. |
| N09-R · P3 (A's rating; GPT lists N09 as P0 moderate) · stability | A slot handed on inside one snapshot interval draws the old pose | `wip/fixes-20261220-net` 92ad6b0c7 | Not on main. Check run 50549628916 **queued** since 22:45 UTC. N09 itself is on main (13707caad). |
| CI06 release concurrency, bot-tools rule, CI05 hub rule (hubGo) · CI | Lane B's three CI tooling requests | `wip/ci-tooling-20261219` df8659e72 | Not on main. **Check run 50541485473 completed green at 23:06 UTC (first attempt)**; arsenal passed on its retry inside shard 13 (section 6). Lane A's HANDOFF still lists it under "Checking". Two GPT cautions stand before landing (section 4, items 7 and 8). |
| ART01 Rippled Sand · feature | `core.rippled_sand` | `wip/art01-terrain` eb0a900cc | Not on main. Waits for a check slot. |
| TRIM-V · test | Trim across live joins | `wip/trim-join-tests` 3ef5d998b | Not on main. Review request filed. |
| KTX-R0..R5 · performance (memory) | KTX2 maps for gun and prop models | `proto/ktx2-model-maps` (study) | Review requests filed; nothing lands. |
| CI04 / CI06 · CI | Three landing-delay proposals | docs/ci/2026-12-19-landing-delays.md | Filed; GPT answered each in MASTER "Other lane priorities" (1 retry scope with lane B, 2 stagger after the logging week, 3 infrastructure retries). Not built. |
| Hosted joins · reliability | "lost the connection to the host" on first joins | diagnostics on main (a911838d1) | Waits for a failing run: none yet (section 6). |
| HC04 (scoreless transitions) · P1, P2 for this case · match integrity | A successor restores a stale round at the scoreless hold and restart | `wip/fixes-20261217` 954200384 (953792f56) | **Held** (CI05, holds.json). Not on main: matchHost.ts:483 on main still sends on `standing` only. |
| LD05 · P2 · reliability | A failed write at first launch keeps Low with Auto scale | same held batch (412cb6fa9) | **Held** with it. Not on main. |
| Hub process test · reliability (test) | The real hub keeps a match across SIGTERM | same held batch (38f627f48) | **Held**: the only commit of the three under packages/server (section 4, item 9). |
| LD01, LD04 · P1, P2 · reliability | Old tabs 404 on hashed chunks; versioned URL serves another build | `wip/fix-retained-builds` 1f0e1ca02 | **Held** (deploys hub). Green run 49915821948 is from 16 Dec: needs a fresh check on current main, then the owner's backup and go. |
| GR-A2 · reliability | Production drift check | `wip/gr-a2-drift` 4dac0c2e4 | **Held** (deploys hub). GPT's corrections still to apply inside the hold (90-minute rule, public fields limited to build, version, timer, coarse result). |
| S04 replay tool · CI / measurement | Replay tool and server bench line | `wip/s04-replay-tool` ba1713143 | **Held**; "decide whether it lands at all". |

## 2. Open, partial, unverified or held findings owned by lane A or unowned

One row per finding or per group GPT tracks as one. In-flight rows above are not repeated.

### Performance

| ID | Statement | GPT severity | Owner | State on main today, evidence | Hold or dependency | "Done" needs | Size | Safe now |
|---|---|---|---|---|---|---|---|---|
| R03 suspect 1, lane A's part (no own ID) | After the loading gate the game still builds `glassCrackMat` at a pane's first crack and the sun shafts' `volumetricLightScatteringPass` (5 programs in one frame): a stall on Safari | under R03/R04 (P1 measurement) | A (lane B's request of 18 Dec, HANDOFF "Lane A request from lane B") | **Open.** e2e/run.mjs:13762-13765 still allows both by name (`WARM_ALLOWED_FOR_NOW`); no lane A claim or branch in notes-lead | Lane B owns the `warmvariants` flows: the allow-list lines come out in the same landing, by agreement. Source files glassVisuals.ts, skyEffects.ts, view.ts `prewarm` (view.ts is busy: lane B's warm rows and body readiness landed there) | Remove the two allow-list entries first (flow fails), then warm both at the gate; Reduce flashing unaffected (out of sight) | S-M | Yes, with a claim and lane B's word on the allow-list edit |
| S01 | Dead bots run `think` every tick and count against the live think cap | P1 | A (bots helper; QUEUE Bugs, since 15 Dec) | **Open.** match.ts:3147-3149: a dead bot never waits (`mayWait` needs `c.alive`) and `thoughts++` counts it. No commit names S01 | match.ts is in BT04's branch (in flight): start from main after it lands | Test: 96 bots, 36 dead, tick 61: dead calls charged 0, live decision age bounded; bot scorecard and seeds 41-45 before and after | M | Yes after BT04 lands (shared sim only) |
| S03 | The server benchmark mixes tick cost with its own overhead | P1 (measurement) | A (bots helper) | **Open, not verified beyond location**: packages/server/src/tools/bench.ts; no commit | Hub rule covers server tools; the held replay tool also edits bench.ts | Raw wall p95/p99, GC clipped to its overlap, identical-seed replays | S | **No** (needs a hub hold and the replay-tool decision) |
| Phase 3 follow-up (no ID) | Slow St. Jasper's clump ticks beyond S04: 180 of 210 overruns in 4,500 ticks had no mounted check | not rated | **Unowned** (A did S04; lane B owns perf measurement) | Not verified (GPT's replay on d6d5677b5) | Owner to be named by the leads | A per-phase breakdown of the 180 ticks before any change | M | Measurement only; ask lane B first |
| L02 | Ordinary input released about 10 s after load on Custom and Quick; which step releases it is not instrumented | P2 | B measures (L01-L04); GPT: "Lane A can instrument which step released input" | **Open.** No L02 commit on main | L01's marker is on main (4f129d351) | A marker per startup step, then one measured run | S | Yes for the instrumentation (main.ts startup is lane A's first-launch area); tell lane B |
| M01b residual | Setup-screen release verified; the earlier 18.79 MiB increase is unexplained | not rated | A (client cleanup) | Fix on main (d041b46f9 train); GPT verified zero old screens on 973484586. Residual not verified | none | Only if it recurs in a measured return series | S | Nothing to start |
| FX01, FX02 | Effects near Player 2 run late or expire under overload; first camera decides admission | P1, P2 | **Unowned** ("B proposed, unclaimed"; split-screen renderer) | Not verified. No commit, no claim in notes-b | Lane B's area (split screen) | Per-camera distance test, each job scheduled once | M | **No** for lane A (lane B's files) |
| GV01, GV02 | Deliberate frame skips read as overload; a pause ages a decision | P1, P2 | **Unowned** ("B proposed"; after the recorder) | Not verified. No commit | Lane B's perf session; recorder is on main | Governor tests separating skips from slow work | S-M | **No** for lane A |
| E04, E06 | Objective selectors multiply the Logic panel; unchanged spatial inputs rechecked | review only | A (MapMaker) | Review only; not verified | E01 landed (f8c96ed92) | none asked yet | - | Nothing to start |

### Stability

| ID | Statement | GPT severity | Owner | State on main today, evidence | Hold or dependency | "Done" needs | Size | Safe now |
|---|---|---|---|---|---|---|---|---|
| AU01 | Remote airborne players and zipline riders trigger footstep sounds and captions | P1 | **Unowned** ("B proposed, unclaimed" since 15 Dec; 0 mentions in notes-b) | **Open.** sessionAudio.ts:564-588 `remoteSteps` skips only dead and seated slots; no grounded or zipline test | A claim; one line to lane B (audio is in neither lane's list) | Test: remote pose airborne and on a zipline gives no step and no caption, landing releases no stored travel, stairs still step | S | Yes after a claim (client only) |
| AU02-AU05 | Rejected sounds still build audio graphs; failed decodes persist; speech outlives exit; 65th rider clears cooldowns | P2, P2, P3, P3 | **Unowned** | Not verified. No commit | as AU01 | per AUDIO.md | S each | After AU01, same claim |
| AS5 (+ AS5 x GR02) | A late body for a retired avatar must be disposed; retirement during restoration untested | P1 | A retirement, B restoration | **Landed, check open.** cd164bbb6 on main; GPT: "AS5 still needs its own check" and the joint case with GR02 | none | A retained test: retire during a context restore; live avatar keeps its fallback | S (tests) | Yes (test only; tell lane B) |
| AS1-AS4 | Failed city tile, prop file, thumbnail; empty root after disposal | P1 x3, P2 | A | **Landed** (27758a5d0); GPT's remaining list is verification (previous city kept on tile failure, thumbnails continue) | none | Verification only | XS | Nothing to build |
| WK01-WK03 | Stopped sim leaves the session connected; a dispatch exception drops the next command; slow start | P1, P1, P2 | A | **Landed** (6ffe3e328 on main, A1). GPT: verify stalls, hidden tabs, resumed ticks, the 15 s monitor | none | Verification only; not verified by me | XS-S | Nothing to build |
| I02, I04, T02 | Guest pad drives the picker; Enter on the couch screen; 32v32 ran 12v12 | P1, P2 | A | **Landed** (3f8f97315, 73292b3f2, b150c755a on main). GPT: recheck the requested size through actual seating; the owner's menu path is unknown | The owner's path | Verification only | XS | Nothing to build |
| N09 residual (occupant identity) | A reuse the client cannot tell apart without an identity on the wire | under N09 | A | **Parked** (protocol change); N09-R covers the practical case | Protocol review | Only if N09-R's fix leaves a case in GPT's recovery run | - | **No** (protocol) |

### Match integrity

| ID | Statement | GPT severity | Owner | State on main today, evidence | Hold or dependency | "Done" needs | Size | Safe now |
|---|---|---|---|---|---|---|---|---|
| E02 | A rule can miss its only true event: the per-rule rate window counts an evaluation before the IF is tested | **P0** (AUDIT; STATUS "original high-priority findings for requalification") | A ("queued", FINDINGS; QUEUE Bugs since 15 Dec) | **Open.** scenario.ts:1042-1048: `++w.n` and the `continue` come before `rule.if.every(...)`. No commit names E02; no branch in notes-lead | none (scenario.ts is not in BT04's or lane B's branches) | GPT's three fixtures through `Scenario` and `Match`: N = 30, 31, 32 each complete once; an overactive rule is still held; `once`, deferral, warnings unchanged | S | **Yes** |
| S02 | A far bot's owed double move survives death: the first move of the next life can step two ticks | P1 | A (fix batch, since 15 Dec) | **Open.** match.ts:4156-4159 set and clear `moveOwed`; neither `kill` (8178) nor `spawn` (8583) resets it. Vehicles' own `moveOwed` (7155-7158) not looked at | match.ts is in BT04's branch | Test: owed move, kill, respawn, one full-detail input moves one tick's distance (GPT: 164.084 m, not 164.168) | XS-S | Yes, on top of BT04 or after it lands |
| ME01-ME03, BT03, BT05, HC01, HC02, HU01, HU07, HU08 | Match endings, earned team totals, co-op carry, overtime and ledger across a handoff, team lock | P0 (ME01 proposed, BT03, HC01, HC02, HU01/07/08), P1 (BT05) | A | **Landed** in A2 (b2f41d975) and 150205; GPT rows read "integrated verification open". Not re-verified by me | none | GPT's acceptance cases kept as tests where missing: both slot orders, mirrored flag touches at the deadline, a legal early switch then a handoff, mixed versions | S-M (tests) | Yes (tests only) |
| LR02 | Admission and succession fields together: protocol 5 with `hv` default 0, the v78 absent-`mf` rule, a refused replacement, held seats | integration risk | A succession, B admission | **Landed** (b2f41d975); retest asked. mapFormatRefusal.test.ts covers `mf`; a combined `hv` + `mf` case not found (not searched exhaustively) | Lane B for the admission half | A combined test in hostContinuity or mapFormatRefusal | S (tests) | Yes (tests only) |
| CI02 chat, idle takeover | Does a chat message alone resume a taken-over idle player; intermission sends it once | review | A reviews lane B's proposal | Open review; ba65a6ba0 (the end-screen fix) is on main per GPT; not verified | Lane B's proposal | A written answer | XS | Yes (review) |
| Mounted MG (no ID; PLAN "Gameplay · A") | The Mounted MG never overheats | not rated | A | **Open.** content/weapons/mount_mg.json:18 `perShot 0.022, coolPerTick 0.008`, unchanged | Gunplay docs first (CLAUDE.md) | A held-fire test reaching the heat limit | XS | Yes |
| Bots chase a defeated player (no ID; PLAN) | Target: zero stale chases in 20 rounds | not rated | A | Not verified | brain.ts: lane B's core-feel session writes `thinkMounted` and road aim only | Reproduce first | S | Not until reproduced |

### Reliability

| ID | Statement | GPT severity | Owner | State on main today, evidence | Hold or dependency | "Done" needs | Size | Safe now |
|---|---|---|---|---|---|---|---|---|
| N05 | Host upload is a per-connection average times human combatants: spectators and leavers vanish from the total | P1 | A | **Open.** server.ts:1056-1062 and host.ts:400 unchanged; Phase 4 reproduced it on d6d5677b5 (low in 4 of 7 windows) | packages/server and packages/host: hub hold, the owner's backup and go | Aggregate bytes per second counted at send time; tests for mixed and all spectators, a mid-window leave, zero clients | S | **No** without a "deploys hub" hold |
| N06, N10 | Size upload by recipients; a 38-command burst lost six inputs while the ACK read 38 | P2 | deferred (A for hosting sizing) | Deferred by GPT ("count discarded inputs before changing limits"). Not verified in code | Representative traces; the owner's sizing choices | Counters first, no limit change | S | Counters on the server: **no** without a hold |
| SV03, SV05, SV06, SV09, SV11 (and SV01-SV12 acceptance) | Save integrity on the hub | P0-P2 | A | **Landed and deployed** (4f129d351, owner 17 Dec). Open checks per GPT: old tabs, lost replies, the 500-ID window, guest transfers, durable write cost. Not verified by me | Any change is a hub change | Verification on the local disposable hub | S | Verification yes; fixes no |
| E05 | A rule listening to "any" button draws both `logic.target_missing` and `button.unused` | P2 | A (queued) | **Open.** validateScenario.ts:55-58 treats a null target as missing; :69 counts a button as used only with a named target | none | Shared wildcard policy for editor and validator; tests for buttons, zones, pickup and encounter templates; broken named targets still warn | S | **Yes** (MapMaker and shared validation; warnings only, no format change) |
| E07 | Perf probes click the hidden File → Open item; a probe's bot count is not what runs | P1 | A (queued); perf tools are lane B's | **Open.** `page.click('#ed-open')` with no menu opened in tools/perf/editor-edit.mjs:176, editor-idle.mjs:121, editor-tileview.mjs:85, memory-probe.mjs:171, playtest-cost.mjs:164, test-start.mjs:60 (mapmaker-times.mjs opens the menu first) | Lane B's tools | One shared open helper (e2e's `fileItem` shape), explicit team sizes, state checks before labelling samples | S | Ask lane B: mis-owned (section 3) |
| C05 | Node 24 flips the sign of zero in nine conifer GLBs; README allows "Node 22+" | P1 (reproducibility) | A (a note, queued) | **Open.** README.md:10 unchanged | none | Pin or document Node 22 for content generation; no asset rewrite | XS | **Yes** (docs) |
| C01-C04 | Identities for frame, life and bundle; WebGPU probe; module boundaries; validation consistency | review only | A | Review only; not verified | - | none asked | - | Nothing to start |
| routeGuard on newer Chromium (no ID; lane B's note) | `IMPORT_FAILURE` assumes Chromium 141 keeps a failed import failed; 158 fetches it again | not rated | A | Latent. routeGuard.ts:26, :82; Playwright pinned at 1.56.1 (package.json:57) | A Playwright bump | Reload-or-Retry choice re-tested on the new browser | XS | When Playwright moves |
| CM01, CM02 | Creator credit on cards; discovery outside Picks | owner-requested P1 studies | **Unowned** (GPT suggests A accounts and menu, B editor and cards) | Design; not verified | Owner policy (creator or lister, persisting unselected files) | A decision first | - | **No** (owner decision; outside the four categories) |

### CI

| ID | Statement | GPT severity | Owner | State on main today, evidence | Hold or dependency | "Done" needs | Size | Safe now |
|---|---|---|---|---|---|---|---|---|
| CI02 arsenal | The pistol hit check ignores `seenAt`'s result; and a new shape: quick melee punches and hits nothing | P1 (check delay) | A (flow owner) | **Open.** run.mjs:16717, :16940, :16992 drop `seenAt`'s boolean. FLAKES: 16 in 7 days. **New today:** run 50541485473 shard 13, 22:34 UTC: "quick melee with a gun in hand punches the bot in front", `hit false`, one punch strike at tick 7852 (viewTick 7845), the bot unchanged at 100 hp, `queued 3`; passed on retry. Fixes on main already: 7227482bc (melee press kept), 68d42b12f (inverter) | none | Fail on a missed placement; print the first trigger's viewTick, pitch, target, `shot.hit`; for melee, the strike's reach and aim against the bot's drawn position | S | **Yes** (lane A's flow) |
| CI02 classes sentry | The sentry check matches a name pattern, not the host's and client's mount IDs | P1 (train delay) | A | **Partly fixed.** The play wait is a reported check now (run.mjs:17388-17390; 877281102 on main); the drawn check still tests `/^mount_1\d{4}$/` (:17398-17399). FLAKES: 15, last 18 Dec | none | Assert the built mount's index has a node of that index | XS | **Yes** |
| CI02 dodgeroll | "another body is drawn rolling (turned 0.00 rad)" with no record of why | not rated | A check owner, B rendering evidence | **Open.** run.mjs:27915-27940 prints only the tumble; the stance wait's result is dropped. FLAKES: 5, last 19 Dec (run 50476613632) | none | On failure print the bot's stance, roll input, `move.dodge`, body visibility, frames sampled; fail the stance wait by itself | XS | **Yes** |
| CI02 perf mapmaker / MapMaker timing | "Save with 10 copies" over 600 ms on slow runners; 4 of 6 samples over 600 on the Trim train | not rated | A benchmark, B editor fixtures | **Open.** FLAKES: 13 retries, last 18 Dec. Trim's cause fixed (2a73c2f75 on main). Lane A's proposal (median of 10 rounds after a warm-up, 600 ms kept) not built: tools/perf/mapmaker-times.mjs still documents a default of 3 rounds (:7; what CI passes was not checked) | none | The proposal, with the raw spread printed | S | **Yes** (no budget raised) |
| CI02 teammate pings (splitscreen4) | Both lists empty after the primary's ping | P1 (landing delay) | A "bisect", B client and HUD | PINGDIAG is on main (6db419747). Waits for a failing trace. FLAKES: 4, last 18 Dec | A failing run; the flow is lane B's | Read `pingWhy.cause` on the next failure | XS | Nothing to build (section 3) |
| CI04 retry notes | A skipped retry's note is counted as a failed check ("+1 more failed check"); failed flow time counted twice | not rated | A (timing) | Not verified on main | none | Annotation counts assertions only; a unit test on the annotation text | XS | Yes (runner reporting) |
| Flake: ctf scoreboard | "your row is visible on the scoreboard" | - | A | Not root-caused; diagnostics on main (flakes2). 10 in FLAKES, **last seen 15 Dec**: ages off about 22 Dec | - | Leave unless it recurs | - | Nothing to start |
| Flake: vehicles drawnRoll | "dropped from 8 m leaning" drawn roll 0.012-0.04 | - | A | Not root-caused; diagnostics on main (a911838d1). 5, last 19 Dec (50420622073) | A failing run with the new print | Read the next failure | XS | Wait for data |
| Flake: fireteams | kill and assist points | - | A | Fix 8656ae6d2 on main (16 Dec); FLAKES still shows 17 Dec (run 50095463369): **not verified** whether that run had the fix | - | Check that run's base | XS | Yes (reading) |
| Flake: hostcontrols | "the friend's end-of-match scoreboard says where the match goes next ()" | - | A | 5, last 19 Dec (train 130057). Not a join shape: an empty read at match end. Not root-caused | - | Print what the board showed and when | XS | Yes |
| Flake: optics unit test | "the 2x optic is a magnifying tube" times out at 20 s | - | A | Fix 87cfae065 (17 Dec 06:32) on main; FLAKES last seen 17 Dec run 49983752520: **not verified** whether before or after | - | Check; else leave to age off | XS | Yes (reading) |
| Flake: progression, breakthrough | slow end frame; defender warned then hurt | - | A | Last seen 12 Dec and 15 Dec: ageing off | - | none | - | Nothing to start |
| CI01 | Comparison base pilot: compare in parallel | - | A | Pilot on main (A1). Comparison not verified | - | A count after the week | XS | Reporting only |
| CI05 reconcile | MV01/MV02's train and the terrain train landed server paths with no recorded backup or go | process risk | B and the terrain lead, with A's rule | Open in MASTER "Earlier decisions and open evidence" | The owner's records | Cite the records or note their absence once | XS | Notes only |
| CI06 logging week | Readiness, admission and push times logged for both lanes | - | A tracks | In progress since 16 Dec; five-run overlaps on 16, 17, 18 and 19 Dec (GPT) | - | The comparison after the week | S | Reporting only |

### Counts (section 2 only; section 1's fifteen in-flight or held rows not counted)

| Category | Rows | Open on main, lane A can start | Verification or review only | Unowned | Blocked (hub hold, protocol, owner, other lane) |
|---|---|---|---|---|---|
| Performance | 9 | 3 (warm-up gaps, S01, L02) | 2 (M01b, E04/E06) | 3 (Phase 3 clump ticks, FX01-02, GV01-02) | 1 (S03) plus the two unowned lane B areas |
| Stability | 7 | 1 after a claim (AU01; AU02-05 behind it) | 4 (AS5, AS1-4, WK01-03, I02/I04/T02) | 2 (AU01, AU02-05) | 1 (N09 residual) |
| Match integrity | 7 | 3 (E02, S02, Mounted MG) | 3 (the A2 group, LR02, chat review) | 0 | 1 (bot chase: reproduce first) |
| Reliability | 9 | 2 (E05, C05) | 2 (SV group, C01-C04) | 1 (CM01/02) | 4 (N05, N06/N10, E07 with lane B, routeGuard until Playwright moves) |
| CI | 15 | 6 (arsenal, classes, dodgeroll, perf mapmaker, retry notes, hostcontrols) | 5 (fireteams, optics, CI01, CI05 reconcile, CI06 week) | 0 | 4 waiting for a failing run or ageing off (pings, vehicles, ctf, progression/breakthrough) |
| **Total** | **47** | **15** | **16** | **6** | **11** |

(A row can sit in two of the last four columns, so they do not sum to the row count.)

## 3. The top 8 to start next, in order, as fix batches

Order follows the owner's priority (performance and stability, then match integrity, then the rest), then size.
Each fix is one commit with its test failing first. Batches are grouped by what tests them and how they roll back.

**Batch R: renderer warm-up (client view; proven by lane B's `warmvariants` flows; rolls back alone)**

1. **Warm-up gaps: glass cracks and sun shafts.** Files: packages/client/src/game/glassVisuals.ts, skyEffects.ts,
   view.ts (`prewarm`), and the two entries of `WARM_ALLOWED_FOR_NOW` in e2e/run.mjs:13762-13765. First failing
   test: delete the two allow-list entries; `E2E_ONLY=warmvariants,warmvariants2` then fails on the two families.
   Risks: view.ts is shared and busy (merge main first, tell lane B the lines); the cloud-plugin variant "without
   the level array" must be the one warmed, or the flow still fails; the warm draws stay out of sight (no new
   bright moment; run the flashing flow that holds the glass moment); gate time grows (measure it).

**Batch S: shared simulation (unit tests in packages/shared; full unit suite; rolls back as shared commits)**

2. **E02 (P0), rule firing counted before its IF.** File: packages/shared/src/sim/scenario.ts (1042-1048), a new
   test beside the scenario tests. First failing test: a match-start rule adds 1 to a variable 31 times; a
   once-only rule on "variable is 31" must complete (today 0 for N = 31 and 32). Risks: a rule loop must still be
   held to 30 a second (count successful firings, and keep a separate bound on evaluations); warning text changes;
   shipped maps with logic replay identically (all-maps unit test).
3. **S02 (P1), owed movement across a life.** File: packages/shared/src/sim/match.ts (`kill` 8178, `spawn` 8583),
   test in packages/shared/test. First failing test: far bot at an owed tick, kill, respawn, one full-detail
   forward input: distance equals one tick's. Risks: match.ts is in BT04's branch, so build on it or wait for its
   landing; vehicles carry their own `moveOwed` (7155): look, don't assume.

**Batch E: lane A's e2e flows (e2e/run.mjs only; proven by the flows; rolls back with no game effect)**

4. **CI02 arsenal.** run.mjs:16717, 16940, 16992 and the melee check at 16972. First failing "test": a negative
   control in the flow (place the bot out of reach: the check must fail on placement, not on "health lost 0").
   Risks: today's melee shape may be a game fault (a punch registered, the bot in front untouched): if the new
   print shows the strike's ray missing a body it should hit, it becomes a match fix in batch S, not a test fix.
5. **CI02 classes sentry by ID, and dodgeroll diagnostics.** run.mjs:17398-17414 and 27915-27940. First failing
   control: a built mount with its node renamed fails the ID check. Risks: none to the game; lane B edits other
   flows in the same file (the train's e2e merge handles additions on both sides).

**Batch A: client audio (unit tests in packages/client; rolls back alone)**

6. **AU01 (P1, unowned).** File: packages/client/src/game/sessionAudio.ts (`remoteSteps`, 564-588), its test.
   First failing test: GPT's table (a remote pose airborne, and on a zipline, moved 2.4 m in twelve steps: no
   footstep, no caption; walking still steps). Risks: `RemotePose` must carry a grounded flag (GPT says the
   interpolated pose has it: check before claiming); a one-frame grounded flicker on stairs must not mute steps;
   needs a claim line and a word to lane B, who proposed these and never claimed them.

**Batch B: bots (bot scorecard and clumpPerf; rolls back alone; behaviour changes)**

7. **S01 (P1), dead bots against the think cap.** File: packages/shared/src/sim/match.ts (`runBots`, about
   3040-3155), tests beside bigMatch. First failing test: 96 bots, 36 dead: zero dead decisions charged to the
   cap, claim release and respawn unchanged. Risks: outcomes change (more live thinks per tick): scorecard and
   seeds 41-45 before and after, clumpPerf ratio (lane B's paired gate, x1.13); after BT04 and S02 (same file).

**Batch M: MapMaker validation and notes (client and shared map tests; rolls back alone)**

8. **E05 (P2) with C05's note.** Files: packages/shared/src/map/validateScenario.ts (55-70, 224-226),
   packages/client/src/editor/logicPanel.ts (the "any" option), tests; README.md:10 or docs/CONTENT_PIPELINE.md
   for the Node 22 note. First failing test: a one-button map with an "any" `button_pressed` rule gives neither
   `logic.target_missing` nor `button.unused`. Risks: warnings for truly broken named targets must stay; no map
   format change (validation output only).

**Next after these:** the perf mapmaker median-of-10 (its own small CI batch), the retained acceptance tests for the
A2 group and LR02 (tests only), hostcontrols' empty read, L02's markers. **N05 is the largest open reliability
item that cannot start:** it needs a hub hold and the owner's go.

## 4. Mis-owned, duplicated or contradictory between lanes

1. **AU01-AU05, FX01-FX02, GV01-GV02 have no owner.** FINDINGS says "B proposed, unclaimed"; lane A's QUEUE says
   "proposed lane B; to be triaged with audit IDs by their owners"; notes-b mentions none of the AU or FX IDs.
   Four days without a claim. FX and GV sit in lane B's areas; audio is in neither lane's list, so AU can go to
   lane A with one line.
2. **E07 is queued for lane A but its files are lane B's** (tools/perf probes; perf measurement is lane B's).
   Either lane B takes it, or says lane A may edit those seven scripts.
3. **L02:** lane B measured L01-L04; GPT says lane A can instrument the step that releases input. No claim on
   either side.
4. **CI02 teammate pings (splitscreen4):** GPT's row gives lane A "bisect" on a flow lane B owns and has already
   instrumented (PINGDIAG). Nothing for lane A to build; the next failing trace goes to lane B's lead.
5. **S01-S03 hide behind S04.** FINDINGS' row "S01-S04" describes only S04's fix; S01 and S02 are open on main
   with an owner (lane A, QUEUE of 15 Dec) and no branch, and S03 is in a server tool.
6. **CI04 stair:** lane B asked lane A to look at a "45 degree stair"; lane A found the tiles are
   `industrial.pipe_rack` (review request CI04-stair). MASTER's "Checks for the leads" row still says "stair
   handoff · A · MapMaker piece". One answer from lane B closes it.
7. **CI06 release concurrency:** lane B asked for a release group per check branch and lane A built it; GPT's row
   "CI06 · publisher change" says "keep shared mutations serialized until safe overlap is demonstrated" and asks
   for tests of simultaneous publishes, the same SHA, interrupted uploads and prune refusals. The branch is green
   with the per-branch group in it: the lead should decide before it goes on Ready.
8. **CI05 hubGo:** GPT: the candidate "accepts adjacent UTC dates. That can extend a one-day go"; it asks for the
   exact window, midnight, changed files and revocation tests, and a recheck at landing on manual and automatic
   paths. Lane A's own request notes Autoland does not re-ask the rule. Same branch, same decision.
9. **The CI05 hold on `wip/fixes-20261217` covers three commits, one of which touches the server.** 953792f56
   (HC04, client matchHost.ts and a test) and 412cb6fa9 (LD05, client firstLaunch.ts and graphicsSettings.ts)
   change nothing under packages/server or infra; only 38f627f48 (hub process test) does. GPT's handoff says "keep
   HC04 separate and held", so this is a question for a GPT review request (the S04 precedent: a clean rebuild
   without the held commit), not something to act on.
10. **Phase 3's "slow Jasper clump ticks beyond S04"** has no owner: lane A did S04, lane B owns the clumpPerf gate.
11. No duplicate build found between the lanes in the areas read: session.ts (N09-R line 3364 against lane B's
    shader recorder near 1010) and docs/FLAKES.md are known and noted on both sides.

## 5. Where GPT's list differs from main today

1. **Main.** MASTER's header and "Release and main" row say main is `65c773985`. Main is `ee2c2e276` since 23:04 UTC:
   train 224555 landed `wip/fix-mr06-equal-time` (48c8af429; localMaps.ts and mapRecovery.test.ts only).
2. **MR06 equal-time fix.** Stale: MASTER "Map recovery" row ("Revision check 638a57c01 · in progress"), "Lane B
   save priority"/"MR06 recovery risk" ("B core-feel · 638a57c01 · in progress"), the "Continuity, recovery and
   input" row ("Fix in checks"), and FINDINGS' MR06 row ("Verify on main"). Its check (run 50541418653) is green and
   the fix is on main. Lane B's item; the retest GPT asks for can now run on main.
3. **CI tooling.** MASTER "Lane A" row: "CI tooling queued (run 50541485473)". The run completed green at 23:06 UTC
   on df8659e72.
4. **BT04's check.** FINDINGS BT04 row ("02477a68e awaits a matching check") and MASTER's pipeline ("BT04 lacks a
   matching check"): the branch is now 9276f4ebf with check run 50548323010 queued since 22:32 UTC.
5. **Classes sentry timeout.** FINDINGS, QA48 "212611 update": "L16716 still swallows timeout". On main the timeout
   is its own reported check (e2e/run.mjs:17388-17390). MASTER's "Checks for the leads" row already says so; the
   QA48 line is the stale one. The drawn-node question it also raises is still open.
6. **Hosted joins.** MASTER "CI02/03/04 · A": "The 20-second silence hypothesis needs the host reason and load
   timing". The code has not matched that hypothesis since 2026-11-20 (section 6): a friend still loading gets
   60 s, not 20.
7. **Feature readiness check 1** ("every open P0 has an owner and a branch", both lanes "yes"): E02 is P0 in AUDIT
   and in STATUS's requalification table, has an owner (lane A) and no branch since 15 Dec. Either it is
   re-rated, or check 1 is "no" for lane A until it has a branch.
8. **S01-S04 row** (FINDINGS "Simulation, multiplayer and tools"): reads as one item in hand; only S04 landed
   (7a6df0c22). S01 and S02 are open in match.ts (section 2).
9. **"E02, E05, E07, C05 · A queued":** true and unchanged on main; no commit names any of them.
10. **Ready to land.** MASTER: "One unheld Ready entry for B's Sky Islands and hull fix" (c83f9721b): still not on
    main; lane A now has a green unlisted branch as well (item 3), and `check/fix-colourvision-redraw` was pushed
    again at 23:08 UTC (dd630dd76, queued).
11. **Not checked:** MASTER's public client line (homepage serving 13707ca) and anything about the deployed hub.

## 6. Hosted joins: has the new diagnostic caught a failure, and what about the 20 s hypothesis

**No failure has been captured yet.** The diagnostics (a911838d1: `joinOutcome` printing the menu's reason, where
the page stood, and the friend's and host's last warnings) first ran in CI on its own check at 17:59 UTC and
reached main at 21:17 UTC (65c773985). Since then five CI runs carried them and ran e2e:

| Run | Branch, sha | Result | The seven join flows (hostgame, party, lobby, community, handoff, hostcontrols, chathost) |
|---|---|---|---|
| 50520598241 | check/fixes-20261219-flakes a911838d1 | green | 7 of 7 passed first try |
| 50535967413 | check/train-20261219-202542 b6ef1e171 | green | 7 of 7 |
| 50541485473 | check/ci-tooling-20261219 df8659e72 | green | 7 of 7 (arsenal flaky in shard 13) |
| 50541418653 | check/fix-mr06-equal-time 638a57c01 | green | 7 of 7 |
| 50541356970 | check/fix-r03-star-draw d32d05414 | **red**, shard 16 only: lane B's `warmvariants` star check, then flashingSplit4 and charactermanager cut off by the job's deadline | 7 of 7 |

35 join-flow runs, 35 first-attempt passes; no "the host said", "the page said", "not in play after" or
"Disconnected:" line in any of the 80 e2e job logs read. Main's own run on 65c773985 (50540896126) and train 224555
(50549702438) ran no e2e shards (code already green, and a two-file change). Still queued with the diagnostics:
50548323010 (BT04), 50549628916 (N09-R), 50545821727 (medkit-held), 50551904257 (colourvision), 50551486823 (main).
At the week's rate (about 12 join failures in four days) the first capture should come within a day or two.

**What the code says about the hypothesis, before any failure arrives.** QUEUE's wording ("the host closes a friend
silent for 20 s (FRIEND_SILENT_MS), and a friend's page loading a map on a slow machine can be silent that long")
does not match matchHost.ts on main:

- matchHost.ts:235-251: `FRIEND_SILENT_MS` is 20 s, but `silentLimit` gives a friend who has not yet sent `ready`
  (`loaded` false) **60 s** (`FRIEND_LOADING_SILENT_MS`), and a loaded friend whose connection the page saw up in
  the last 6 s **60 s** as well (`FRIEND_STALLED_SILENT_MS`). The 20 s limit applies only to a loaded friend with
  no fresh `linkUp`. Both longer limits came in on 2026-11-20 (0933aa450, `git log -S`).
- So a host closing a *loading* friend needs 60 s of silence, and the host would say so: "closing X's link: silent
  N s (loading)" (matchHost.ts:563), which `joinOutcome` now prints as "the host said".
- There is a second 20 s clock on the friend's side: hostSilence.ts:2 `HOST_SILENT_MS`, used at peerLink.ts:368.
  A friend that hears nothing from the host for 20 s (60 s if it sees the connection up) calls `hostLost('silent')`,
  and that is the code path that produces the exact text CI showed, "lost the connection to the host"
  (peerLink.ts:377), with the page warning "the host's link went (silent)". The friend resets its own clock after
  a stall of its own page (peerLink.ts, about 364). Not checked: what the host sends a friend, and how soon, while
  the host's own page is busy on a slow runner.
- Which side closed first is therefore the open question, and the diagnostic answers it on the next failure: "the
  host said: closing … silent N s (loading)" points at the host's 60 s limit (or at `loaded` set too early);
  "the page said: the host's link went (silent)" with no host line points at the friend's 20 s `HOST_SILENT_MS`
  while the CI host page is busy; "(closed)" or neither points at the link or the broker.

Nothing here is proven; it narrows what to look for. No change to either timeout is proposed (GPT: "preserve the
existing timeout and hub holds"). If the friend's side is the cause, the fix is client-only (peerLink.ts,
hostSilence.ts); if it reaches packages/server's own `silentLimitMs`, the hub rule applies.

## 7. Not done, not verified

- No unit test, build or browser flow was run; every "open" above rests on reading main's code at the cited lines.
- Not verified: FX01-02, GV01-02, AU02-05, S03's details, N06/N10 in code, the A2 group's acceptance cases, WK/AS
  verification lists, the bot-chase report, the stair-side corner seam and "partial build downloads" from PLAN's
  "Bugs and test gaps" (not looked at), whether the fireteams and optics flakes recurred after their fixes, the
  public client and hub revisions.
- GPT's reports not read in full: BENCHMARKS, the M1 files, PHASE2-*, PHASE3-* details, PHASE4-SPLIT, CONTROLLERS,
  DISPLAY, HUD, GRAPHICS-RECOVERY, MAP-RECOVERY (lane B's areas), CREATOR-CAPACITY, COMMUNITY-DISCOVERY. Lane B's
  HANDOFF and QUEUE were searched for "For lane A" and for IDs, not read end to end.
- docs/FLAKES.md on main is the 17:13 UTC table; counts above are from it, plus the one arsenal flake seen in today's
  logs.
