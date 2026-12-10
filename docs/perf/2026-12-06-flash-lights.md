# Light from shots and blasts: cost (2026-12-06)

Look pass 1 item 4 (docs/LOOK.md, "Light from shots and blasts"; game/flashLights.ts, game/flashLightPlan.ts).
Measured in one build, before with `?perfoff=flashlights` (no flash lamps), after with them on.

**What it adds, by construction.** Low 2, Medium 4, High 8 point lights in the map's clustered light container, made
once when the container is there and parked dark out of sight when idle (in no screen tile: no GPU cost, one more
thin instance each in the light mask pass, drawn off screen). CPU: per shot a source updated (a gun's muzzle point from
its node's last world matrix); per frame, only while something fires, the sources' levels moved on and the nearest
sorted (a handful). GPU: a lit lamp adds one clustered light's share to the pixels of the tiles it reaches (6 m for a
shot, 5 m + 1.6 m a metre of radius for a blast) for the few hundredths of a second (a shot) or half second (a blast)
it lasts. No material recompiles (the container's lights change no shader); the mask grows only within the room it
already had (flashLightPlan.ts `maskRoom`).

**Perf flow** (`tools/perf/perf96.mjs flatpack_depot`, 138 lamps, 96 players, PERF_SCENARIOS=clump: every player in
one 40 m square mid-fight, PERF_SECONDS=4, SwiftShader at 960x540 on a shared container with other sessions' work
running: 0.2-0.3 fps, 3-16 frames a scenario, so these are noise-level, not a regression signal):

| Scenario | frame ms before | after | scene.render ms before | after | draws before | after |
|---|---|---|---|---|---|---|
| Medium clump | 1335 | 1407 | 91.2 | 45.2 | 874 | 674 |
| High clump | 1731 | 2145 | 69.8 | 80.1 | 461 | 585 |

"Other" (SwiftShader drawing the pixels on the CPU) is most of every frame, and the draws differ by what each run's
camera happened to see; the High run after had 16 frames against 7. A real-GPU recording (the owner's M1 Pro, an iPad
on Medium) is still wanted before calling the GPU side free (docs/TECH_ROADMAP.md, Risks: "No GPU in CI").

**Flicker check** (local, SwiftShader): `shotlight` (flashing3) on: 1 transition/s, 0 flashes/s, biggest one-frame
change over a quarter of the screen 0.042, pass; off: 0 transitions/s (numbers only). `muzzle` on: 0 transitions/s;
`blast` on: 0 transitions/s.

**Menu bundle:** 759.8 kB gzip of 810 (the lamps are match code, in the view's chunk).
