# Far trees in their hill's haze: built (FAR-TREES-PALE)

Core-feel session, 25 Dec 2026. The owner's yes: GPT's MASTER, 18:56 UTC ("Apply B's proposed terrain haze only to distant trees, bushes, grass and rocks. Keep people, vehicles and smoke unchanged."). Branch `wip/far-trees-pale` 65c8e268e, on `wip/draw-round-6` b031d3405. The cause and the choice are on [the first page](README.md). No check, prepush or merge of main yet.

**In short:** far trees, bushes, rocks and grass have their hill's colours. With the plants hidden, the strip is the same to the last pixel with the change on and off, people and vehicles included (one first picture at night explained below); people before bushes stand out a little more or a little less, as the bushes behind them change (table). Far trees now stand out from their hill about as much as they do with no haze. Frame time on this machine: between 0.2 % less and 1.0 % more, more in 8 of 10 places. Inside smoke and under water nothing changes.

## What takes part

- **Yes:** everything drawn with our own plant and rock materials: trees, bushes, logs and rocks placed on a map (`env.*`), the ground's grass, flowers and pebbles, the wood round a map, near and far looks and the flat far stand-ins. All of them get it at one place, so a tree changing its level of detail doesn't change its haze: no step.
- **No:** people, vehicles, houses, crates and every other model, and plants from the prop packs (hedges, potted plants, the giant fern, cactuses, the dead tree). Those few stay a little paler far off, as today.
- **Smoke, water:** the new mixing holds in every map's own haze, with mist and weather, and is gone in anything thicker. Checked about 3 m before a bush, where it still shows faintly through the smoke: on and off are the same to the last pixel, in smoke (0.42) and under water (0.09).

![A bush from 3 m inside smoke, off and on, and the same place without smoke](built-smoke.jpg)

## 100, 200 and 300 m

![The strip on Low and High, before and after](built-strip.jpg)

The same strip as on the first page, one frame drawn with the change on, on again and off. "On again" was the same to the last pixel every time.

| | hill | spruce before | spruce after | oak before | oak after | person before the bushes, before | after |
|---|---|---|---|---|---|---|---|
| Low, 100 m | 40 61 23 | 20 25 19 | 18 22 15 | 25 33 21 | 23 30 16 | 8.4 | 7.9 |
| Low, 200 m | 43 64 27 | 24 30 27 | 18 23 16 | 33 42 32 | 25 34 19 | 31.9 | 37.7 |
| Low, 300 m | 47 68 31 | 32 40 39 | 20 25 19 | 42 53 47 | 28 37 23 | 11.4 | 19.1 |
| High, 100 m | 44 67 25 | 32 39 37 | 23 28 22 | 20 28 16 | 17 25 11 | 10.6 | 10.0 |
| High, 200 m | 48 71 29 | 34 40 36 | 28 33 26 | 44 54 44 | 37 46 32 | 34.1 | 40.2 |
| High, 300 m | 52 75 34 | 43 51 51 | 32 37 31 | 55 66 60 | 42 51 37 | 17.7 | 14.8 |

Colours are red, green, blue of 255; the last two columns are how far the person differs in brightness from what is round them.

How much each thing is lifted or not: the hill, the wall, the container and the car have the same colours on and off at all three distances. Of the four people only the one before the bushes changes, because the bushes do.

A different person stood there at each distance, so the rows cannot be compared with each other, and three people do not say how it is in general. On Low they stand out more at 200 and 300 m and slightly less at 100 m; on High more at 200 m and less at 100 and 300 m. It is the same for both sides of a fight.

## Night, split screen, a lost context, WebGPU

![Night, two and four players](built-views.jpg)

- **Night (200 m, Low and High):** no pixel changes by more than 6 of 255; people stand out as before (at most 0.1 of 255 different). On High the first picture with the plants hidden differed from all later ones by at most 2 of 255 on a strip of ground in front. That is not the change: drawn off, on, off, on, the second "off" is the same to the last pixel as both "on" pictures, and only the first one after loading stands apart.
- **Two players (Low 200 m, High 300 m), four players (Low 300 m):** right in every view; with the plants hidden, on and off are the same to the last pixel. The people before the bushes are out of view or too small to be measured there.
- **A lost context (Low, 300 m):** the picture after it is the same as before it, to the last pixel.
- **WebGPU (off by default in the game):** all 117 materials of the test page get ready, 23 shader programs hold the new lines, and the engine reports no error in them. **Seen since (26 Dec):** with the plants that carry two looks hidden (see below), the tree lab shows on WebGPU, and the change does there what it does on WebGL: where the two pictures differ, the mean goes from 74 80 69 to 71 77 61. Not seen: a whole match on WebGPU.

