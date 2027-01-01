# PINE-TOPS: a pine from afar is a bare pole with a feather on it

Core-feel session, 13:06 UTC 12-25. Found on the pictures of the forest border. On main too; nothing built. For lane A (the tree generator is theirs).

**What one sees.** Every forest around a map has tall pines and spruces whose upper third is a bare trunk with one big leaf-shaped card on top. Here Apex Ring on Low, from inside, west (enlarged twice and brightened):

![Apex Ring on Low: pines like lollipops](apex-ring-low.jpg)

**When.** A tree has three models and, beyond them, a flat picture. The fault is in the third model alone: from 42 to 84 m away on Low, 56 to 112 m on Medium, 70 to 140 m on High (shorter in split screen). Nearer and farther the same tree is whole, so it also changes its outline twice as one walks toward it.

**Why.** `content/environment/conifer.json`, the third entry of `lods`: `"sprays": 0.4, "minSprays": 0`. A branch gets `round(length × 0.4)` needle cards, so every branch shorter than 1.25 m gets none, and near the top all are shorter. What is left there is the tip's own two cards, drawn 2.2 times as large. The mountain pine has `"minSprays": 1` and is right.

| tree | triangles in the third model | with one card on every live branch |
|---|---|---|
| tall pine | 138 | 190 |
| spruce | 174 | 286 |
| larch | 134 | 176 |
| cypress (a bare pole, no needles at all but the tip's) | 68 | 386, over the budget of 300 |

**Tried on a copy of the recipe** (the generator's own code and its own small renderer, outside the game): `"minSprays": 1` makes the crowns whole; with `"sprayScale": 1.6` in place of 2.2 or so they also keep the second model's outline. The cypress needs a card on every second branch, or a higher budget; no shipped map has one placed today, but MapMaker offers it.

![Second model, third model today, with one card on every branch, the same with smaller needles, the far picture](models.jpg)

**Not known yet:** what it costs on a map (Backwoods has the most such trees in view), and how it looks in the game. It changes only what is drawn: no collision, no cover, no file of a map. The models, the lock and the generated table are made anew by `node tools/content/environment.mjs`.
