# Street lamps of our own, with glass that shines at night

27 December 2026, lane A, St. Jasper's helper session. CAMPUS-LAMPS in docs/QUEUE.md; the campus's requests 8 (the street lantern in black) and 26 (the glass glows from dusk to dawn), docs/map-briefs/st_johns/MAPMAKER_REQUESTS.md. Order: lane A's lead, 04:35 UTC. Built in-house; nothing bought, downloaded or generated. No old id points at the new pieces yet.

**In short:** three street lamps, each in black and in green, stand exactly where the old packs' lamps stood: same size, same collision, the same cover up to 2.4 m. By day their glass is plain and pale. At dusk it comes on over six seconds, with the city's windows and the outdoor lights, and stays steady until dawn. The pieces and the code change no map; St. Jasper's takes them with step 92 ([its page](../verify/2026-12-26-campus-expansion/LAMPS.md)).

## 1. The pieces

| Ours | In place of | Size (w × h × d, m) | Collides as | Looks | Triangles near / middle / far | The old piece, at any distance |
|---|---|---|---|---|---|---:|
| Cast-Iron Lamp Post, `kit.lamp.post` | Lamp Post | 0.495 × 3 × 1.101 | the post alone, as before | black, green | 332 / 220 / 86 | 352 |
| Cast-Iron Double Lamp Post, `kit.lamp.post_double` | Double Lamp Post | 0.495 × 3 × 1.721 | the post alone, as before | black, green | 480 / 304 / 116 | 572 |
| Street Lantern, `kit.lamp.lantern_post` | Lantern Post | 0.362 × 2.6 × 0.375 | its whole box, as before | green, black | 306 / 216 / 72 | 158 |

The "street lantern" of request 8 is the Lantern Post: 14 of them stand on St. Jasper's, and it is the pale one the request names. So there are three pieces, not four.

`node --experimental-transform-types --no-warnings docs/coordination/2026-12-27-campus-lamps/after.mts` counts all maps: 27 hold 209 of the old lamps. If they were ever switched, 21 maps would draw fewer triangles and 6 more, at most 2,228 more (`capitol_mall`, 26 lantern posts).

## 2. The same cover

`tools/content/compare-pieces.mts --pairs docs/coordination/2026-12-27-campus-lamps/pairs.json --table`, by the game's own rules:

| old piece | ours | boxes | ground it takes | people | bots' ground | sight | shots | worst side | gaps | material | submachine gun | rifle | precision rifle | over a limit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lightpost | `kit.lamp.post` | 1 → 1 | 1.54 | same | same | same | −11.9 +6.2 | 18.9 | 0.01 | energy | 0.8 → 0.75 | 0.8 → 0.75 | 0.8 → 0.75 | shots, gap |
| lightpost double | `kit.lamp.post_double` | 1 → 1 | 1.52 | same | same | same | −8.4 +5.9 | 12.5 | 0.01 | energy | 0.82 → 0.8 | 0.82 → 0.8 | 0.82 → 0.8 | gap |
| lantern post | `kit.lamp.lantern_post` | 1 → 1 | 1.21 | same | same | same | −13.6 +14.4 | 15.6 | 0 | concrete | 0.49 → 0.49 | 0.24 → 0.25 | 0 → 0.02 | shots |

The reasons beside the flags:

