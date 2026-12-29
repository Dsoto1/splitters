# DRAW-CALLS: what a draw sends to the graphics card (13:15 UTC 12-29, perf session)

Counting only, no code changed. `wip/round-20261229d` aa9d7ef1a5, St. Jasper's, 32 v 32 Chaos CTF, High, 1500 by 750 points.

**In short**

- After our filter a draw in the main picture sends 8.8 calls, not dozens. Only 5 % of them repeat what the card already holds.
- In a profile, those calls are about an eighth of the page's time for drawing. The rest is Babylon working out what to send. So **fewer draws help more than fewer calls per draw**.
- The marks on the ground are the dearest thing of ours: 12 % of the main picture's draws, 21 % of its calls.

## How it was counted

- With a Mac Chrome's user agent, so Babylon runs without uniform buffers (`supportsUniformBuffers` false, checked).
- Every call was counted below our own filter (`glStateCache.ts`), so these are the calls the browser gets. 60 pictures, 26 apart; the eye stood where a bot stands, another one every 1.2 s, turned to the nearest enemy.
- Counts don't depend on the machine. Times below are from this machine without a graphics card, with the draw calls themselves left out. The price of a draw call on a Mac is not in them.

## 1. Calls in a picture

| | draws | calls | repeats |
| --- | --- | --- | --- |
| main picture | 328 | 2,872 | 141 |
| outside a mesh's own drawing: shadows, whole-picture steps, uploads | 85 | 1,249 | 39 |
| water's mirror, light tiles | 14 | 85 | 5 |

The owner's recording had 514 draws; here it is 427, since the places and the fight differ.

**Main picture, by kind of call:** textures 1,176 (602 `bindTexture`, 574 `activeTexture`); uniforms 524; vertex arrays and buffers 484; draws 328; `useProgram` 143; other state 217.

**Main picture, by what is drawn:**

| | draws | calls | a draw | textures | uniforms |
| --- | --- | --- | --- | --- | --- |
| marks (blood, scorch, oil, holes, their glow) | 38 | 592 | 15.6 | 231 | 136 |
| effects | 66 | 405 | 6.1 | 46 | 115 |
| props | 49 | 384 | 7.9 | 138 | 66 |
| characters | 36 | 377 | 10.6 | 234 | 56 |
| level | 35 | 243 | 7.0 | 115 | 24 |
| plants | 50 | 219 | 4.3 | 78 | 29 |
| held guns | 10 | 168 | 16.4 | 88 | 8 |
| pickups | 12 | 161 | 13.5 | 103 | 20 |
| sky, ground, water | 14 | 150 | 10.9 | 67 | 28 |
| own hands and gun | 4 | 70 | 17.6 | 45 | 12 |
| shots | 7 | 43 | 6.4 | 18 | 11 |

The groups come from the meshes' names; a few small ones are left out.

## 2. What is sent twice

- **Uniforms: none.** The filter catches every one.
- **Textures: 111 of 602 binds** put a texture where it already is. 52 are the sun's shadow map. Babylon remembers one texture for each place; the card keeps one of each type there, so Babylon binds again for nothing.
- **`enable`: 27 of 58.**

Not repeats, but close to it:

- **Seven textures that nearly everything shares** (a 256 by 256 map, the lights' data, the sun's shadow map, the light tiles, the table for shiny surfaces, a 64 by 64 map, the sky) are bound 276 times a picture, because each shader keeps them in another place. The shadow map sits in seven different places.
- **The camera's numbers** are the same all picture but go to each of about 71 shaders: `view`, `viewProjection` and the eye, 147 calls (with `vSliceRanges` 166).

## Outside the main picture

- **Our effects' buffers: 137 uploads a picture,** each of three calls (bind, send, let go): about 410 of the 1,249. Each part of an effect sends two or three small buffers.
- **Bones: 33 textures** a picture, 130 KB, one for each body.

## Where the time goes

| Page's time for drawing meshes, ms a picture (two runs each) | without uniform buffers | with |
| --- | --- | --- |
| all | 9.4 / 10.8 | 7.7 / 8.6 |
| of it: the browser's calls, without the draws themselves | 1.1 / 1.4 | 1.0 / 1.2 |
| of it: giving a material its settings (`bindForSubMesh`) | 4.5 / 5.3 | 3.5 / 3.9 |
| of it: asking whether it is ready | 1.4 / 1.6 | 1.4 / 1.4 |

The whole page was also about a tenth faster in the runs with uniform buffers. Set against that, the drawing gains about a tenth, not the fifth the table shows.

## 3. Three cuts, the dearest first

The expected savings overlap: marks hold a fifth of the main picture's texture calls. None is tried.

1. **Marks that have settled, drawn together** (`splatDecals.ts`). Today each mark is a mesh with a material of its own. Joined by look, 38 draws could become about 10: **28 draws and about 440 calls less** (an estimate from the counts). At this machine's 0.03 ms a draw that is about 0.8 ms. It is the largest build of the three. A mark still spreading, fading or burning stays alone, and so do marks on roads that need a stencil number of their own. How many are left to join has to be counted first.
2. **The seven shared textures in places of their own, and the filter for textures** (`glStateCache.ts` and one hook where a shader is made). **About 520 calls less** (268 binds and about 250 `activeTexture`), 18 % of the main picture's. Nothing seen changes. All materials gain, lane A's too, without their files being touched. Perhaps 0.3 to 0.5 ms here.
3. **One buffer for each part of an effect instead of two or three** (`godotVfx.ts`). **About 250 calls less** (83 uploads), a fifth of those outside the main picture. Perhaps 0.2 ms here.

I would begin with a count for 1 and build 2 meanwhile: it is safe and small.

## One question besides: uniform buffers on the owner's Mac

They save no calls (2,840 against 2,872) but spare Babylon work. Babylon turns them off for every Chrome on a Mac. By its forum that was because large models loaded slowly, some years ago, not because drawing was slow (https://forum.babylonjs.com/t/ubo-support-is-false-on-chrome-with-m1-mac/35503; users' posts, not documentation). An address option (`?ubo=1`) would let one recording on the Mac answer it, loading time included. Only that Mac can.
