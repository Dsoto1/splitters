# WARM-CLOUD-2: programs really compiled twice (perf session, 2026-12-22)

GPT's request (MASTER dabf92a071, WARM-CLOUD). Main 180c00e28 against `wip/fix-warm-cloud-2` f792087ab, 8 bots, 480×270.
**Software rendering**: counts only, no times. Tool: `tools/perf/cloud-dupes.mjs` on `proto/cq01-baseline`. It reads the
shader sources given to WebGL from the page's start; a pair is the same program without and with the cloud shadow. After
the warm-up a bot takes a look the match never loaded (late model load), a second bot takes the same one (clone only),
the player kicks, then fires for 40 s. Last, a deliberate pair is made: it was found in every run with clouds on. The
tool's first two runs missed it (the plugin's `MATERIALPLUGIN_n` and `CUSTOM_LIGHTn_COLOR` lines weren't ignored); no
count below is from those.

| compiled twice | main, loading | main, in play | branch, loading | branch, in play |
|---|---|---|---|---|
| St. Jasper's High (3 runs) | 6, 6, 9 | **1, 1, 1** | 11, 7, 7 | **0, 0, 0** |
| St. Jasper's Medium (1) | 9 | 0 | 11 | 0 |
| blackout High, night (1) | 12 | 0 | 11 | 0 |
| void_yard High, space (4) | 12, 12, 7, 6 | 0, 0, 1, 1 | 6, 9, 11, 6 | 2, 0, 0, 2 |
| control: St. Jasper's High, `?perfoff=clouds` (1) | 0 | 0 | 0 | 0 |

- **The branch does its job on St. Jasper's**: main's one in play is the placeholder capsule (`avatar_1_mat`) shown while
  a new body loads.
- **Late model load and clone**: neither the late model nor its clone compiled twice in any run.
- **Loading**: the ranges overlap; no difference claimed. Mostly model materials (guns, bodies) and warm-up pieces.
- **void_yard's in-play compiles are not the branch's.** A held gun's program with the cloud shadow was left out of the
  warm-up in 2 of 4 runs on main and 2 of 4 on the branch, then built in play. An instanced gun's was left out in the same
  runs; it was drawn before the end only on the branch. Likely cause, not proven: the loader's materials get the plugin a
  task late, so a gun drawn once in the warm-up is warmed without it.
- Night and space skies have cloud shadows too, so neither map is an unlit control; clouds off is.
- **Not covered**: Fort Wars pieces, flags, ice, sandbags, cockpits (the branch's unit tests only); Safari; a real GPU.