- **Shots and gap.** What flies past does so above 2.4 m, where the old post had a thick arm and ours has a swan neck. Below that ours is as wide or a little wider.
- **What the iron does to a round.** The old posts stopped every round and turned none aside, because the word "light" in their name put them in the class of force fields. Ours do exactly that by a surface type of their own, `cast_iron` (content/surface-types.json; lane A's lead, 27 December, 09:32 UTC). What changes is what one sees and hears: a hit leaves plate's mark, sparks and ring, where the old post was drawn and sounded as concrete.
- **Measured** with 486 rifle rounds at each post from 5 m, aimed 1.3 m above the ground in steps of 2.5 mm across the shaft: none of 468 that struck glanced off or went through, and where a round strikes both posts it ends at most 2.3 cm from where it ended at the old one. (For a few hours the posts had armour plate's class: 12 of the 468 glanced off, all of them among the 60 that struck at less than 20°, and the precision rifle got through the thin parts.) A test holds it (`surfaceTypes.test.ts`).
- **The lantern** keeps its class, concrete, so a round does what it does today.

## 3. The glass

How it works is in docs/LOOK.md ("Lamps' glass") and docs/CONTENT_PIPELINE.md ("Glass that shines at night"). What matters for a map:

- **It lights nothing round it.** That stays the job of a light entity in the lantern. St. Jasper's lamps have none today (the held list `draft-lamps.json`), so there the glass shines and the ground stays dark until those lights are placed. They would bring the map to 253 of its 256 lights.
- **Where the time stands still** it is lit under a night, dusk or space sky and dark under any other.
- **Reduce flashing.** Nothing blinks: a test plays an hour round dusk and finds no step larger than its share of the six seconds, and no change after. Filmed on St. Jasper's the glass only ever gets brighter, by at most 0.016 of full brightness in a quarter of a second. It is the same moment as the outdoor lamps, which the flicker check already has (`dusk`, flow `flashing11`).
- **It costs one material for all lamps**, whatever their paint, also when a lamp's file comes later than the others.

**Two older lamps of ours shine the same way** since 30 December 2026 (drawn on 27 December; the owner approved it: "Keep daytime glass and the existing light count"): the Lamp Post with Banner and the globe of the Fieldstone Gate Pier with Lamp. Size, collision and the look by day are as before, the glass in its old tone. From far off (past 70 and 60 m) both have a lantern of their own now, where the banner lamp was a bare post and the globe part of a rough block; without it they would go dark there. The globe has stone's finish, so it is a second material. **On other maps nothing changes:** only St. Jasper's has these two pieces, eight banner lamps (ten with steps 86 and 87) and two globes.

## 4. The pictures

- [The three lamps](2026-12-27-campus-lamps/sheet-lamps.jpg), old against new at noon, dusk and night, on High.
- [On St. Jasper's](2026-12-27-campus-lamps/sheet-campus.jpg): the 20 old lamps and ours on the same spots, on a trial copy of the map, at noon, dusk and night, on High.
- [Farther off, and on Low](2026-12-27-campus-lamps/sheet-far-low.jpg): 20, 35 and 60 m at night on High; near by at all three hours on Low; the parade walk on Low.

All of them were opened and looked at. They come from the game itself, drawn in software; not tried: a phone, a real graphics card.

What the pictures changed: the posts were too slim (cover), the first green looked black, the light too white at night, and the swan neck lost its shadow at noon because it was too thin.

One thing stays as it is: on High, from two metres off and in the shade, the lower part of a shaft can show a jagged dark edge. It is the sky's reflection on round painted metal (gone with the reflection off, not with the grain off), and the banner lamp has it too.

## 5. What was checked

On the pieces and the code alone, without the map:

| Check | Result |
|---|---|
| Typecheck, all four packages | exit 0 |
| Content rebuilt and checked | exit 0 |
| 137 test files that read kit pieces, the palette, the day cycle, the models or MapMaker's view | 1,880 tests passed, 1 skipped. One was red at first: the lock has to say how each lighter level was made, and the lamps' didn't; it does now |
| New tests: the glass in the game (dark by day, lit at night, as lit as the others when its file comes late, thawed when frozen, eased and steady), and the share of light in every model file | 8 passed |
| Light through the lamps' joints in the sun's shadow (`leaks.mjs` of the camp kit) | about 95 cm² at first, 9 (lamp post), 19 (double) and 3 (lantern) after the parts were run into each other; what is left is the thin necks |

Not run here: the whole suite, the browser flows, prepush. GitHub runs everything on a change to the kit.
