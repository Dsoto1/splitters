# Fires on lane A's join (perf session, 31 Dec 2026)

**Verdict: the fires' edges stay clean on `wip/stj-next-4-20261231` (b615ae515c): no dark or pale rim and no added shimmer beyond what each change does alone.** Nothing to mend.

High, one player, 1200x675, software renderer. Sandgate, noon and 23:00, one open corner. A campfire's flames and a burning patch, each before the corner and before a living fighter, standing and turning. Not looked at: St. Jasper's, a real graphics card, or flames moving while one turns (they were held still so the four pictures match).

Four pictures of the same frozen moment in one page load of the join: as main (the old denoising text put back, the fires' blending off), SEAM-SHADING alone, the fires' change alone, both. "As main" is made inside the join, not main's own build. As main twice: equal to the pixel, every scene.

- Edges, enlarged three times: [noon](edges-noon.jpg), [night](edges-night.jpg). Whole views: [noon, standing](noon.jpg), [night, after turning 3 degrees](night-turned.jpg).
- **Rim:** what SEAM-SHADING changes under a fire should be part of what it changes without the fires' change, never more or the other way. All 8 scenes, standing and turned: no pixel is off by more than 3 of 255 (most 1.7).
- **Shimmer:** pixels that jump by more than 3 of 255 between pictures 0.03 degrees apart, as main / SEAM-SHADING / fires / both:

| Scene | Noon | Night |
|---|---|---|
| campfire, corner | 11,992 / 12,060 / 12,181 / 12,233 | 5,116 / 5,191 / 5,242 / 5,293 |
| campfire, fighter | 13,477 / 13,408 / 13,338 / 13,269 | 5,693 / 5,721 / 5,614 / 5,641 |
| patch, corner | 8,821 / 8,905 / 8,943 / 9,017 | 3,278 / 3,343 / 3,493 / 3,507 |
| patch, fighter | 10,307 / 10,349 / 10,239 / 10,339 | 4,342 / 4,387 / 4,226 / 4,265 |

Both together is within 60 pixels (at most 0.6 % more, 1.5 % fewer) of the two single changes added up. The small rise before a corner is the flames' own outline: the fires' change makes them brighter against the wall.

Two things seen on the way:
- One night run had 125 pixels off by up to 10 in the turned picture. They lie along the moon's shadow edge on the wall and floor, none in the fire; a second run had none. Not traced further.
- In the burning patch at night the fighter's grey outline no longer shows through flames and smoke (last row of the night edges). That is the fires' change alone doing what it is for, but a fighter in a fire at night is a little harder to see than on main.

The campfire is its effect alone, without the wood. An earlier spot (a pillar before the fire, the fighter dead) is not counted; it had no fault either. Scripts: `fj.mjs` (with `fire-init.js`, `zz-seatlib.mjs`).
