# Far trees are pale on a green hill: the haze is mixed two ways (FAR-TREES-PALE)

**Built since then: [what stands on the branch, with pictures and numbers](built.md).** This page is the study before it.

Core-feel session, 25 Dec 2026. The cause, a cure tried on a running page, and what it does to everything else. **Nothing is built.** Pictures from `wip/belt-band` ceb769dc7; main has the same fault.

**In short:** the haze is mixed into land and walls one way and into trees another, so a dark tree 300 m away takes on 36 % of the haze's colour where its hill takes on 5 %. Two lines of shader text in our own tree material cure it, on High and on Low, without touching the engine. With them on trees, bushes, rocks and grass only, nobody gets easier or harder to see before a hill, a wall or a container; before trees and bushes people do look different from about 200 m on (mostly they stand out more). That, and the look of every wood, is the owner's to decide.

## The cause

Not the trees' pictures and not their light: the haze. The land, like every wall and floor, is drawn in Babylon's plain material, which mixes the haze in as display values. Trees, like all models, are drawn in its physical material, and there the engine mixes in linear light and first raises the haze's share (`fogFragment`: `#ifdef PBR fog=toLinearSpace(fog)`). On something dark that comes to seven times as much at 300 m, and to more than twenty times at 100 m:

| distance | a hill takes on | a dark tree standing on it takes on |
|---|---|---|
| 100 m | 0.6 % of the haze's colour | 14 % |
| 150 m | 1.3 % | 20 % |
| 200 m | 2.3 % | 26 % |
| 300 m | 5 % | 36 % |
| 400 m | 9 % | 46 % |

