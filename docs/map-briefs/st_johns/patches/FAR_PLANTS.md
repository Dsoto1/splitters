# Far plants: the fix, ready to take (request 23)

For lane A (`wip/fix-far-plants`), from the campus session, 2026-12-22. Tried on a throwaway copy of main; **nothing is
rebuilt on this branch.** Beside this page: `far-plants.patch`, and `far-plants-views.json` with the picture views.

## What is wrong

From far away a plant is drawn as two crossed cards with its picture on them. `crossedImpostor`
(`tools/content/env/impostor.mjs`) draws that picture at one scale into a frame no wider than it is high, then stretches
it over the whole card. A plant wider than it is tall comes out too low, in the middle of its card, off the ground.

It matters where the plant is cover: a player behind it shows from afar, while the plant still stops shots.

## Take it

```bash
git apply docs/map-briefs/st_johns/patches/far-plants.patch
```

```bash
pnpm content:rebuild
```

On a cloud machine the rebuild needs its browser named, or it stops at the palette pictures:

```bash
CHROMIUM=/opt/pw-browsers/chromium pnpm content:rebuild
```

- **The patch:** the fix, a dozen lines in `impostor.mjs`, and a unit test in `tools/content/test/environment.test.mjs`
  that fails without it.
- **The rebuild writes** the 27 models below, `content/environment.lock.json`, `content/provenance.json`, the plants' palette
  picture (`thumbs/environment.<hash>.webp`, 14 pictures in it drawn again) and its line in `thumbs/palette.json`. About six
  minutes, most of it the client build those pictures need.
- **`pnpm content:environment` alone is not enough.** It makes the models, but `pnpm content:check` then fails on the palette
  pictures and the provenance file.

**Checked on that copy** (main 4269f4c93 with the patch; main 4032b904c has the same files): the unit test fails without the fix
and passes with it; `pnpm content:rebuild` ends clean, `pnpm typecheck` and `pnpm content:check` pass, and so do the tests of the
content tools and the plants (50 files, 351 tests). Two browser flows pass on a build with the new models: `environment`, and
`visual`, so no picture baseline has to be made again. **Not run:** the other flows. `pnpm ci:plan` gives this change the full
suite (127 flows).
Returning players get the new files at once: each model's address carries the build's commit (`packages/client/src/assetUrl.ts`).

## What changes, and from what distance

Distances are from the camera, with one view on the screen; with two views they are three quarters of these, with three or
four half. A scope doesn't change them, so a scoped player sees the far picture enlarged. Heights are at size 1.
A plant keeps the picture it has for 15 % past the line, so that it doesn't flicker (`PROP_LOD_HYSTERESIS`): on High you see
the far picture of an oak down to 119 m when you walk towards it, and the whole tree up to 161 m when you walk away. Take a
picture meant to show the fault from more than 1.15 times the distance in the table.

| Plant | Stops shots | Far picture from: Low / Medium / High | Drawn today | With the fix | Shows today, of a crouched player's height |
|---|---|---:|---:|---:|---:|
| **Umbrella Acacia**, trunk | yes | 84 / 112 / 140 m | from 1.41 m up | from the ground | **all** |
| **Olive**, trunk (on no map yet) | yes | 84 / 112 / 140 m | from 0.85 m up | from the ground | **71 %** |
| **Privet Hedge** | yes | 54 / 72 / 90 m | 0.31 to 0.87 m | ground to 1.48 m | **53 %** |
| **Oak**, trunk | yes | 84 / 112 / 140 m | from 0.53 m up | from the ground | **44 %** |
| **Field Maple**, trunk | yes | 84 / 112 / 140 m | from 0.39 m up | from the ground | **33 %** |
| Yew Hedge | yes | 54 / 72 / 90 m | 0.11 to 2.08 m | ground to 2.56 m | 9 %, the feet |
| Mountain Pine, Leaning Palm | yes | 84 / 112 / 140 m | from the ground, at most 0.2 m too low | full height | nothing |
| Banana Plant | yes | 54 / 72 / 90 m | from the ground, 0.1 m too low | full height | nothing |
| Elephant Ear (on no map yet) | no | 36 / 48 / 60 m | 0.27 to 0.97 m | ground to 1.24 m | 42 % |
| Juniper (on no map yet) | no | 36 / 48 / 60 m | 0.11 to 0.58 m | ground to 0.84 m | too low to hide one |
| Sagebrush, Broadleaf Shrub, Laurel Bush | no | 36 / 48 / 60 m | from the ground, 0.2 to 0.3 m too low | full height | under 5 % |

