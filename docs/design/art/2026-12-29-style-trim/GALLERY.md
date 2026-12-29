# River Gallery from a blank map, with what a player has (29 December 2026)

Lane B's list (`wip/stj-architecture` a89011f99, `docs/ancient-suns/river-gallery/steps-d.json`) with its style file, which only a developer can add, replaced by a style made in MapMaker. A private preview, kept outside the repository; nothing of it is in `maps/`. Run as a step list, not clicked through by hand.

**What changes in the list.** The gallery's dress (step 86) names Imperial Arena instead of the file's style, with the same materials. Right after it:

```json
{"op": "savestyle", "at": {"building": [1, 1]}, "name": "Jade hall"}
{"op": "styletrim", "style": "my_jade_hall", "band": "core.jade_band", "damp": "medium", "cornice": "role:trim", "drop": ["course", "plinth", "skirting"]}
```

The two houses are dressed in `my_jade_hall`. By hand: **Save as my style…** on the gallery's card; **Trim…** in Dress → Styles → My styles; then **Change style** on the houses.

**Result.** All 1,009 steps run, and the map opens. Its 428 pieces of own-style trim are the same as with the developer's file: place, size, material and tint. Against version 1 the 56 hand-laid band blocks are gone; terrain, starts and everything else solid is the same.

**Lane B's list, "Effects that need our code"**

| | Now |
|---|---|
| 1. Look D's three parts as switches, with the band's material | **Covered** by F2a and F2b: Save as my style, then Trim…. On walls made of blocks by F1 |
| 2. The dotted line on the damp foot; an end piece for the band at tall doors | **Open**, both. The band stops at an arch by itself, without an end piece |
| 3. A tint for a plain block | **Open** |
| 4. A river's colour and edge | **Open** |
| 5. The plants of the border forest | **Open** |
| 6. A carved face | **Open** |
| 7. A denser jungle crown | **Open** |

Found on the way and mended: a style saved from Imperial Arena keeps its plinth, which hides the damp base, and there was no way to take it out. Trim… has a tick for each other kind the style holds.

**Pictures.** `gallery-own-style.jpg`: front, from the steps, indoors, a house; High above, Low below (software renderer). It looks as lane B's version 2 does (their `pair-8-front-6m.jpg`, right). `f2-mapmaker.jpg`: Trim… open, the house in the style, two marked walls on their card, and the coping from on top of a wall.
