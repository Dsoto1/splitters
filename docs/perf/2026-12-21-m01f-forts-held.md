# M01f: Fort Wars matches held at Home (found verifying M01 on main 6a977924c)

Lane B, the weapons session, 2026-12-21 (M01-MAIN-VERIFY, the lead's ask 00:21 UTC, taken from perf's queue). Evidence
only, no code: perf is the M01 chain's one writer. Data: docs/perf/2026-12-21-m01f-forts-held/.

## Method

Perf's M01-W probe and settings unchanged (docs/perf/2026-12-20-m01-recap-retention.md, "M01-W"; `m01w/probe2.mjs.txt`):
1 human + 15 normal bots, 8 v 8, from the menu; 30 s warm-up + 30 s measured; at Home two frames and two forced
collections at +4.5 s and +30 s; a strong control kept and a weak control cleared at every check. One opt-in change,
**probe2f**: a visit may name its mode (`kind:map:mode`, e.g. `none:fort_meadow:core.forts`); without one it is
`core.tdm`, as in probe2 (three lines; on `proto/m01-forts-probe` a6e4e7496 as `m01w/probe2f.mjs.txt`, with the driver
`m01w/forts-verify.sh.txt`, so perf can repeat it). **Software only:** Chromium 1243 (SwiftShader), this container,
production builds, one tab, one run at a time.

## Results (held at Home: the visits whose scene or view is still reachable, at +4.5 s / +30 s)

| Build | Visits | Held after each visit (both checks) | JS heap at Home MiB | WebAssembly MiB | Workers at Home |
|---|---|---|---|---|---|
| main 6a977924c | Forts, Forts, Maple Court TDM, Forts | [1] · [1, 2] · [1, 2] · [1, 2, 4] | 151.6 → 215.4 → 251.2 → 309.3 | 4.8 → 4.8 → 9.8 → 9.8 | 0 |
| main 6a977924c (path run) | Forts, Forts | [1] · [1, 2] | 155.8 → (snapshot run) | 4.8 | 0 |
| 9b987c761 (before M01e) | Forts, Forts | [1] · [1, 2] | 155.5 → 217.7 | 4.8 → 4.8 | 0 |

Roster every visit 1 human + 15 normal bots, 8 v 8; ticks 1,816–1,837 per 30 s measured; no page errors. The TDM visit
between Forts visits is collected (as in perf's TDM series on 087009347: none held); every Forts visit is kept, about
60 MiB of JS heap each. WebAssembly stays flat per match: Rapier's worlds are freed (M01d holds); the scene, view and
session stay on the JS side.

## The holder

`tools/perf/heap-retainers.mjs --match=M01SceneTag --paths=3` on the Home snapshot after Forts visit 2 (main 6a977924c),
both tags the same path:

```
Window .__front → .root → <div id="menu"> → … → <div id="hud" hidden> → NodeRareData → ResizeObserver
  → V8ResizeObserverCallback → .context → scope (this = Hud) → .rankPoints → .context → scope (this = GameSession)
  → .view → .scene → __m01tag → M01SceneTag
```

packages/client/src/game/hud.ts:489, `fitModeStatus()`:
`(this.modeStatusWatch = new ResizeObserver(() => this.fitModeStatus())).observe(this.root)`. `this.root` is `#hud`,
which lives as long as the page; the observer is made the first time a mode status line is shown and never
disconnected (hud.ts has no `disconnect`). The callback holds the Hud; the Hud's `rankPoints` (set by session.ts:1123,
`this.hud.rankPoints = () => opts.career?.points?.() ?? 0`) closes over the session; the session holds its view and
scene. Not FortsClient, not a listener on window, not a timer, not the builder UI, not a worker.

- **Reach:** every match whose mode shows a status line (modeHud.ts `setModeStatus` with text): Fort Wars measured;
  by the code, Bomb, Breakthrough and the other modes with a status line too (not measured). TDM shows none, which is
  why perf's TDM series and GPT's 12/14-return runs never saw it.
- **No second welcome involved:** a plain Fort Wars match from the menu is enough.
- **Age:** since eb216939e (2026-12-17, "Mode HUD: the status line wraps beside the minimap, markers stay below it");
  in 9b987c761, so older than M01e, not caused by it.

## For the fix's owner (perf)

The shape, not built here: disconnect `modeStatusWatch` when the Hud is torn down (or tie it to the session's abort
signal). A failing case first in the `sceneretention` flow: a Fort Wars (or Bomb) visit, its scene collected at Home.
Then this probe's Forts pair on the fix: held [] at both checks.

## The fix's browser proof (perf's `wip/fix-m01f-hud-observer`; 2026-12-21 01:00–02:00 UTC, the weapons session)

Software, headless Chromium, this container; production builds of each commit.