A trunk is 0.5 to 0.6 m wide at size 1 and a player 0.8 m, so a trunk hides most of one player, never all of them.

## Where other maps depend on it

Positions only; no map was edited. Measured on main's maps: every tree and low hedge of the five kinds in bold, with a
crouched player right behind it, against all ground bots can reach beyond its Low distance. A piece of ground counts when
the real plant hides the player from it, today's far picture leaves part of them bare, and that part is in open sight:
walls, props, ground and other plants' leaves in between stop the view. A plant counts from 100 m² of such ground. Hedges
are looked at from their long side only. It is an estimate: other plants are judged by their outlines, not leaf by leaf.

**612 / 511 / 404 of the 1362 plants count on Low / Medium / High, on 20 of the 30 maps that have them.** "Near" is within 20 m.

| Map | Low / Medium / High | Which | Near a spawn or goal | A place to look at |
|---|---:|---|---:|---|
| St. Jasper's Military Academy (`st_johns`) | 143 / 133 / 119 | 98 oaks, 43 maples, 2 low hedges | 38 | oak at (-48.1, -0.1, 95.9), 14 m from a spawn |
| Primeval Park (`primeval_park`) | 80 / 68 / 57 | 43 maples, 26 acacias, 11 oaks | 11 | acacia at (3.6, 0.7, -51.1), 11 m from a spawn |
| The Spillway (`the_spillway`) | 76 / 63 / 40 | 40 maples, 36 oaks | 2 | oak at (-37.6, 0.4, -56.1), 41 m from a hill |
| Norman Shores (`norman_shores`) | 69 / 58 / 51 | 42 oaks, 27 maples | 38 | maple at (120.3, 10.1, 69.1), 14 m from a spawn |
| Capitol Mall (`capitol_mall`) | 58 / 52 / 44 | 58 oaks | 51 | oak at (-148, -0.2, -38), 6 m from a spawn |
| Apex Ring (`apex_ring`) | 31 / 30 / 29 | 23 oaks, 8 maples | 8 | oak at (93.2, 0, 36.8), 5 m from a spawn |
| Citadel (`citadel`) | 28 / 17 / 8 | 15 oaks, 13 maples | 1 | maple at (-71.1, 8.9, 78), 81 m from a spawn |
| Coldwater Gulch (`coldwater_gulch`) | 22 / 20 / 11 | 20 maples, 2 oaks | 10 | maple at (43.3, 0.2, -11.8), 12 m from a spawn |
| Fernwood Moon (`fernwood_moon`) | 18 / 17 / 14 | 9 oaks, 9 maples | 10 | oak at (-48.5, 1.8, 84.7), 5 m from a spawn |
| Shingle Point (`shingle_point`) | 18 / 8 / 4 | 18 oaks | 1 | oak at (-104, 15.8, 30), 60 m from a spawn |
| Diamond Park (`diamond_park`) | 17 / 13 / 3 | 10 maples, 7 oaks | 6 | oak at (-80, 0, -66), 40 m from a spawn |
| Iron Coast (`iron_coast`) | 16 / 15 / 14 | 9 oaks, 7 maples | 11 | oak at (-94.7, 16, 152.3), 8 m from a spawn |
| Backwoods Lodge (`backwoods`) | 14 / 9 / 5 | 13 oaks, 1 maple | 10 | oak at (37.9, 3.8, -58.5), 24 m from a spawn |

