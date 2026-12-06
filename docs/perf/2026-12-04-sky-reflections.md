# Sky reflections: cost (2026-12-04)

Look pass 1 item 1 (docs/LOOK.md, "Sky reflections"; game/skyEnvironment.ts). Measured in one build, before with
`?perfoff=skyenv` (no environment cube, the guns' gradient as before), after with it on.

**What it adds, by construction.** One cube render target (Medium 32 px, High 64 px, about 33 / 130 kB with mips),
drawn on the first frame and then only when the sky changes (checked four times a second: a new picture, the day
cycle's blend in 1/48 steps, about 48 redraws over a two-game-hour dusk; smoke greying the sky): 6 faces × 3 meshes,
18 small draws, plus its mips. Every other frame: no draw, one uniform (its strength), and a ray up from the camera four
times a second (the indoor fill's roof test). On the GPU each PBR pixel samples one more cube texture (the
`REFLECTION` define, set before the match's materials compile: no mid-match recompile).

**Perf flow** (`tools/perf/perf96.mjs frost_basin`, 96 players, PERF_SECONDS=4, Medium and High, SwiftShader at 960x540
on a shared 4-core container: 0.2-0.6 fps, 2-5 frames a scenario, so these are noise-level, not a regression signal):

| Scenario | render ms before | after | draws before | after |
|---|---|---|---|---|
| Medium spread | 52.9 | 54.2 | 328 | 256 |
| Medium clump | 56.4 | 47.0 | 252 | 445 |
| High spread | 55.6 | 69.5 | 616 | 645 |
| High clump | 82.8 | 99.4 | 339 | 418 |

The draws differ by what each run's camera happened to see (the bots' positions differ run to run); the cube adds
draws only on a redraw frame. A real-GPU recording (the owner's M1 Pro, and an iPad on Medium) is still wanted before
calling the GPU side free (docs/TECH_ROADMAP.md, Risks: "No GPU in CI").