**Red, then green** (`sceneretention`, perf's new case "Fort Wars, its status line": two Fort Wars matches from the menu,
each left to Home):
- b3ba1ef7d (the failing case on main's code): **FAIL** in 471 s, exactly two checks, both in that case: scenes and
  views held after 1: [1], after 2: [1, 2]; prediction physics [1], [1, 2]. Every other case passes (M01e's two too).
- 74b6b782b (the fix): **PASS** in 438 s, 0 fails; the case: held [] and [], physics [] and [], watchers 0/0, workers 0.
- On 74b6b782b also `forts` PASS (58 s) and `splitscreen` PASS (134 s, two seats).
- Logs: `sr-b3.txt`, `e2e-74-*.txt` in the data folder.

**Repeated returns and the other modes** (probe2f, the same settings as above: 1 human + 15 normal bots, 8 v 8,
30 + 30 s, two collections at +4.5 s and +30 s; one tab: 5 Fort Wars returns, then Bomb on diamond_park, Breakthrough
on iron_coast, CTF on maple_court, then TDM on maple_court; every visit ran its mode, 1,818–1,840 ticks per 30 s):

| Visit | Mode, map | Before (b3ba1ef7d = main's code): held at both checks | heap MiB | After (74b6b782b): held | heap MiB | WebAssembly MiB (both) |
|---|---|---|---|---|---|---|
| 1 | Fort Wars, fort_meadow | [1] | 157.6 | [] | 92.5 | 4.8 |
| 2 | Fort Wars | [1–2] | 221.7 | [] | 88.9 | 4.8 |
| 3 | Fort Wars | [1–3] | 281.2 | [] | 89.8 | 4.8 |
| 4 | Fort Wars | [1–4] | 346.0 | [] | 90.5 | 4.8 |
| 5 | Fort Wars | [1–5] | 414.3 | [] | 91.3 | 4.8 |
| 6 | Bomb, diamond_park | [1–6] | 548.1 | [] | 123.1 | 15.8 |
| 7 | Breakthrough, iron_coast | [1–7] | 683.5 | [] | 140.8 | 54.0 |
| 8 | CTF, maple_court | [1–8] | 795.6 | [] | 146.8 | 54.0 |
| 9 | TDM, maple_court | [1–8] (itself freed) | 798.5 | [] | 148.6 | 54.0 |

Workers 0 at every Home check; the strong control kept and the weak one cleared every time. **Reach confirmed:** Bomb,
Breakthrough and CTF were held exactly like Fort Wars on main's code (every mode with a status line); TDM never was.
After the fix the heap is flat across the five Fort Wars returns (88.9–92.5 MiB) and grows only with the bigger maps'
own assets. WebAssembly is the same on both builds (4.8 → 15.8 → 54.0): Rapier's memory grows to the largest map played
and a WebAssembly memory never shrinks; not a leak (flat on the repeats, as in perf's series).

**Review of the diff.** `release()` is idempotent and a later status line watches again; called from `exit` after
`hud.hide()`, from `SeatPlayer.dispose` and when the line empties. No other page-lifetime holder of a session in
hud.ts: its listeners are on its own class-menu buttons, its timers short (0.35–6 s) on its own elements. Minor, not
M01f and not blocking: each new Hud appends its hold ring, charge bar, low-ammo cue, heavy-weapon cue and night cue to
the page's `#hud` and never removes them (a few DOM nodes per match, with repeated ids; they hold no script).

## Verification on integrated main 7fc1e5053 (solo and two seats; 2026-12-21 07:57–08:40 UTC, the weapons session)

For GPT's open "verification on main" (the lead's order 04:17 UTC). Main 7fc1e5053 (train 053805, with
`wip/fix-m01f-hud-observer`), production build, headless Chromium (software rendering; the figures are about what is
held, not about speed). The same series as the branch proof: one tab, 5 Fort Wars returns (fort_meadow), then Bomb
(diamond_park), Breakthrough (iron_coast), CTF (maple_court), TDM (maple_court); 8 v 8, 30 s warm-up + 30 s measured,
Home collections at +4.5 s and +30 s.

- **Solo** (1 human + 15 bots, probe2f settings): 9 visits, 0 errors.
- **Two seats** (`probe2s`, a copy of probe2f that seats Player 2 from the menu's couch screen with a stubbed standard
  gamepad: tap A, hold A to ready, Go, the quick picker, Custom match): 2 humans + 14 bots, the split view with 2
  views on every visit, 9 visits, 0 errors.

| Visit | Solo: held +4.5 s / +30 s | Solo heap / WASM at +30 s (MiB) | Two seats: held | Two seats heap / WASM (MiB) |
|---|---|---|---|---|
| Forts 1–5 | [] / [] | 92.5, 88.8, 89.6, 90.3, 91.1 / 4.8 | [] / [] | 94.3, 90.5, 91.5, 92.3, 93.2 / 4.8 |
| Bomb | [] / [] | 121.4 / 15.8 | [] / [] | 125.0 / 15.8 |
| Breakthrough | [] / [] | 138.7 / 54 | [] / [] | 142.2 / 54 |
| CTF | [] / [] | 146.0 / 54 | [] / [] | 149.6 / 54 |
| TDM | [] / [] | 147.7 / 54 | [] / [] | 150.7 / 54 |

Every visit: workers left at Home 0, the controls check ok, 1,821–1,836 ticks per 30 s solo and 1,839–1,884 with two
seats. The solo figures match the branch proof (92.5 / 88.9 / 89.8 / 90.5 / 91.3 / 123.1 / 140.8 / 146.8 / 148.6);
two seats sit 1–4 MiB higher at each step and flat over the Forts returns (heap rises only with the first visit of a
new map's modes, as solo). The Bomb → Breakthrough → CTF steps are the maps' own content staying loaded (WASM 15.8 → 54
MiB is the larger maps' physics), not matches held: nothing is reachable from Home at either check.

**M01f is verified on main, solo and two seats.** Data: `2026-12-21-m01f-forts-held/main7f/` (both series' JSON and
logs, `summary.txt`, `probe2s.mjs.txt`, `proof7f.sh.txt`, `sum7f.mjs.txt`).