(St. Jasper's and Backwoods, haze 40. Worked out for a black surface; a dark leaf comes close to it.)

**The proof on real maps.** One frame drawn several ways, from the same eye at the same moment. Mean colour of all pixels that show a tree past the border:

| view | pixels of trees | as it is | without any haze | mixed as on the land | mixed as square roots |
|---|---|---|---|---|---|
| Backwoods, Low, north | 299,138 | 25 30 21 | 22 26 16 | 23 27 17 | 23 27 17 |
| St. Jasper's, Low, west | 45,646 | 38 47 41 | 23 31 17 | 26 34 21 | 27 34 21 |
| Backwoods, High, north | 304,985 | 25 29 21 | 21 26 16 | 22 26 17 | 22 26 17 |
| Norman Shores, High, east, sunset | 156,844 | 57 55 43 | 48 46 33 | 50 48 35 | 50 48 35 |

![Backwoods and Norman Shores, High, today and with the cure](maps-high.jpg)

![Backwoods and St. Jasper's, Low, today and with the cure](maps-low.jpg)

Taken from high up, over the border. Look at the wood's upper edge, at the single trees on the hill behind it (Backwoods: bluish today, dark with the cure) and at the row of trees behind St. Jasper's fields. "Mixed as square roots" is the cure as I would build it; it comes out like the land's own mixing to within 1 of 255. The first picture drawn once more at the end was the same to the last pixel in all four. On Norman Shores the trees towards the low sun stay bright with the cure as well: that isn't the haze, they are as bright without any (99, 84, 61 without, 101, 86, 63 with the cure, 104, 90, 68 today).

## Your three questions

**1. Can the cure sit in our own materials? Yes.** Two lines of shader text in a plugin of ours, as the wind, the leaves' light and the rocks already have one; the engine stays as it is. Every material of a tree, bush, rock or blade of grass, near, far and in a border wood, is made in one function (`environment/envMaterials.ts`, `get`), so the plugin goes in at one line. Mixed as square roots (`mix(sqrt(haze), sqrt(colour), share)`, then squared) it takes one power fewer than today and comes out all but the same as the land's own mixing: worked out for all 86 shipped maps with their own haze and hour and every distance up to 800 m, leaves, bark, rock, straw and snow stay within 4 of 255 of it (today a leaf is up to 71 away from it, bark up to 65). No draw, no picture and no number to the shader more. Tried on running pages by putting those lines into every tree, bush and rock material in use, in WebGL 2, the game's default. WebGPU, off by default, has the same two lines in its own language, so the plugin carries them twice, as our others do.

**2. What does it do to everything else at a distance?** A strip made for it: at 100, 200 and 300 m a hill, trees and bushes, a plastered wall, a container, a car and four people, looked at through a glass, St. Jasper's sky and haze. Left as it is, in the middle with the cure on trees, bushes and rocks only, right with the cure on every model.

![100, 200 and 300 m, today and with the two forms of the cure, High](strip-high.jpg)

How many of 255 levels the haze lifts each thing (the picture with it less the one without):

| | 100 m today | 100 m, cure on trees | 100 m, on every model | 200 m today | 200 m, cure on trees | 200 m, on every model | 300 m today | 300 m, cure on trees | 300 m, on every model |
|---|---|---|---|---|---|---|---|---|---|
| the hill | +1 | +1 | +1 | +3 | +3 | +3 | +6 | +6 | +6 |
| spruce | +16 | +5 | +5 | +9 | +2 | +2 | +19 | +5 | +5 |
| oak | +3 | +0 | +0 | +10 | +2 | +2 | +20 | +5 | +5 |
| bush | +2 | +0 | +0 | +9 | +2 | +2 | +18 | +5 | +5 |
| plastered wall | +0 | +0 | +0 | +0 | +0 | +0 | +0 | +0 | +0 |
| container | +3 | +3 | +1 | +11 | +11 | +3 | +22 | +22 | +6 |
| car | +5 | +5 | +1 | +14 | +14 | +4 | +24 | +24 | +7 |

How much a person stands out from what is behind them (difference in brightness, as a share of what it is without any haze):

| before | 100 m today | cure on trees | on every model | 200 m today | cure on trees | on every model | 300 m today | cure on trees | on every model |
|---|---|---|---|---|---|---|---|---|---|
| the bushes | 95 % | 89 % | 100 % | 91 % | 107 % | 99 % | 79 % | 66 % | 100 % |
| the hill | 91 % | 91 % | 100 % | 69 % | 69 % | 101 % | 54 % | 54 % | 100 % |
| the wall | 98 % | 98 % | 100 % | 92 % | 92 % | 98 % | 83 % | 83 % | 96 % |
| the container | 97 % | 97 % | 100 % | 91 % | 91 % | 101 % | 81 % | 81 % | 97 % |

**How often are people that far apart?** On the big open maps, much of the time. For every shipped map 400 places all over the ground bots walk, every pair of them asked for a clear view: on 27 of 85 maps more than one clear view in ten is longer than 100 m, on 22 more than one in four, on 7 more than half (Iron Maw 83 %, Apex Ring 75 %, Sandgate 66 %, Frost Basin 59 %, The Spillway 55 %, Norman Shores 54 %, Glacier Line 52 %); on 46 maps fewer than one in a hundred. (Places are spread evenly over the ground; people in a match seek each other out, so real fights are closer.)

**Does anybody get harder or easier to see at 100 to 300 m? With the cure on trees, bushes and rocks only:**

- **Before a hill, a wall or a container: nobody.** Neither the person nor what stands behind changes by a single level.
- **Before trees and bushes: yes, from about 200 m on, and not always the same way.** The leaves behind get darker and greener; the person stays as pale as every model is today. Difference in brightness (of 255) between a person and the bushes behind them, today → with the cure (without any haze at all):

| | 100 m | 200 m | 300 m |
|---|---|---|---|
| High | 10.6 → 10.0 (11.2) | 34.1 → 40.2 (37.4) | 18.1 → 15.2 (22.9) |
| Low | 8.4 → 7.8 (8.9) | 31.9 → 37.7 (35.1) | 11.2 → 19.0 (14.1) |

- At 100 m next to nothing changes. At 200 m the person stands out more on both (about a fifth more, 38 against 32 on Low, 40 against 34 on High), a little more than in clear air. At 300 m it is more on Low (19 against 11) and a little less on High (15 against 18). It will go by what the person wears and which leaves are behind; I haven't taken that apart. One person was looked at at each distance, so this shows that it changes, not by how much in general. It is the same for both sides of a fight.
- **How often that is the case** depends on the map. Every clear view of 100 m and more between two places people walk, carried on past the person: how many end in a tree, a bush, a rock or the wood at the map's edge (the rest in walls, on the ground or past the edge)?

| map | people 100 to 200 m away | people more than 200 m away |
|---|---|---|
| Fernwood Moon | 42 % | 53 % |
| Backwoods | 41 % | too few |
| Norman Shores | 30 % | 46 % |
| Primeval Park | 33 % | 22 % |
| Apex Ring | 15 % | 23 % |
| Coldwater Gulch | 19 % | 5 % |
| The Spillway | 16 % | 22 % |
| St. Jasper's | 17 % | 15 % |
| Eagle Spires | 12 % | 6 % |
| Sunstone Crag | 9 % | 6 % |
| Iron Coast | 7 % | 5 % |
| Citadel | 4 % | 2 % |
| Sunken Kingdom | 2 % | too few |
| Glacier Line | 2 % | 0 % |
| Capitol Mall | 1 % | 2 % |

**Why not every model, whatever one thinks of the far ones: smoke, water and fog use the same haze.** Worked out from the game's own thicknesses, for a dark person (60 of 255) against the haze's colour:

| where | distance | stands out today by | with every model mixed as the land |
|---|---|---|---|
| inside a smoke grenade's cloud | 2 m | 8 of 255 | 25 |
| | 3 m | 1 | 10 |
| | 4 m | 0 | 3 |
| under water | 10 m | 2 | 4 |
| the thickest weather fog (no shipped map has weather) | 50 m | 26 | 70 |
| | 100 m | 1 | 15 |

So people would be seen about half as far again through smoke and fog. That is another game, and I leave it out.

**3. On which maps does it show most?** How many of 255 levels the haze lifts a dark leaf, today and mixed as the land, worked out from every shipped map's own haze and hour. It shows where the haze is thick and pale and the map long: on 23 night and space maps not at all.

| map | haze | 100 m | 200 m | 300 m | trees placed, forest sides | clear views longer than 100 m, 200 m |
|---|---|---|---|---|---|---|
| Jungle Steps | 70 | 11, 2 | 34, 8 | 59, 17 | 66, 0 | 0 %, 0 % |
| Serpent Gorge | 60 | 9, 2 | 28, 6 | 50, 13 | 10, 0 | 0 %, 0 % |
| Verdant Ziggurat | 60 | 9, 2 | 28, 6 | 50, 13 | 7, 4 | 0 %, 0 % |
| Sunstone Crag | 60 | 9, 2 | 27, 6 | 48, 13 | 62, 0 | 37 %, 7 % |
| Glacier Line | 85 | 9, 2 | 27, 7 | 46, 16 | 21, 0 | 52 %, 10 % |
| Hollowmere Manor | 60 | 7, 1 | 24, 5 | 42, 12 | 17, 0 | 0 %, 0 % |
| Primeval Park | 60 | 7, 1 | 24, 5 | 42, 12 | 291, 0 | 37 %, 4 % |
| Sunken Kingdom | 50 | 7, 1 | 22, 4 | 40, 10 | 31, 0 | 16 %, 0 % |
| Coldwater Gulch | 45 | 6, 1 | 19, 4 | 35, 8 | 30, 0 | 24 %, 1 % |
| Fernwood Moon | 60 | 5, 1 | 18, 4 | 33, 9 | 130, 4 | 43 %, 4 % |
| Iron Coast | 40 | 5, 1 | 16, 3 | 31, 7 | 24, 1 | 47 %, 14 % |
| Capitol Mall | 35 | 4, 1 | 14, 3 | 27, 6 | 88, 0 | 41 %, 7 % |
| Norman Shores | 35 | 4, 1 | 14, 3 | 27, 6 | 339, 3 | 54 %, 17 % |
| St. Jasper's | 40 | 4, 1 | 14, 3 | 27, 6 | 185, 0 | 47 %, 8 % |
| Apex Ring | 35 | 3, 1 | 12, 2 | 23, 5 | 57, 2 | 75 %, 40 % |
| The Spillway | 35 | 3, 1 | 12, 2 | 23, 5 | 390, 0 | 55 %, 19 % |
| Backwoods | 40 | 3, 1 | 11, 2 | 21, 5 | 216, 4 | 23 %, 0 % |
| Citadel | 35 | 2, 0 | 9, 2 | 18, 4 | 90, 0 | 43 %, 3 % |
| Eagle Spires | 15 | 1, 0 | 5, 1 | 10, 2 | 226, 0 | 32 %, 3 % |

(From a script over all 86 shipped maps, not from pictures; the maps with ten trees or a forest side of the longer list.)

## What I would do

**Trees, bushes, rocks and grass only, and only after the owner has seen the strip above and the pairs from the real maps.** It is the smallest change that makes a wood match its hill, but it does change how people stand out before woods from about 200 m on, so it is the owner's to say.

- One plugin of ours more, put in at one line of `environment/envMaterials.ts` (`get`), with the two lines in both shader languages. People, vehicles, houses, crates and every other model keep today's mixing; so do smoke, water and weather.
- **Tests first:** the engine's two lines are looked up in its own shader text, in both languages, and the test fails if one of them is gone (else an update of the engine would switch the cure off and nobody would notice); and for every shipped map's own haze and hour a leaf, bark and rock mixed our way stay within 5 of 255 of the land's own mixing (4 worked out today).
- **Pictures:** the same views as above on High and Low, one with two seats; the time of a frame, alone and in pairs, although one power fewer can hardly cost anything.
- No number of draws, budget or limit changes.

If the answer is no, the page stays as the explanation and nothing in the game changes. A middle way (mixing half of the way) would only halve both effects, so I don't suggest it.