- **Fewer than ten on Low** (Low / Medium / High): Eagle Spires (6 / 6 / 5), Fort Meadow (6 / 0 / 0), Market Town (4 / 0 / 0), Rockfall Canyon (2 / 0 / 0), Step Temple (2 / 2 / 0), Maple Court (1 / 0 / 0), Sky Islands (1 / 0 / 0).
- **None:** Atomic Court, Blackout, Crossroads, Dead Reel, Dockside Depot, Gallows Yard, Hollowmere Manor, Jade Sanctum, Cradle of Idols, Serene City.
- **Low hedges** matter from afar only on St. Jasper's (two, by the drill field). At Iron Coast (32), Capitol Mall (12),
  Serene City (5) and Hollowmere Manor (5), walls, cliffs, other plants or the map's size keep every view of them close.
- **Hollowmere Manor's 48 tall yew hedges** lose their feet and the top half metre, no more.

**Pictures.** `../pictures/far-places.jpg` shows five of these places, today and with the fix. `far-plants-views.json` has 17 of
the plants as data: map, plant, eye, target, field of view, distance, and the feet of a crouched player the plant hides from
there.

- `low`, all 17, from just beyond Low's distance. Photographed with today's models and with the fixed ones, an orange figure
  1.2 m high standing behind the plant. Today its feet show in every one, and at the low hedge and the acacia nearly all of
  it. With the fix it is covered, except for what sticks out beside a trunk.
- `high`, 9 of them, from beyond High's distance. Photographed with today's models only, and all but one on Low graphics,
  where the same far picture is drawn.

## The 27 models

Of 52 models with a far picture; the others stay byte for byte. Together 0.4 MB larger. "Fills" is how much of its card's
height the picture reaches.

| Model (`packages/client/public/env/`) | Share of its card the picture fills | KB |
|---|---:|---:|
| `hedge.privet.autumn.glb` | 31 → 100 % | 90 → 116 |
| `hedge.privet.green.glb` | 31 → 100 % | 90 → 115 |
| `shrub.juniper.blue.glb` | 39 → 78 % | 59 → 79 |
| `shrub.juniper.green.glb` | 39 → 78 % | 58 → 77 |
| `shrub.elephant_ear.dark.glb` | 56 → 100 % | 30 → 35 |
| `shrub.elephant_ear.green.glb` | 56 → 100 % | 31 → 36 |
| `broadleaf.acacia.dry.glb` | 58 → 96 % | 269 → 304 |
| `broadleaf.acacia.green.glb` | 58 → 96 % | 266 → 299 |
| `broadleaf.olive.dry.glb` | 59 → 95 % | 257 → 300 |
| `broadleaf.olive.green.glb` | 59 → 95 % | 254 → 297 |
| `shrub.sagebrush.dry.glb` | 63 → 93 % | 72 → 85 |
| `shrub.sagebrush.grey.glb` | 63 → 93 % | 72 → 85 |
| `shrub.broadleaf.autumn.glb` | 64 → 82 % | 68 → 76 |
| `shrub.broadleaf.summer.glb` | 64 → 82 % | 67 → 74 |
| `hedge.yew.green.glb` | 66 → 100 % | 106 → 120 |
| `hedge.yew.snow.glb` | 66 → 100 % | 112 → 130 |
| `shrub.laurel.dry.glb` | 71 → 94 % | 74 → 83 |
| `shrub.laurel.green.glb` | 71 → 94 % | 72 → 80 |
| `broadleaf.maple.autumn.glb` | 82 → 96 % | 300 → 316 |
| `broadleaf.maple.summer.glb` | 82 → 96 % | 292 → 307 |
| `broadleaf.oak.autumn.glb` | 82 → 96 % | 314 → 329 |
| `broadleaf.oak.summer.glb` | 82 → 96 % | 308 → 322 |
| `conifer.mountain_pine.snow.glb` | 95 → 100 % | 262 → 271 |
| `palm.leaning.dry.glb` | 95 → 100 % | 110 → 112 |
| `palm.leaning.green.glb` | 95 → 100 % | 108 → 110 |
| `palm.banana.green.glb` | 96 → 100 % | 173 → 173 |
| `conifer.mountain_pine.summer.glb` | 99 → 100 % | 242 → 243 |
