# Light from glowing surfaces: cost (2026-12-06)

Look pass 1 item 5 (docs/LOOK.md, "Light from glowing surfaces"; game/glowLights.ts, game/glowLightPlan.ts).
Measured in one build, before with `?perfoff=glowlights` (no glow lamps), after with them on.

**What it adds, by construction.** Low 4, Medium 8, High 16 point lights in the map's clustered light container, made
once when the container is there; lit steadily on the nearest glowing pieces, parked dark out of sight otherwise.
CPU at load: the map's data read once for its glowing pieces (every official map in a few milliseconds; Sushi Belt
Sumo, the most, 312 pieces in about 1 ms; Express Lobby 230 in 2.4 ms; then one roof test per piece). CPU a frame: the
lamps' levels eased; twice a second (or after a 2 m move) the pieces sorted by distance (a few hundred at most). GPU:
each lit lamp adds one clustered light's share to the pixels of the tiles it reaches (2.5-9 m). No material
recompiles (the container's lights change no shader: the shader count is the same before and after, below); the
mask grows only within the room it already had beyond the map's lamps, the fire's reserve and the flash lamps' largest
pool (flashLightPlan.ts `maskRoom`).

| Map | lamps | glowing pieces | | Map | lamps | glowing pieces |
|---|---|---|---|---|---|---|
| Neon Spire | 72 | 194-196 | | Sushi Belt Sumo | 25 | 312 |
| Express Lobby | 46 | 230 | | Grand Marquee | 95 | 73 |
| Cinder Foundry | 84 | 57 | | Neon Galleria | 202 | 57 |
| Grid Rings | 0 | 84 (no container: no light) | | Void Yard | 0 | 70 (no container: no light) |

**Perf flow** (`tools/perf/perf96.mjs neon_spire`, 72 lamps and 194 glowing pieces, 24 players, PERF_SCENARIOS=spread,clump,
PERF_SECONDS=5, SwiftShader at 960x540 on a shared 4-core container: 0.1-0.5 fps, 3-18 frames a scenario, so these are
noise-level, not a regression signal):

| Scenario | frame ms before | after | JS ms before | after | scene.render ms before | after | draws before | after | shaders before | after |
|---|---|---|---|---|---|---|---|---|---|---|
| High spread | 2095 | 1779 | 36.2 | 34.0 | 42.1 | 46.1 | 662 | 811 | 192 | 190 |
| High clump | 1415 | 1706 | 45.0 | 41.8 | 45.2 | 67.2 | 747 | 725 | 192 | 190 |
| Medium spread | 1259 | 1227 | 38.6 | 28.5 | 47.4 | 50.9 | 577 | 1046 | 173 | 174 |
| Medium clump | 1258 | 1138 | 49.5 | 38.3 | 37.7 | 51.8 | 468 | 613 | 174 | 174 |

"Other" (SwiftShader drawing the pixels on the CPU) is most of every frame, and the draws differ by what each run's
camera happened to see. The JS column (the frame's game code, where the glow lamps' work is) is no higher after. The
render column is a little higher in three of four runs: the lit lamps' pixels, drawn on the CPU here. A real-GPU
recording (the owner's M1 Pro, an iPad on Medium) is still wanted before calling the GPU side free (docs/TECH_ROADMAP.md,
Risks: "No GPU in CI").

**Not done here: maps with glowing pieces but no lamps.** Grid Rings and Void Yard (and Sky Islands' one lava pool)
have no clustered light container (scenarioVisuals.ts makes one only for a map with lamps), so their glow lights
nothing yet. Making a container for them would change how the container is made (`scenarioVisuals.ts container()`:
make it when the map has lamps *or* glowing pieces, sized `lampCount + FIRE_LIGHTS_MAX`, and the first container on a
map puts the clustered light into every lit material's shader). That file is lane A's lead's (2026-12-06), so the
change is reported, not made.

**Menu bundle:** 759.9 kB gzip of 810 (the lamps are match code, in the view's chunk; the inspector's switch is in
MapMaker's chunk).
