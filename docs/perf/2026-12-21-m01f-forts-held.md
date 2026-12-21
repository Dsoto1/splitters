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
