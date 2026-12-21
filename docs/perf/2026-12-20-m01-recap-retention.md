# M01 · Old match scenes held by a lazy chunk's stylesheet listener (2026-12-20, lane B perf)

> **Setup unverified (lead, 13:00 UTC 20 Dec; GPT MASTER f47a1cde5, "correct the workload").** Every memory and worker figure in this doc (M01, M01c, M01d: heap, WebAssembly, array buffers, colliders, workers) came from a probe whose page setup failed (`process is not defined` in its init script), so the bots, their skill and the teams were the menu's defaults, not the 15 live bots stated, and advancing ticks were not recorded. Quote none of them as proven until the M01-W rerun (probe2: settings as arguments, page errors fatal, roster, skill, ticks and worker roles recorded) replaces them. Retention findings (which objects held an old scene, by heap path) are unaffected in kind but are re-measured there too.

Owner direction 19 Dec 23:44 UTC through GPT's MASTER ("Lane B Phase 4 follow-up"); GPT's finding in
`docs/audits/gpt/PHASE4-ENDURANCE.md` on `wip/gpt-engine-audit` ("M01 · A death recap stylesheet listener retained the
disposed Office scene", d6d5677b5). Branch `wip/fix-m01-recap-retention`. GPT keeps the independent verification.

## Result

> **Setup unverified:** the figures in this section are from the probe whose setup failed (see the note at the top); the M01-W rerun replaces them.

- **Cause, reproduced on main ee2c2e276.** Vite's preload helper (the bundle's `__vitePreload`) adds a chunk's stylesheet
  to the page head as a `<link>` with `load` and `error` listeners that it never removes. The `error` listener's scope
  holds the loader the helper was given. The death recap's loader, `() => import('./deathRecap.ts')`, was written
  inside `GameSession.showRecap`, so it shared that method's closure context, which holds `this`. The first session to
  show a recap stayed reachable from the page's head for the rest of the page's life, and with it its view and its
  disposed scene. Later recaps find the link already there and add no listener, so one session is held per stylesheet.
- **Same mechanism, two more chunks:** the pause menu's Loadout… panel (`gunsmithPanel`, warmed by `drawLoadoutLink`
  whenever the pause menu shows a gun with attachments, loaded by `openLoadout`) and the practice range's weapon picker
  (`rangePicker`). Both are loaded from session methods and carry their own stylesheet. The Loadout panel holds its
  session too (measured below); the range picker is the same code shape and is fixed the same way, but was not
  measured on its own.
- **Fix:** `packages/client/src/game/lazyChunks.ts` makes the three loaders at module level, and `session.ts` calls them
  (5 call sites, one import line). The helper's listeners now close over that module only. What loads, and when, is
  unchanged, and nothing changes in the build (no Vite config). Each call calls `import()` again (no cached promise),
  so a failed load is retried on the next call, as before.
- **Measured (production build, one tab, two forced collections per check, at +5 s and +30 s at Home):** every
  survivor on main is gone with the fix; at Home after 5 and 8 visits the page heap is 103 and 112 MiB smaller.

