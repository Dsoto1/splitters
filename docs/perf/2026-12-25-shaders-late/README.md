# Shaders that came after the loading screen (SHADERS-LATE, perf session, 25 Dec 2026)

Asked (QUEUE): which effects' shaders are still built after a match has begun, does a slow phone do the same, and can the
warm-up go on for them behind the first seconds of play? The loading screen isn't to get longer for it.

**Answer.** At a phone's settings one to five came late, each for a thing the warm-up had never drawn the way play does, and
always after the warm-up was over, so waiting longer would not have helped. All of them are cured. The loading screen builds
**20 % fewer shaders** than before on Low and **26 to 28 % fewer** on High, because it no longer builds the ones nobody ever sees.
So the warm-up needn't go on for the late ones behind the first seconds of play: they are in it now, and it still ends a little
sooner. A real phone is still to be looked at: everything here is software drawing.

## What came late

Watched: whole bot matches, up to 200 s after the warm-up (on Low Breakyard, Pantry Raid and St. Jasper's, on High Market Town);
every one of the 40 kinds of projectile the game has, made one by one in a match whose warm-up was over; and 90 s in which the
player does in turn all that hands and feet do (walk, sprint, aim, fire, line up a throw and throw, reload, hit, jump, crouch, lie
down, the second trigger), on Breakyard at Low and Market Town at High: nothing after the warm-up but the arms a seat or a shield
will show, built out of sight (since ARMS-BEHIND, below, they are part of the warm-up).

| shader | when | why the warm-up missed it | now |
|---|---|---|---|
| the first-person arms | your first death | the frame you die in counted as "the camera has left your eyes", and that asked for the arms: their file fetched and their shader built, to show them for one frame of the next life | not asked for (`firstPersonArms.ts` `armsAlone`) |
| a bullet's streak | the first shot in view | its tint is in the shader only from its second frame on, and nothing drew one before | one drawn while the match loads |
| the outline of a burning, poisoned or slowed fighter, the ice round a frozen one | the first | never drawn before | the same (`warmAuras`) |
| a parachute | the first jump | it breathes, a hundredth wider than high: another shader than the still one that was warmed | the breath no longer counts for the light |
| an oil patch that has burnt out | the first | its sky reflection is taken off, and Babylon left half of the reflection's lines in the shader | asked for afresh: the scorch's own shader |
| a crack in glass | right after the warm-up | see "Seen on the way" | cured with it |
| a pickup of an unusual kind (a molotov's bottle, rag and fuel) | the first one dropped | warmed as held in a hand, not as one of a batch | asked for both |
| on Medium and High, a grenade in the air (one shader for each of its materials), a rocket, a spear | the first one thrown or fired | copied from the file's own meshes, which never join the scene, so they caught no shadows: a shader nothing else has | copies of the merged model, as hands and pickups have it. They catch shadows now, like the same thing on the ground (`grenade-shade.jpg`) |

## What was built for nothing

While a match loads, the scene asks every mesh whether its shaders are built, and being asked is what builds them. Babylon asks
each mesh as it stands at that moment:

- **An effect with no particle out yet** (19 to 23 a map), a batch of trees with none at that distance, a hidden template: a
  plain shader that never draws. The one it needs came when the first particle was out.
- **A shape that only casts a shadow:** its main shader too, though no camera draws it.
- **Small and large meshes of one material:** two shaders, the same letter for letter. The line between them says how wide the
  mesh's indices are, and only WebGPU reads it (2 to 12 pairs a map).
- **Everything new:** Babylon announces a new mesh or material a moment after it is made. What a frame made and drew was drawn
  once without shadows and without the clouds' shade, in shaders of its own: 33 of 223 on Market Town, 23 of 177 on Breakyard (High).

One shader built by that last accident is needed after all: your gun at full aim, when the gun's lens no longer stretches it (the
flow `warmvariants2` found it missing). The warm-up asks for it by name now, as for a gun in a pickup's batch.

Now each mesh is asked for the shader play draws it with (`game/askedAsDrawn.ts`), the two halves of a pair are one
(`indexSize.ts`), and what is new is dressed before it is drawn or asked (`game/newInScene.ts`). `?perfoff=askdrawn` asks the old
way, to compare on one build.

## Numbers

Software drawing, one machine, main 692049b8a ("before") against the branch ("after"). Counts are the same on a real card; times are not.

| | main | branch |
|---|---|---|
| **Built before play:** Breakyard, Low | 138 | **110** |
| Breakyard, High | 206 | **153** |
| Market Town, High | 260 | **187** |
| **First built after play began,** Breakyard, Low, 200 s | 1 | **0** |
| Pantry Raid, Low, 200 s | 5 (8, 13, 15, 173 and 177 s in) | **0** |
| St. Jasper's, Low, 160 s | 2 (one 33 s in) | 1 (6 s in, a far body, the warm-up still running) |
| Market Town, High, 120 s and 150 s | 12 (the last 15 s in) | 2 (both 0.1 s in, the warm-up still running) |
| **Never drawn** up to a minute after the warm-up: Breakyard Low, Breakyard High, Market Town High | 42, 57, 86 | 16, 20, 23 |

Play began (seconds after opening the page, main and branch in turns with nothing beside them, this machine): Breakyard on Low
25.3, 24.6, 25.6, 25.3 → **23.5, 24.1, 24.7, 25.1**; Market Town on High 40.7, 43.0 → **38.1, 39.2**. That is less than the
counts promise, because **the end of the warm-up waits for pictures, not for shaders:** on Breakyard its last four to six seconds go
by without one, while the characters' pictures come in, two a drawn frame (VEIL-DRAWS in QUEUE). What a phone saves only a phone can
say: a shader costs more there, a drawn frame less.

## Seen on the way

- **A crack and half a bullet hole stood at the middle of the map** (LONE-CRACK). Cracks and holes are each one mesh drawn by
  instances; with none to draw, Babylon draws the mesh itself, at 0, 0, 0. The crack showed on every map with glass. Cured here and,
  so that it can ride early, on `wip/fix-lone-crack`.
- **The ball that casts your own head's shadow** in full-body first person was drawn every frame, writing nothing. It is in the
  shadow map only now.
- **A creature's skin had no hands** in full-body first person until your first death (the same accident that fetched the arms).
  It has them from the start.
- **Guns nobody can get are fetched while a match loads** (PICKUPS-AS-PLACED, not cured here): a map's pickups are drawn as the map
  places them until the host says what they hold, so on the 21 maps whose weapon set puts something else there those models are
  fetched, unpacked and thrown away: 4 to 10 MB on 13 maps (Market Town 5.8, Pantry Raid 4.1).

## Left

- **A real phone.** What to look at: a recording there (F3, or the private page) names every shader built in play; with this branch
  the list should be empty after the first second. Loading with and without `?perfoff=askdrawn` gives the time saved.
- **A machine as slow as these** still opens the game on High before its warm-up is over (the gate's 25 s stay). What comes then is
  bodies and guns, the same as before, only sooner.
- **The arms alone** (a vehicle's seat, a shield's guard) are made behind the loading screen, and only in a match that has one of the two
  (33 of 90 maps have a seat). They used to come by accident, with your first death. **ARMS-BEHIND (2026-12-25):** for a day they were
  made out of sight 4 s after the warm-up. That built a shader in play on High for some looks (`warmvariants2`, on a machine where it
  fell into the fight), and on every quality held one frame up for about 200 ms: the first arms made are dyed on the page, pixel by
  pixel (`content/dye.ts`). Measured on St. Jasper's with the graphics card's work left out (a usual frame: 17 ms on Low, 19 on High):
  the longest frame round them 207 and 236 ms, 197 and 231 without `KHR_parallel_shader_compile`. Now nothing is left for play. The
  first seat you get into then takes one frame of 107 to 124 ms on Low (226 before SHADERS-LATE), 199 on High; the shader built there is
  the vehicle's cockpit, not the arms.
- **COCKPIT-WARM (2026-12-25):** the cockpits of the vehicles on the map (22 of 90 maps have one) are made and drawn by the warm-up and
  kept, so the first one you look out of is only shown. St. Jasper's, the troop buggy, the graphics card's work left out, three pairs:
  the longest frame as you get in 134, 114, 128 → 71, 83, 80 ms on Low and 177, 169, 171 → 91, 101, 103 on High, the shader built then
  1 → 0. Until the loading screen goes: Low 21.2, 20.7, 21.9 → 21.9, 21.9, 20.4 s, High 26.7, 28.4, 26.9 → 27.1, 28.6, 26.7.
- Not touched: the order of the warm-up, its waits and the gate's limits.

Tests: `askedAsDrawn`, `indexSize`, `newInScene`, `lateShaders`, `armsAlone` (each fails on the old code), `glassVisuals`,
`warmDraws`, `blockHoles`.
