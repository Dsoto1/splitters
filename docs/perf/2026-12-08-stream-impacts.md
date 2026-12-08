# Stream and small-splash impacts: cost (2026-12-08)

docs/LOOK.md, "Small splashes". Owner, 2026-12-08: the goo gun's and the flamethrower's hits were explosions like a
grenade's, and big fights with them cost the frame. In their recording of 2026-12-08 (St. Jasper's, 65 players, M1 Pro,
High, build 12c5d66) effects took 40-52 ms a frame (168 ms at worst) at 128-135 s with only ~25 effects alive, while
materials went 1,622 to 2,357 and textures 641 to 880 in those seconds.

## What a splash cost before

Every projectile splash was an `explode` event drawn as a blast (session.ts → View.explosion + View.blast): the
default explosion (the grenade's vfx_ground_explosion_01; no `map.explosions` entry for flame, goo, bubble, swarm or
vortex), its blast marks (docs/LOOK.md "Blasts leave their mark": a scorch decal on the ground and on up to 6 walls,
a 32-puff smoke plume for 5 s, a 22-puff dust ring, 9 debris bodies, 5 dust puffs, the plants bent; and for the
flamethrower, an incendiary, 3 burning patches with their own decals and fires), a flash light, camera shake, rumble,
bodies pushed and the layered boom. A flamethrower lands 20 a second, a goo gun 5. And every rocket, mine, frost and
plasma round made fresh materials that were never freed (view.ts `glow`/`solid` per round).

## Measured

SwiftShader on a shared 4-core container (no GPU, other sessions' builds beside it): frame times are seconds, so read
them as ratios; the JS and the counts carry over. Same build, `?perfoff=streamfx` for the old code.

**One stream held on a spot 4 m ahead for 3 s** (scratch `splashbench.mjs`: View.explosion + View.blast against
View.splash, merged as the session merges them; sandfall_colosseum, Medium, 480x270; two runs each):

| | flamethrower before | after | goo gun before | after |
|---|---|---|---|---|
| JS a splash | 21.8-25.6 ms | 0.62-0.66 ms | 7.4-12.0 ms | 0.17-0.27 ms |
| frame, mean | 765-835 ms | 464-512 ms | 713-730 ms | 439-484 ms |
| frame, p95 | 1,000-1,101 ms | 622-727 ms | 827-954 ms | 503-612 ms |
| one-shot effects alive at the end | 28-30 | 16-17 | 28 | 16 |
| materials / textures added in 3 s | +48 to +160 / +88 | -2 to +31 (the tinted copies, made once) / -19 | -17 / -38 to -46 (the flame run's left going) | 0 to +20 / 0 |

**A crowd firing them** (`PROF_ARM=core.flamethrower,core.goo_gun node tools/perf/match-profile.mjs`, steps `split`:
64 bots, each holding one of the two, sandfall_colosseum TDM, Medium, 480x270, 30 s measured after 25 s; 15-25
splashes a second landed; two runs before, three after):

| | before | after |
|---|---|---|
| effects (the frame's `fx`) | 192-579 ms a frame | 16-29 ms a frame |
| JS a frame | 286-816 ms | 121-193 ms |
| frame, mean | 979-1,519 ms | 851-1,019 ms |
| one-shot effects alive | 24-56 | 11-13 |
| blasts laid (blastMarks) / their JS over 30 s | 357-516 / 4.3-8.6 s | 4-5 (real blasts) / 0.07-0.3 s |
| splats built in 30 s | 666-811 | 133-193 (the goo patches) |
| materials added in 30 s | +226 to +227 | +77 to +227 |
| textures added in 30 s | +451 to +481 | +156 to +214 |
| meshes added in 30 s | +465 to +493 | +199 to +328 |

What still grows after (named, `scene.grew` in the profile's split): characters respawning (`avatar_#_flashRig`,
their textures), goo patches' splats, the slowed bots' status auras (`aura`, `aura_rim`: one per slowed character,
statusFx), and a few dimmed explosion materials of the real blasts. None of it is per shot.

## Changed

- Small splashes (`fxMap.ts smallSplash`: the sim's `blastKnockback` is 0) are drawn by View.splash: their own small
  minor impact, no blast marks, light, haze, shake, rumble or pushed bodies, no boom. Every map, by the weapon's numbers.
- A stream's merged: one look and one sound per shooter every 120 ms within 1.2 m (splashMerge.ts); a flamethrower
  held on a spot draws ~8 a second instead of 20.
- Flame, goo and acid-bubble rounds are GPU instances of one sphere per look (arsenalVisuals.ts `sharedShape`).
- The rockets', mines', frost and plasma rounds share one material per look (view.ts `projMat`).
- The projectile loop reuses one vector for a round's move (no clone and two subtracts per round a frame).
- Past the effects' cap a small splash draws nothing (the old fallback already shared one fireball and material).

## Not changed, found on the way

- Goo zones were already merged by the sim (a splash within half a radius tops a puddle up) and drawn as one pinned
  splat each (no 32-sided disc any more): with 64 goo-firing bots, 133-193 splats built in 30 s.
- The sim still sends one `explode` event per splash (20 a second a flamethrower). Merging them in the sim would also
  save the wire and the bots' noise list; left for a later step (it changes what every client receives).

## Checked

- The flicker check's new `flamestream` and `goostream` moments (flow `flashing4`): with Reduce flashing on, 0
  transitions a second for both (biggest quarter-screen change 0.000 and 0.012); off, reported only, 21 and 11 a second
  (the stream's own puffs and blobs in a dark room as much as their hits).
- Pictures (a flamethrower and a goo gun on a wall and on a player 3 m off, before with `?perfoff=streamfx` and after,
  Reduce flashing on and off): the grenade's fireballs, smoke, debris and dust are gone; each hit is a small pop where it
  lands. The tinted hit effects read mostly by their pale core: if the owner wants more orange or pink in them, it is
  `map.splashes` data (another effect or a stronger tint), no code.