| Series (one tab) | main ee2c2e276: survivors at the last check | fix: survivors | Heap at Home after the last visit, main → fix |
|---|---|---|---|
| 5 visits: Maple Court; Loadout on Sand Gate; Glasswork Office; recap on Maple Court; recap on Glasswork Office | visits 2 (Loadout) and 4 (first recap) | none | 306.9 → 204.0 MiB |
| 8 visits: recap Sand Gate; Loadout Maple Court; recap Office; Sand Gate; recap Maple Court; Loadout Office; recap Sand Gate; Maple Court | visits 1 (first recap) and 2 (first Loadout) | none | 328.2 → 216.4 MiB |
| 3 visits, the first recap stylesheet request refused: recap, recap, recap (Sand Gate, Sand Gate, Maple Court) | visit 1 (the failed load's session; main-fail.json, 2 visits) | none | n/a → 183.8 MiB |

In every check of every run: workers 0 (Playwright's worker list), the strong control kept, the weak control cleared.
Each held visit was held at +5 s and at +30 s and at every later check; no visit was held on the fix at any check.

## Reproduction (failing case first)

Probe `2026-12-20-m01-recap-retention/probe.mjs.txt` (run as `probe.mjs <repo> <port> <out.json>`, `SEQ`, `OUTDIR`,
`HEAP=1`, `RECAP_FAIL=1`, `SHOTS`). Fresh Chromium 1243 (SwiftShader), 960 × 540, `?test=1&vote=0`, one tab, every visit
from the menu (Custom match → Start match; the front end's live setup picks the map), 3 easy bots, TDM, bots' brains
off once in play. Each visit's scene and view: a `WeakRef` and a tag object (`M01SceneTag`) on the scene. A recap: the
player downed by a bot through the sim, the recap waited for with its rows, then back in play. A Loadout visit:
`__cs.loadout(heldWeapon)`, the panel's stylesheet link waited for. Home: Leave match, then two frames and two
`HeapProfiler.collectGarbage`, at +5 s and +30 s. The page's heap is CDP `Runtime.getHeapUsage` (used size).

On main ee2c2e276 (main-run1.json): visit 1 (no recap) collected; visit 2 (first recap, shown styled) held at +5 s and
+30 s; visit 3 (second recap, the stylesheet already loaded) collected while 2 stayed; visit 4 (no recap) 2 still held.
The heap snapshot's shortest path to the held tag:

```
Window → HTMLDocument → ScopedStyleResolver → CSSStyleSheet → <link rel="stylesheet" … deathRecap-….css>
→ EventTargetData → RegisteredEventListener → V8EventListener .context → 3 contexts .previous
→ (context e: the helper's loader) .context → (context this: showRecap's) → session .view → view .scene → tag
```

The Loadout visit's path is the same up to `context this`, then `session .ammoBoxes → .scene` (main-run2.json,
paths-main-run2.txt). This is GPT's path.

## Regression coverage

- **e2e flow `sceneretention`** (e2e/run.mjs): one tab, a match with a recap, a match loading the Loadout panel, a match
  with a recap again (stylesheet cached); then a fresh page whose first recap stylesheet request fails, and a next match
  whose recap shows. At Home after each match, with forced collections and up to 8 s of delays: no old scene or view, no
  worker, controls kept/cleared. A survivor fails the flow with its retaining paths in the log and artifacts. On main's
  build it fails ("after 1: [1]; after 2: [1,2]; after 3: [1,2]"; failed-load page "after 1: [1]"); on the fix it passes
  in 186 s. Mapped from session.ts (every flow), deathRecap.ts/.css and lazyChunks.ts.
- **Unit test `packages/client/test/lazyChunks.test.ts`:** no file under `packages/client/src/game/` writes a runtime
  `import()` of a module that imports a stylesheet itself; lazyChunks.ts loads exactly the three. Fails on main (5 sites
  in session.ts), passes with the fix.

## Sweep: dynamic imports whose chunk carries a stylesheet (whole client, from the fix's bundle)

`2026-12-20-m01-recap-retention/sweep.py.txt` lists every preload call whose dependency list has a `.css` file.

| Import | Made in | Holds | Status |
|---|---|---|---|
| deathRecap | session (`showRecap`) | a match session | **fixed** (lazyChunks.ts) |
| gunsmithPanel | session (`drawLoadoutLink`, `openLoadout`) | a match session | **fixed**, measured |
| rangePicker | session (`wireRangePicker`, the bracket keys) | a match session | **fixed**, not measured alone |
| vendor, index stylesheets (in many chunks' lists) | everywhere | nothing: both are in index.html from the start, so the helper finds them and adds no listener | no change |
| matchCode (and its stylesheet) | main.ts, a module-level loader (`matchCode ??=`) | this module | no change |
| armory (armory and gunsmithPanel stylesheets) | front end, `frontEnd.ts:1226` (the Armory screen) | the front end (page-lived) and that call's scope: the first Armory screen element | not a match; not fixed; unverified (lane A's file, like M01b) |
| editorApp (its stylesheet) | main.ts `openEditorNow` | the app (page-lived) and the first editor open's arguments | not a match; not fixed; unverified |

The guard test covers `game/` (match code). The two front-end entries hold page-lived objects and at most one screen's
or call's scope; they are listed for GPT and lane A, not measured here.

## Recap behaviour (no change but the leak)

- First recap, before and after: styled, same picture (`recap-first-main.png`, `recap-first-fix.png`); damage to shown
  1.8 s on main and 2.0 s on the fix (one sample each at SwiftShader's ~2 frames a second; the second recap 1.4 and
  1.5 s): within a frame or so, the same `import()` path.
- Repeat recaps: styled, on the same and other maps (every recap in the series).
- **A failed stylesheet load (limit that predates this change):** that match's recap doesn't show (the helper rejects
  the import when a stylesheet fails); the next recap, in the next match, shows **unstyled**, on main and on the fix
  alike, because Vite's helper remembers each stylesheet URL it has asked for and never asks again, and the failed link
  stays in the head. With the fix, the failed match's session is released too (fix-fail.json; on main it stays,
  main-fail.json).
- **Smallest remedy, not included:** after a rejected load, the loader would replace the failed `<link>` (no `sheet`)
  with a fresh one and import again. About a dozen lines in lazyChunks.ts plus an e2e assertion (`position` not
  `static` on the retry), but it depends on the helper's internal memo and on recognising its link, so it fights the
  helper. Filed in QUEUE under M01 for GPT.

## M01-css-retry: the next recap styled after a failed load (2026-12-20, the core-feel session)

Branch `wip/fix-m01-css-retry`, stacked on this one (108808203); the lead's go 03:10 UTC. The "smallest remedy" above,
built without leaning on the helper's memo:

- **Failing first** (89c96fbbd, `sceneretention`'s failed-load case): the next match's recap must be styled, with one
  recap stylesheet link that has rules. On 108808203 it showed `position: static`. (A refused `<link>` in Chrome still
  has an empty `sheet`, so the check counts rules.)
- **Fix** (89c1638a8): `game/styleRetry.ts`, one capture-phase `error` listener on the document, added once when
  lazyChunks.ts loads and the same function for the page's life, records failed `rel=stylesheet` links (links only;
  each dropped when swapped or once out of the page). The three loaders, when a link is recorded, swap it for a fresh
  one at the same address (crossorigin, nonce) and `import()` once it loads or fails, or after 4 s at most
  (`STYLE_RETRY_WAIT_MS`: a stalled fetch must not hold the panel; past it the panel opens and the link, still in the
  page, styles it when it lands). Two loads at once share one link. With nothing recorded `import()` runs at once, as
  before. Unit tests: `styleRetry.test.ts` (7).
- **Real page** (the same probe, a production build of 89c1638a8, Chromium 1243, another container): `sceneretention`, `pingrecap`,
  `practicerange` and `armory` pass. The series beside this branch's:

| Series (one tab) | survivors, this branch → retry | Heap at Home after the last visit, this branch → retry | Recaps |
|---|---|---|---|
| 5 visits (as above) | none → none | 204.0 → 199.7 MiB | styled → styled |
| 8 visits (as above) | none → none | 216.4 → 223.0 MiB | styled → styled |
| 3 visits, the first recap stylesheet refused | none → none | 183.8 → 175.5 MiB | visits 2 and 3 `static` → **`absolute` (styled)** |

Workers 0, no page errors, controls as expected, in every check. At Home in the failed-load series: one recap
stylesheet link either way; this branch keeps the helper's `load` and `error` listeners on the failed link, the retry
replaced it and leaves none on the fresh one. The heap differences (−4.3, +6.6, −8.3 MiB) are one run each, in another container than this
branch's runs: not attributed, and no spread measured. After the third visit of the 8-visit run the heap grows about 4.4
MiB a visit (this branch: 3.6; Limits, below). JSON: `retry-s5.json`, `retry-s8.json`, `retry-fail.json`.

### GPT's review: each load waits for its own stylesheet only (2026-12-20)

GPT's review: a load waited for every swap in flight, so one panel's stalled retry held another panel back up to 4 s.
- **Failing first** (e1ec22d22, `styleRetry.test.ts`): a stalled retry of one panel doesn't hold another; with both
  failed, each waits only for its own; a link it can't place (`index-*.css`, `deathRecapExtra-*.css`) is swapped but
  waited on by no load. All three failed on 89c1638a8.
- **Fix** (59450d87d): each loader names its chunk (`afterStyles('deathRecap' | 'rangePicker' | 'gunsmithPanel', …)`;
  a `lazyChunks.test.ts` case holds each name to its module's file name). A link is the chunk's own when its file is
  `<chunk>-<hash>.css` (Vite's name for a chunk's stylesheet; `ownSheet`). Every recorded link is still swapped; any
  other (the page's own index or vendor sheet, a name it can't tell) is waited on by none.
- **Real page** (13114beb9, `sceneretention`'s third run "a hung stylesheet retry"; production build, Chromium 1243): the
  recap's stylesheet refused, then its retry left hanging; the Loadout… panel asked for meanwhile has its stylesheet
  (13 rules) 698 and 849 ms later (two runs), the recap still waiting; the recap shows when its 4 s wait ends (4233 ms), styled once the
  hung answer comes; back in play the panel's slots compute `display: grid`; one recap link, with its rules; no scene or
  view held at Home, no workers, no page errors. The same flow with the old wait (every swap) fails: the panel's
  stylesheet came 4132 ms after the recap's ask, behind its wait.

## Limits

- One renderer (SwiftShader, headless Chromium 1243), one machine, two to eight visits per tab; GPT's endurance runs
  (12–14 visits, 15 bots) are not repeated here. Timings are not device timings.
- The heap at Home still grows on the fix, about 3.6 MiB a visit after the third in the 8-visit run (198.6 → 216.4 MiB;
  main 302.1 → 328.2, about 5.2 MiB a visit with its two sessions held from the start). Nothing in these runs
  attributes it; first-use caches of maps and chunks are likely but not shown.
- The range picker's retention is inferred from the code shape and the shared mechanism, not measured alone.
- GPT's workers and setup-screen (M01b) results are unchanged by this branch and were only re-observed (workers 0).

## Revisions

- main ee2c2e276: reproduction (build copied as `dist-main-ee2c2e276`).
- `wip/fix-m01-recap-retention`: b0a432549 (flow, failing first), 88381febc (fix and unit test), 48c4b7494 (the flow's
  failed-load path as a next-match retry). The fix series ran on the build of 48c4b7494.
- Trial merge with `wip/perf-shader-names` e1b553284 and lane A's N09-R `wip/fixes-20261220-net` e25f275f9: no
  conflict in any file; typecheck passes; lazyChunks, shaderNames and slotHandedOn tests pass (27).

## Integrated run on main (GPT's MASTER 03:28 UTC, 20 Dec): M01 alone, then with M01c

> **Setup unverified:** the figures in this section are from the probe whose setup failed (see the note at the top); the M01-W rerun replaces them.

Production builds of main 280252986 (M01 landed) and of `wip/fix-m01c-held-hooks` 15d594e3a (M01c, on that main);
the same probe (`probe.mjs.txt`, driver `integrated.sh.txt`), Chromium 1243 SwiftShader, 960 × 540, `?test=1&vote=0`,
one tab per series, Home checks after two frames and two forced collections at +5 s and +30 s. Data in `integrated/`.

| Series | Visits | M01 alone: held at the last check | M01c: held | Home heap, first → last (M01 / M01c, MiB) |
|---|---|---|---|---|
| A: none, first recap, cached recap, Loadout, Practice range (picker left open), none; key card on (`keycard=1`) | 6 | visits 1 (key card) and 5 (range picker) | none | 199.4 → 323.6 / 132.1 → 174.8 |
| F: the first recap stylesheet refused, then recap, recap (Sand Gate, Sand Gate, Maple Court) | 3 | none | none | 129.8 → 192.6 / 126.3 → 188.5 |
| R12: GPT's 12 returns, Maple Court, 1 human + 15 live bots, 30 s in play | 12 | none | none | 143.8 → 173.0 / 139.9 → 171.4 |
| A14: GPT's 14 alternating, Maple Court and Glasswork Office, same | 14 | none | none | 136.0 → 189.5 / 134.6 → 189.9 |

Every check of both builds: workers 0 (in play 1), the strong control kept, the weak control cleared. Recaps: styled on
first and repeat visits; after the refused stylesheet the next recaps are drawn unstyled on both builds (the known limit,
`wip/fix-m01-css-retry`). The range picker was shown held on main (M01 alone) through its controller listener and the
test reader, and released with M01c; GPT's runs, which don't turn the key card on or open the picker, would not see
either.

**The Home heap growth, attributed (M01c build, A14, snapshots after visits 3 and 14):** it is not a retained scene. The
largest growth: +58 MB of array-buffer data (130 buffers), +16,000 `PA` (physics colliders), +15,000 `SC` and `RI` (their
shapes), plus DevTools' own network records (`NetworkResourcesData`, `XHRReplayData`: the inspector's, not the game's).
The colliders' path: `__simWake.reset` (the chunk's scope) → propShotMeshes.ts `listeners` → a session's `attachPropShots`
listener → that session's prediction physics (`.world`, `.controller`) → its colliders. Cause: session.ts sets
`this.detachShots = attachPropShots(physics, map)` and never calls it when the session closes (matchHost.ts does), so each
match's client physics world stays for the page's life. Proposed as M01d (a failing case first). The array buffers are
likely that world's Rapier memory; the heap tool can't name an array buffer's holder, so this is not shown.

## M01d: each match's prediction physics world kept for the page's life (fixed on `wip/fix-m01d-physics-release`)

> **Setup unverified:** the figures in this section are from the probe whose setup failed (see the note at the top); the M01-W rerun replaces them.

**Cause.** session.ts attached its prediction `PhysicsWorld` to propShotMeshes.ts' watchers (`attachPropShots`) and
called the detach only when the next map came, never on close; the watcher (a module-level `Set`) kept every match's
physics, its ~1,700 colliders, its character controller and its Rapier world. Heap path (M01c build, 14 alternating):
`__simWake.reset` (the chunk's scope) → `listeners` → the session's listener → `.world` / `.controller` → colliders.
Rapier's own memory (WebAssembly) was the array-buffer growth GPT's Home trend picked up.

**Fix.** (a) The detach at the start of close (once; nothing to do before a map loaded). (b) The prediction world freed
last and once: at close a turn after the last frame (`setTimeout` 0), after FortsClient's colliders are removed; on a
second welcome (a server's next map) after your player, the couch seats and the map's states were made on the new one.
Guards that keep anything from reading a freed world: `frame()` and `onMessage` return once closed, the session's timers
check `closed` or go through `exit()`, its listeners go with the abort signal. No holder keeps the world past close by
design (checked: LocalPlayer, couch seats' LocalPlayers, ScenarioState, MountState, CoverState, AmmoBoxState, IceBlocks,
FortsClient, VehiclePrediction).

**Tests, failing first.** sceneretention: a WeakRef on each visit's prediction world and the watcher count
(`__propShotListeners`): on M01c every match's world held at Home ([1], [1,2], [1,2,3]; watchers 1, 2, 3); with (a)
none, watchers 0. A fourth part: a second welcome over the live match (recorded as the worker delivers it, played
again) and a match left from inside a frame with a message given to it after: on (a) the old worlds not freed
(`oldFreed` false, `freed` false); with (b) freed, play going on, nothing thrown, no page errors. Flows using the holders,
locally on the (b) build: splitscreen, forts, vault pass; arsenal and vehicles fail the same checks on main's build here
(local environment), no page errors anywhere.

**Before and after, the same controls** (owner's request): one tab, production builds, Chromium 1243 SwiftShader,
960 × 540, `?test=1&vote=0`; 14 matches alternating Maple Court and Glasswork Office from the menu, 1 human and 15
live bots, 30 s in play; at Home two frames and two forced collections per check, checks at +5 s and +30 s (the late one
in the table); a strong control kept and a weak control cleared at every check; WebAssembly memory as the summed
`byteLength` of every instantiated module's exported memory, JS heap as CDP `Runtime.getHeapUsage`. Data in `m01d/`.

| Build | Matches | Bots | Collections per check | Old scenes held | Workers at Home | WebAssembly MiB (visit 1 → 3 → 14) | JS heap MiB at Home (visit 1 → 3 → 14) |
|---|---|---|---|---|---|---|---|
| M01c (main 280252986 + M01c) | 14 | 15 | 2 | none | 0 | 9.4 → 20.5 → 78.2 | 141.7 → 165.2 → 194.0 |
| M01d (a), detach only | 14 | 15 | 2 | none | 0 | 9.7 → 9.9 → 9.9 | 134.4 → 154.7 → 178.2 |
| M01d (b), detach and free | 14 | 15 | 2 | none | 0 | 10.0 → 10.0 → 10.0 | 142.8 → 168.6 → 180.2 |

WebAssembly: +5.3 MiB a match before, flat after; (a) alone already stops it (Rapier's `FinalizationRegistry` frees a
world once nothing holds its wrapper), (b) makes it certain rather than up to the collector. JS heap, visits 3 → 14:
+28.8 MiB before (2.6 a visit), +11.6 MiB with (b) (1.05 a visit, flattening: 178.3, 178.6, 179.8, 180.2, 180.2 over
the last five). **What is left is the test harness's, not the game's:** the (b) build's heap diff between visits 3 and 14
has no growing game object; the growth is DevTools' own records (`blink::NetworkResourcesData::ResourceData` +4,115,
`XHRReplayData` +1,500, the Network domain Playwright keeps on) and objects held by DevTools' console global handles.
A player's page has neither. One machine, one renderer; GPT's own 12- and 14-return runs are its independent check.

### M01d on 786f7fd91 (the listener counter only in test mode, GPT review): local proofs again (20 Dec, 13:30 UTC)
`pnpm prepush` passed on 786f7fd91 (origin/main 0336accaa merged). Built from it, one browser at a time: `sceneretention` PASS (358 s; every
case, including the second welcome `oldFreed` and the match left mid-frame `{"freed":true,"threw":null}`, physics let go and
prop-shot watchers 0/0 at Home, no worker at Home, controls kept/cleared, no page errors); `splitscreen` PASS (138 s), `forts` PASS (66 s),
`vault` PASS (29 s). The 14-match WebAssembly figures above came from 477698216 (code equal but for the test-mode gate) and are
setup unverified; the M01-W series measures 786f7fd91 itself.

## M01-W: the workload corrected (20 Dec, 13:05–17:05 UTC; GPT MASTER f47a1cde5, "correct the workload" and "M01c / CI02")
**What was wrong.** The earlier probe's init script read Node's `process.env` in the page, threw (`process is not defined`) before it saved
the setup, and the later setup changed only the map: every earlier series played the menu's default bots, skill and teams, and no
run recorded ticks. Those figures are marked "setup unverified" above and are replaced by this section.

**The corrected probe** (`m01w/probe2.mjs.txt`): every setting reaches the page as an argument; the whole setup is set before each visit
(map, Team Deathmatch, 15 bots, normal, teams 8 + 8, score and time fixed, the first-match skill rule off); graphics Low, render scale Sharp,
`govern=0`; any page error stops the run (exit 3; none did). Each visit records the roster and bot skill from the simulation, then GPT's
windows: 30 s warm-up, then 30 s measured (ticks and frames counted in each). At Home: two forced collections at +4.5 s and at +30 s,
a held control kept and an unheld one cleared, workers counted. Every worker is recorded by role (its script), when it was made and
when it was terminated (`window.Worker` wrapped in the page, and Playwright's worker targets). Heap snapshots after visit 3 and the
last visit; the diff between them. One machine (this container, software rendering), one tab, one run per build and series. Data: `m01w/w-*.json`.

| Build | Series | Visits | Roster every visit | Ticks per 30 s measured (min–max) | Workers at Home (+4.5 s / +30 s) | Old scenes or views held | WebAssembly MiB (visit 1 → 3 → last) | JS heap at Home MiB (visit 1 → 3 → last) | Heap growth visit 3 → last |
|---|---|---|---|---|---|---|---|---|---|
| M01 (280252986) | 12 Maple Court | 12 | 1 human + 15 normal bots, 8 v 8 | 1822–1863 | 0 / 0 | 0 | 9.8 → 21.1 → 73.6 | 111.8 → 113.5 → 130.9 | 17.4 MiB (1.93 a visit) |
| M01 (280252986) | 14 alternating Maple Court / Glasswork Office | 14 | 1 human + 15 normal bots, 8 v 8 | 1822–1860 | 0 / 0 | 0 | 9.7 → 20.4 → 78.4 | 112.4 → 123.4 → 143 | 19.6 MiB (1.78 a visit) |
| M01c (bb670e48c integrated) | 12 Maple Court | 12 | 1 human + 15 normal bots, 8 v 8 | 1824–1858 | 0 / 0 | 0 | 9.7 → 21.6 → 74.1 | 112.4 → 113.7 → 130.8 | 17.1 MiB (1.9 a visit) |
| M01c (bb670e48c integrated) | 14 alternating Maple Court / Glasswork Office | 14 | 1 human + 15 normal bots, 8 v 8 | 1827–1882 | 0 / 0 | 0 | 9.8 → 20.8 → 78.4 | 111.1 → 120.7 → 140.4 | 19.7 MiB (1.79 a visit) |
| M01d (786f7fd91) | 12 Maple Court | 12 | 1 human + 15 normal bots, 8 v 8 | 1821–1858 | 0 / 0 | 0 | 9.7 → 9.7 → 9.8 | 110.3 → 111.1 → 115.8 | 4.7 MiB (0.52 a visit) |
| M01d (786f7fd91) | 14 alternating Maple Court / Glasswork Office | 14 | 1 human + 15 normal bots, 8 v 8 | 1822–1861 | 0 / 0 | 0 | 9.6 → 9.9 → 10.1 | 111.3 → 120.4 → 126.2 | 5.8 MiB (0.53 a visit) |

**Reading it.** The setup is now proven on every visit (16 combatants, 15 normal bots, about 61 ticks a second). On the builds without
M01d, WebAssembly memory grows about 5.7 MiB a match (Rapier's world kept by the prop-shot listener), and the JS heap at Home about
1.8–1.9 MiB a match. With M01d (786f7fd91), WebAssembly is flat (9.6–10.1 MiB over 14 matches) and the heap grows about 0.5 MiB a
match, flattening (M01d alternating, last five: 125.7, 126.2, 126.2, 126.3, 126.2). No series held an old scene or view at any check.

**What remains on M01d (heap diff, visit 3 → 14, alternating).** By self size: DevTools' network records (`blink::NetworkResourcesData::ResourceData`
+3,924, 1.11 MB) and `blink::XHRReplayData` (+1,472, 0.25 MB): the browser's record of every request, kept because Playwright drives the page
with its network agent on (the probe also routes one URL). Nothing of the game's own grew: no colliders (`PA`/`SC`/`RI` +0; on M01c +16,016 /
+15,164 / +15,164) and no array buffers (+0; on M01c +57.63 MB, 122 buffers). A run without those records would need a driver without
Playwright's network agent (raw CDP); not done, so the last ~0.5 MiB a match is attributed to the harness by retainer type only.

**The workers ("M01c / CI02": which two).** Two kinds, by role. (1) The match's own `simWorker`: one per visit, made at the start
(lives 99–127 s here), terminated at exit, at Home 0 at both checks on every visit of every build. (2) Every other worker is one blob URL:
Babylon's KTX2 transcoder (`KhronosTextureContainer2` → `AutoReleaseWorkerPool` with `DefaultNumWorkers`, 2 on this machine; built from
`URL.createObjectURL(new Blob([workerContent]))`; each terminated after 1 s idle, workerPool.js `idleTimeElapsedBeforeRelease: 1000`). They
come in pairs while textures decode and belong to the page, not the match (M01 alternating: 97 worker events, 14 `simWorker` and 83
transcoder, each 1–41 s). Two of them were live in play on visits 7 and 12. So CI's "2, 0, 0" at Home (shard 9) and the 2–3 workers in play are
transcoder workers sampled while decodes (textures still arriving just after exit) ran, gone after their idle second: no leak.
The retention flow's single Home sample can catch them; sampling worker roles (as here), or again after 2 s, would tell them apart.

### GPT's M01d checks (by reading main 087009347; browser pending)
- **Split ownership:** every further seat's local player is made from the first's current world (session.ts `makeLocal`: `new LocalPlayer(first.physics)`), after the welcome has replaced it; no seat keeps an older world.
- **Early and double exit:** `exit()` returns at once when closed; before the welcome there is no world to free (`predictWorld` null).
- **Late mesh delivery:** shot meshes stop reaching the world first (the listener detached at the start of close). Covers, ammo boxes, ice, mounts and Forts touch physics only in `apply`/`frame` (message and frame paths, which return once closed); their model loads' `.then` are view-only.
- **World replacement, one gap (M01e):** on a second welcome every map state is made again on the new world except the Forts client (session.ts:3315 makes it only when the new mode is Forts and never disposes the old one). Forts → another mode keeps the old client bound to the old world, which M01d frees a turn later: its next `apply`/`frame` would touch freed Rapier memory. Forts → Forts drops the old one undisposed. Reach: low; a server map change ('travel') and a reconnect each make a new session, so only a second welcome on a live session (the sceneretention replay) reaches it. Fixed on `wip/fix-m01e-forts-rewelcome`, failing case first.

### M01-W case set (GPT's list: first, cached and failed recap, no recap, Loadout, key card, picker closed normally or left open, readers replaced in Practice)
Same probe and setup as the series (1 human + 15 live normal bots, 8 v 8, 30 s warm-up + 30 s measured per visit, two collections at +4.5 s and +30 s), `?keycard=1` where the key card is on. No page errors on any run. Data: `m01w/c-*.json`.

| Build | Case | Visits | Old scenes held at Home (+4.5 s / +30 s, by visit) | Workers at Home | Recap styled | WebAssembly MiB at Home (first → last) |
|---|---|---|---|---|---|---|
| M01 (280252986) | no recap, first recap, cached recap, Loadout, Practice with the picker left open, a second Practice (new readers), no recap; key card on | 7 | 1: [1] / [1] · 2: [1] / [1] · 3: [1] / [1] · 4: [1] / [1] · 5: [1, 5] / [1, 5] · 6: [1, 5, 6] / [1, 5, 6] · 7: [1, 5, 6] / [1, 5, 6] | 0 | absolute | 15.3 → 50.4 |
| M01 (280252986) | Practice with the picker closed by its ✕, then a match; key card on | 2 | 1: [1] / [1] · 2: [1, 2] / [1, 2] | 0 | n/a | 10.6 → 17.8 |
| M01 (280252986) | the first recap stylesheet refused, then recaps on Sand Gate, Sand Gate, Maple Court | 3 | 1: – / – · 2: – / – · 3: – / – | 0 | static | 15.3 → 24.4 |
| M01c | no recap, first recap, cached recap, Loadout, Practice with the picker left open, a second Practice (new readers), no recap; key card on | 7 | 1: – / – · 2: – / – · 3: – / – · 4: – / – · 5: – / – · 6: – / – · 7: – / – | 0 | absolute | 15.3 → 50.1 |
| M01c | Practice with the picker closed by its ✕, then a match; key card on | 2 | 1: – / – · 2: – / – | 0 | n/a | 10.6 → 17.8 |
| M01c | the first recap stylesheet refused, then recaps on Sand Gate, Sand Gate, Maple Court | 3 | 1: – / – · 2: – / – · 3: – / – | 0 | static | 15.3 → 24.3 |
| M01d (786f7fd91) | no recap, first recap, cached recap, Loadout, Practice with the picker left open, a second Practice (new readers), no recap; key card on | 7 | 1: – / – · 2: – / – · 3: – / – · 4: – / – · 5: – / – · 6: – / – · 7: – / – | 0 | absolute | 15.3 → 15.3 |
| M01d (786f7fd91) | Practice with the picker closed by its ✕, then a match; key card on | 2 | 1: – / – · 2: – / – | 0 | n/a | 10.6 → 14.9 |
| M01d (786f7fd91) | the first recap stylesheet refused, then recaps on Sand Gate, Sand Gate, Maple Court | 3 | 1: – / – · 2: – / – · 3: – / – | 0 | static | 15.3 → 15.3 |

**Reading it.** On M01 the key card's reader (`__keyCard`) holds every match it was set in for the page's life (visit 1 onward), and the picker left open holds each Practice visit (5, 6); closing the picker by its ✕ doesn't help on M01 because the key card still holds the match. M01c and M01d hold nothing at either check in any case. **Readers replaced in Practice:** on M01c and M01d the second Practice visit sets its own `__rangePicker` while it plays (recorded live as a function) and leaving deletes it (`keyCardHook` and the picker reader gone at Home); on M01 the key card's reader stays. **Failed recap:** no visit holds a scene on any build; the recap shows unstyled (`position: static`) after the refused stylesheet on all three (the stylesheet retry is core-feel's, separate). **WebAssembly:** flat on M01d in every case (15.3 MiB across the seven-visit case); on M01 and M01c it grows with each match, as in the series.

## M01e: a second welcome keeps the last map's Forts client on the freed world (fixed on `wip/fix-m01e-forts-rewelcome`)
Found in GPT's M01d checks (world replacement, above). **Reach: low**: only a second welcome on a live session (a server's map change and a reconnect each make a new session; the sceneretention replay is the path that reaches it).
**Failing case first** (6a2cff4a0, d94cce250; the sceneretention flow): Fort Wars at fort_meadow from the address, the session's welcome replayed over it. On main 087009347's build (no fix; checked in the bundle): (1) Forts → Forts: `{"replaced":true,"barriers":2,"panels":2}` (the last client never disposed); (2) Forts → Team Deathmatch: `{"forts":true,"oldFreed":true,"barriers":1,"panels":2}` with page errors `Cannot read properties of undefined (reading 'createCollider')` (the old client building on the world M01d freed) and `(reading 'step')`. A standalone run of the same steps agreed (2 barriers and 2 panels, the old client kept).
**Fix** (505daed34): at the welcome, before the map's states are made again, `this.forts?.dispose(); this.forts = null;` (the old client's colliders come off the last world while it is still live: M01d frees it a turn later). **After** (built from d94cce250): (1) `{"replaced":true,"barriers":1,"panels":1}`, (2) `{"forts":false,"oldFreed":true,"barriers":0,"panels":0,"errors":[]}`; sceneretention PASS (359 s, every case) and forts PASS (60 s), no page errors. No protocol or behaviour change. Prepush passed on 42daa47a9 (main 9b987c761 merged).
(An earlier "before" run at 18:57 that passed is void: an interrupted build was still writing the fixed bundle into the dist it served.)

### M01-W on main 087009347 (M01d landed): before M01d vs main (lead's ask, 17:22 UTC)
Same probe, settings and windows as above, on a build of main 087009347 itself; one run per series and case, this container. No page errors. Data: `m01w/w-main087-*.json`, `m01w/c-main087-*.json`.

| Build | Series or case | Visits | Roster | Ticks per 30 s measured | Old scenes held at Home | Workers at Home | WebAssembly MiB (first → 3 → last) | JS heap at Home MiB (first → 3 → last) | Heap growth visit 3 → last |
|---|---|---|---|---|---|---|---|---|---|
| M01 (280252986, before M01d) | 12 Maple Court | 12 | 1 + 15 normal, 8 v 8 | 1822–1863 | 0 | 0 | 9.8 → 21.1 → 73.6 | 111.8 → 113.5 → 130.9 | 17.4 (1.93 a visit) |
| M01 (280252986, before M01d) | 14 alternating | 14 | 1 + 15 normal, 8 v 8 | 1822–1860 | 0 | 0 | 9.7 → 20.4 → 78.4 | 112.4 → 123.4 → 143 | 19.6 (1.78 a visit) |
| main 087009347 | 12 Maple Court | 12 | 1 + 15 normal, 8 v 8 | 1822–1848 | 0 | 0 | 9.8 → 9.8 → 9.8 | 111.3 → 111.8 → 115.8 | 4.0 (0.44 a visit) |
| main 087009347 | 14 alternating | 14 | 1 + 15 normal, 8 v 8 | 1823–1878 | 0 | 0 | 10.3 → 10.3 → 10.3 | 109.8 → 118.3 → 125.3 | 7.0 (0.64 a visit) |
| main 087009347 | case: open | 7 | | | 0 | 0 | 15.3 → 15.3 | | recap absolute |
| main 087009347 | case: closed | 2 | | | 0 | 0 | 10.6 → 14.9 | | recap n/a |
| main 087009347 | case: fail | 3 | | | 0 | 0 | 15.3 → 15.3 | | recap static |

**Reading it.** On main, WebAssembly memory is flat (9.8 MiB over 12 Maple returns, 10.3 MiB over 14 alternating visits) against 73.6 and 78.4 MiB before M01d; no case holds an old scene or leaves a worker at Home (the key card and the picker, open or closed, as on M01c). The JS heap at Home grows 4.0 and 7.0 MiB from visit 3 (0.44 and 0.64 a match) against 17.4 and 19.6 before, and flattens (alternating, last six: 123.4–125.5). Heap diff visit 3 → 14 (alternating): DevTools' network records (`NetworkResourcesData` +3,935, 1.11 MB; `XHRReplayData` +1,472, 0.25 MB), `(object elements)` +2.61 MB with 1,692 fewer of them (existing arrays' backing stores grown, not new objects held), no colliders, no array buffers. The recap shows unstyled after a refused stylesheet (core-feel's css-retry, separate).