![The tree lab on WebGPU: nothing but the background; two-look plants hidden, before and after](built-webgpu.jpg)

**WEBGPU-9-BUFFERS, not from this change, older than it.** A plant that carries two looks in one mesh (summer and autumn oak, spruce, palm: `environment/envLooks.ts`) needs nine vertex buffers: position, normal, two uvs, colour, wind, the second look's colours, the copies' places and the copies' look. WebGPU promises eight and `engine.ts` asks for no more. The browser then throws away every frame with such a plant in it, so the picture is only the background or stays as it was. More looks would need more buffers still. Only with `?renderer=webgpu` in the address; the game never chooses WebGPU by itself. In the code at least since 8 Dec (this checkout's history begins there). The `webgpu` flow runs on GitHub and passes: where it stops looking, 3.0 to 3.7 s after opening here, both bad pipelines are already asked for and no error has been reported yet.

**Mended on its own branch** (`wip/fix-webgpu-buffers` 0ae5c2ef6, 02:32 UTC 12-26). Asking the adapter for more buffers can't help: Chrome's own source caps them at 8 on every graphics card (Dawn, `kMaxVertexBuffers`); Firefox allows 16. So on WebGPU a plant's looks keep a mesh each, one early return in `environmentVisuals.ts`; WebGL shares as before. The `webgpu` flow now waits for the device before it counts errors: it fails without the mend and passes with it. The lab stood 100 s, twice, about 5,650 frames, no error (before: 519). The price, on WebGPU only: 161 batches in place of 114 in this view.

![WebGPU before and with the mend](webgpu-mended.jpg)

## Four real maps

![Four maps, before and after](built-maps.jpg)

| | trees before | after | the same places with the plants hidden |
|---|---|---|---|
| Backwoods, Low | 25 30 21 | 23 27 17 | 38 57 22 |
| St. Jasper's, Low | 37 46 40 | 26 34 21 | 54 73 46 |
| Backwoods, High | 25 30 22 | 22 27 17 | 43 64 27 |
| Norman Shores, High | 58 56 44 | 51 49 36 | 22 29 13 |

Mean colour of the trees in the picture. "On" drawn a second time was the same to the last pixel on all four.

## Frame time and shaders

| | change on | off | difference |
|---|---|---|---|
| Strip, Low, 100 m | 321.4 ms | 318.2 ms | +1.0 % |
| Strip, Low, 200 m | 366.4 ms | 362.6 ms | +1.0 % |
| Strip, Low, 300 m | 462.3 ms | 463.1 ms | -0.2 % |
| Strip, High, 100 m | 1147.2 ms | 1146.2 ms | +0.1 % |
| Strip, High, 200 m | 1228.7 ms | 1226.9 ms | +0.1 % |
| Strip, High, 300 m | 1324.5 ms | 1320.4 ms | +0.3 % |
| Backwoods, Low | 782.0 ms | 775.8 ms | +0.8 % |
| St. Jasper's, Low | 659.0 ms | 657.0 ms | +0.3 % |
| Backwoods, High | 2411.9 ms | 2402.0 ms | +0.4 % |
| Norman Shores, High | 2254.4 ms | 2257.5 ms | -0.1 % |

Medians of 48 frames each way in turns (32 on the maps), software drawing. There is no graphics card here, so what a real one needs is not measured; per pixel of a plant it is a few sums and two square roots of a colour. Shader programs, a page loaded with the change against one loaded with `?perfoff=landhaze`: Low 112 and 112, High 151 and 152 (the count differs by one from load to load). No draw or picture is added.

## Tests

`packages/client/test/landHaze.test.ts`: 18 tests, 16 failed before the change (a leaf at 100 m already 8 of 255 off its hill). It takes the engine's own haze lines in both shader languages, with what our materials put in their place, and runs them as numbers: bark, leaf, rock, grass and stand-ins stay within 5 of 255 of the land on every shipped map in its own haze and hour; a model without our plugin keeps the engine's lines letter for letter; in smoke and water the result is the engine's to nine places. If an engine update moves those lines, it fails. The wider run: every test file that touches what changed since `wip/draw-round-6`, 253 files, 2,395 tests passed, 1 skipped (one server file could not load in my partial checkout at first; run on its own with the missing folder, its 4 pass). Types clean.

**A fault of mine on the way, mended in 65c8e268e:** the engine passes over a line that is to be replaced by nothing, so in the first two commits half of the cure was missing and trees were still too pale. The WebGPU run showed it, as it prints the shader text. The test now puts the text in through the engine's own code; 16 of 18 fail on the earlier commit. All pictures and numbers on this page are from 65c8e268e.

`?perfoff=landhaze` switches it off, so both can be measured from one build.
