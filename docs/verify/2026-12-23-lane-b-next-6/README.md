# The joined drawing round LANE-B-NEXT-6, played once together (23 December)

Asked for by lane B's lead. Built from exactly `8780b69b0` of `wip/lane-b-next-6`; MapMaker's moved road also from `f6c16b497`,
the round with its cure for copies made while a picture is missing (`76ce6740f`, `51509c312`), and `clouds-shade-stays.patch` on it. St. Jasper's and Sandgate as they are, Medium, 960 x 540, software
rendering, one player and three bots, *First person* on *Arms only* so that the sleeves are drawn. No code and no map changed here.

The round holds PICTURE-REFUSED with MERGE-HALF-LEFT, WALK-UNDER-FLOOR, HOLE-UNDER-ROAD, WARM-COVER-WALL and BORDER-EDGE-PAST.

![Four moments of the same match from five places, and a match after MapMaker](sheet.jpg)

## In a match

| | | Seen |
|---|---|---|
| Nothing lost | | 111 pictures and models in 115 requests; the level in 28 merged pieces; 14 materials of walks and roads |
| **Every first request lost**, by `<img>`, by the level's merging and for every character's model | **right** | one more request each (226), no stand-in left, 28 pieces; the pictures differ from "nothing lost" by 1.0 to 2.1 % of their points, all of it grass tufts and leaves in the wind (two matches with nothing lost: 0.3 to 1.3 %) |
| **Never served:** the lawn's picture, the cobbles', the sleeves', the leaves'; near and at the skyline | **right** | plain grey ground to the horizon, grey walks, grey sleeves, bare trees; six requests each, no page error. While both are missing, a cobbled walk through the lawn can't be told from it |
| **Served from 8 s on:** the roads' asphalt | **right** | there with its third request, before play began |
| **Then the line back** | **right** | six requests, one for each of the six pictures; nothing grey 3 s later: ground, walks and trees as with nothing lost. The sleeves come back in their own brown cloth, not in the look's yellow: a body made while its dye was missing stays undyed, the next one with these dyes asks again (as written in `content/characters.ts`) |
| **The walks' depth setting,** missing, recovered or merged | **right** | all 14 materials the same as with nothing lost, in every case: slope share 0, their own step |
| **The level's merging: one picture of it never served** (MERGE-HALF-LEFT, `329b7f8a7`) | **wrong on Sandgate** | **Nothing lit is drawn for the whole match:** no ground, no walls, no players, no gun, only the sky and the markers (`sandgate-merging-refused.jpg`, middle). 232 of 246 things in view wait for a picture that is gone, 30 s later the same. The clean-up threw away every picture the merged pieces' material names, and the clouds' shade is among them, which every lit material of the match shares. It shows only where another size was merged before the failing picture's: the campus merges its photographs first, so there it is right (pictures differ by 0.9 to 2.1 %). Not on main. **Mended by `clouds-shade-stays.patch`:** only what the merging made itself is thrown away. With it 0 of 107 things wait and Sandgate looks as with nothing lost (0.03 to 0.13 % of points differ). Its new test fails without the mend. An earlier version of this page called this row right, from counts of pieces and without pictures |
| **Left while pictures still wait,** the loading screen up | **right** | seven tries waiting, all gone with the match. One more request 2 s later, the last of the sleeves' dye, whose loading belongs to no match; then nothing for half a minute. 12 textures left on the card, as after any match. The campus again in the same page: complete, 28 pieces, nothing grey |
| **MapMaker in and out** after each of these | **right** | 190 meshes and 16 textures each time, as after a match with nothing lost; no page error |

**A character has no plain picture of its own.** All 231 are model files with their pictures inside; such a file is asked for again after 1.5 and 5 s, on main as here.

## In MapMaker

| | 8780b69b0 | 1b3f454b5 |
|---|---|---|
| **A road and two walks laid with no picture getting through, a point of the road moved, then the line back** | **wrong**: the cobbled walk and the brick walk both wear the road's asphalt until the next change to any walk (sheet, last row but one) | **right** (played on `f6c16b497`): road, cobbles and bricks each have their own picture as soon as the line is back, and keep it through eleven more moves; no page error |
| **MapMaker first, the server down for a minute and up again, the browser never "offline"; then a match from the menu in the same page** | **right**: the match asks again for all three missing pictures (the land's two and the leaves') and shows them | **wrong** (the cure's one line put into the built 8780b69b0 by the script): the match never asks for them itself; the land beyond the merged level is grey to the skyline and every tree is bare, 35 s later just the same. The lawn near you is right, since the level's merging fetches its own |

## A picture that failed all six times, later on

The lead's question: is it so that a later user of the same picture gets the stand-in from it, and nobody asks again until the browser says "online"?

- **Yes.** The six tries are over after 43.5 s; then nothing asks until "online" or until the texture goes.
- **MapMaker itself:** it keeps one texture a picture for as long as the page is open, so what is grey there stays grey. The same before the cure as with it.
- **New with the cure 1b3f454b5: the next matches in the same page.** Leaving MapMaker puts it away and throws nothing away, and every match shares its engine and that engine's textures. A match now finds MapMaker's missing picture by its address, and shows the grey for as long as it is played. On 8780b69b0 it asked anew. An ordinary match leaves nothing behind for the next one: its textures go with it.
- **The smallest way out, on paper:** [next-match-asks-anew.patch](next-match-asks-anew.patch), two lines and one test on 1b3f454b5. The missing picture gets an address of its own: its copies still find it, whoever asks for the picture itself asks anew. 24 of 24 tests of `pictureRetry.test.ts` pass with it; the new one fails without. In a real page (the two lines put into the built 8780b69b0): **right**, the match asks for all three pictures again, no stand-in is left, the land and the trees are there.
- **For what stays grey in MapMaker itself,** a separate choice: ask once a minute for as long as the texture is there (one line in `keepAsking`). Tried on a made-up network: the server back after a minute, the picture there 44 s later with one request; a file that never comes costs 65 requests in its first hour instead of 6. "Six requests at most" would no longer be true.

## Beside the round, on main as well

**A character whose model file never comes** (three requests in 6.5 s, then none) stands as a plain capsule in its slot's colour, its weapon beside it, until that player's next life. The failure is caught nowhere: `game/view.ts`, `this.characters.create(...).then(...)` has no answer to it, so the page gets an unhandled error, and outside test runs that is what opens the "Something went wrong" panel. Seen once here with `meshy_paladin.glb` refused; read in main's code (04b5b43ac, the same lines), not played there.

**Every change to a walk or road in MapMaker leaves texture objects behind:** 28 in the scene as laid, 36 after one move, 42 after two, 102 after ten more, before the round's cure as with it. The pictures on the card stay the same (39), so it is a growing list, not growing memory. `client/src/roadMeshes.ts` copies its material for every path and throws away only the material, not the copies of its pictures. The same lines are on main.

## To repeat it

Build the commit, serve it with `vite preview`, then from the repository's root:

```
BASE=http://127.0.0.1:9198 CASE=once PLACES=docs/verify/2026-12-23-lane-b-next-6/scripts/places-st_johns.json OUT=/tmp/look node docs/verify/2026-12-23-lane-b-next-6/scripts/joined.mjs
PROBE_URL=http://127.0.0.1:9198 NAME=before OUT=/tmp/look node docs/verify/2026-12-23-lane-b-next-6/scripts/road-moved.mjs
```

The cases and their settings are at the head of each script; two to five minutes a case.
