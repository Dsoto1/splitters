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
and passes with it, and `pnpm content:rebuild` ends clean, its own content check included. The typecheck and the wider tests
are still running; this page says so when they are done.

## What changes, and from what distance

Distances are from the camera, with one view on the screen; with two views they are three quarters of these, with three or
four half. A scope doesn't change them, so a scoped player sees the far picture enlarged. Heights are at size 1.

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
crouched player right behind it, against all ground bots can reach beyond its Low distance. Counted when the plant, and
nothing else, hides the player from there. Hedges count from their long side only. Leaves in between were not counted, so
some of these views are less open than they read.

**995 / 938 / 859 of the 1362 plants count on Low / Medium / High, on 24 maps.** "Near" is within 20 m.

| Map | Low / Medium / High | Which | Near a spawn or goal | The worst place |
|---|---:|---|---:|---|
| The Spillway (`the_spillway`) | 184 / 181 / 179 | 97 maples, 87 oaks | 11 | oak at (-72.5, 26.9, 51.2), 6 m from a flag |
| Norman Shores (`norman_shores`) | 141 / 137 / 137 | 91 oaks, 50 maples | 76 | oak at (127.4, 12, 118.8), 5 m from a spawn |
| Primeval Park (`primeval_park`) | 118 / 113 / 107 | 69 maples, 34 acacias, 15 oaks | 14 | acacia at (77.9, 5.2, 105.1), 8 m from a spawn |
| St. Jasper's Military Academy (`st_johns`) | 172 / 165 / 157 | 119 oaks, 51 maples, 2 low hedges | 50 | oak at (-48.1, -0.1, 95.9), 14 m from a spawn |
| Capitol Mall (`capitol_mall`) | 61 / 56 / 48 | 61 oaks | 54 | oak at (-136, -0.2, -30), 4 m from a spawn |
| Citadel (`citadel`) | 59 / 58 / 48 | 37 oaks, 22 maples | 2 | oak at (115, 14.7, -80), 109 m from a spawn |
| Apex Ring (`apex_ring`) | 31 / 30 / 29 | 23 oaks, 8 maples | 8 | oak at (93.2, 0, 36.8), 5 m from a spawn |
| Backwoods Lodge (`backwoods`) | 49 / 49 / 43 | 42 oaks, 7 maples | 18 | maple at (-16.9, 6.7, -74.9), 3 m from a spawn |
| Fernwood Moon (`fernwood_moon`) | 18 / 18 / 16 | 9 oaks, 9 maples | 10 | oak at (-48.5, 1.8, 84.7), 5 m from a spawn |
| Coldwater Gulch (`coldwater_gulch`) | 30 / 30 / 30 | 28 maples, 2 oaks | 11 | maple at (-47.8, 0.8, 48.1), 12 m from a spawn |
| Step Temple (`step_temple`) | 17 / 16 / 11 | 13 maples, 4 oaks | 2 | maple at (-58.2, 12.5, -33.5), 55 m from a spawn |
| Eagle Spires (`eagle_spires`) | 14 / 14 / 14 | 8 oaks, 6 maples | 4 | oak at (35.3, 0.3, -68.9), 18 m from a spawn |
| Iron Coast (`iron_coast`) | 17 / 16 / 15 | 10 oaks, 7 maples | 12 | oak at (-94.7, 16, 152.3), 8 m from a spawn |
| Shingle Point (`shingle_point`) | 30 / 28 / 18 | 30 oaks | 4 | oak at (60, 15.8, 42), 12 m from a spawn |
| Diamond Park (`diamond_park`) | 17 / 13 / 7 | 10 maples, 7 oaks | 6 | oak at (-66, 0, -80), 43 m from a spawn |

- **Fewer than seven on High,** so mostly a matter of Low graphics (their number on Low): Fort Meadow (19), Sky Islands (1), Market Town (6), Maple Court (1), Atomic Court (1), Cradle of Idols (1), Crossroads (3), Rockfall Canyon (3), Hollowmere Manor (2).
- **None, though they have wide plants:** Blackout, Dead Reel, Dockside Depot, Frost Basin, Gallows Yard, Glacier Line, Glasswork Office, Jade Sanctum, Rail Stockyard, Reactor, Sandgate, Serene City, Serpent Gorge, Sunstone Crag.
- **Low hedges** matter from afar only on St. Jasper's (two, by the drill field) and barely at Hollowmere Manor (two). At
  Iron Coast (32), Capitol Mall (12) and Serene City (5), walls, cliffs or the map's size keep every view of them close.
- **Hollowmere Manor's 48 tall yew hedges** lose their feet and the top half metre, no more.

**Pictures.** `far-plants-views.json` holds a view of 17 of these plants, at most one tree and one hedge a map, as data: map,
plant, eye, target, field of view and distance, once from just beyond Low's distance and once beyond High's, and the feet of a
crouched player the plant hides from there. The places come from the measurement; pictures from them follow on this branch.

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
