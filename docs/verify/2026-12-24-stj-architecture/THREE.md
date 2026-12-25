# Roads, court and post office

25 December 2026, Architecture session, for lane B's lead. Numbers 2, 3 and 4 of [the walk](WALK.md), as three step lists on the
team's common copy (`b39e97c6f9f0`). **Nothing here is on the map.**

**The court has a newer version with a real fence in place of the hedges: [COURT.md](COURT.md).** `steps-court.json` is that version now; what this page says
about the court, its numbers and pictures is about the hedges.

**[Roads, before and after](73-roads.jpg)** · **[junctions](74-road-junctions.jpg)** · **[court](75-court.jpg)** ·
**[post office, outside](76-post-office.jpg)** · **[inside](77-post-office-inside.jpg)** · **[plans](78-plans.jpg)**

| List | Steps | Seed | Blocks | Props | What it does |
|---|---|---|---|---|---|
| `steps-roads.json` | 10 | 201 | 0 | 0 | Middle road and the cairn's loop in brick; six drives as gravelly tracks; the post office's two in cobbles |
| `steps-court.json` | 38 | 202 | +3 | 0 | Walls out, sixteen clipped hedges with two ways in, green court with white lines, one net across |
| `steps-post-office.json` | 82 | 203 | +1 | +2 | The old shell out; a brick house with a slate roof, a hall and a sorting room |
| `steps-post-office-drives.json` | 13 | 206 | 0 | 0 | *Taken out of the planting list on 25 December:* its west drive bends in to the gate, the east one goes |

In this order. All three together: 2,827 solid blocks (+4), 1,494 props (+2: the clock and a cabinet of drawers), 118 kinds, 225 lights,
258 tiles, estimate 131, all but the first two as before; the file grows from 975 to 992 KB. Content `28de6ce43a6d` in Capacity's check.
Of my 17 blocks 13 are left, of your reserve no prop. The doors are the building tool's own and cost no prop.

*Changed on 25 December, after the unit tests had run on the [map as it lands](LANDING.md):* the louvres of the post office's cupola are half a metre taller,
because a player had only 1.91 m of room under its cornice. Sheet 76 shows it.

## Two things that differ from the order

**The drives are not in the material called "gravel".** In the game it is nearly white: 198 of 255 where the old concrete has 176. The drives would have
stayed as loud as they are. "Dirt" is what looks like a gravel track, brown with small stones, so six drives have that. The two at the post office are in
cobbles like the walks. One word per drive changes it back.

**The post office has two rooms, not three.** A third would have cut either the hall or the sorting room below what a match needs.

## What I see in the pictures

Every view looked at on High and on Low, 85 each; the rooms also at 22:00, on High.

- **Junctions:** brick meets asphalt, cobbles and the older brick walks without a gap or a step, near and far. The street's white edge line runs on across each
  mouth, as it did before.
- **Court:** reads as a tennis court from the street and from inside. The hedges stand 1.5 m high and follow the ground.
- **Post office:** reads as one from the door: long counter with an oak top, pigeonholes behind it, brass letter boxes under the clock, a bench; next door a sorting
  table with parcels, a second rack, drawers and crates by a wide gate. By night the two old lamps are enough to find one's way.
- **Flaws that stay:** the oak doors look nearly black from the north, in the shade, and have slits between their planks (the game's door drawing, with
  core-feel). On Low the pigeonholes look a shade greener than on High. No lettering says POST OFFICE: that takes a sign lamp, one light from the reserve, and no step can set its text yet.
- **A dark dotted line** along the middle of the map crosses the court. It was there before, [and I found where it comes from](#found-on-the-way).

## Can you shoot through the hedge?

No, it stops every round. Eight guns, fired in a real match from 4 and 10 m at somebody inside the court:

| Whoever stands behind it | Hedge | The old black walls |
|---|---|---|
| crouched | **0 of 512 hit** | 325 of 512 |
| standing, aimed at the chest | 16 of 256 | 162 of 256 |
| standing, aimed at the head | 208 of 256 | 162 of 256 |

So crouched one is safe and unseen; standing, the head shows over it. Through a way in 14 of 16 hit, as a control. Whoever runs at the hedge
and jumps gets over it, 432 of 432 in each of three body sizes, so the court is no trap. The two ways in are 2.6 m wide for a body, about 2 m between the leaves.

## Checked

Capacity's `check.sh` on 8083096d4, nothing failed:

- **Walks, both ways, small, usual and large body:** post office 216 of 216 between 20 places, court 128 of 128 between 13 places.
- **Loose bodies,** 144 small and 144 large in each, 20 s at random: none shut in, none caught. Least headroom 2.60 m.
- **Bots' ways:** 1,888 from 41 starts to 46 goals, all found, none lost, 8 cm shorter in the mean. Three are more than 5 m longer (at most 6.1 m, 212 to 218 m, to the
  launcher in the post office), sixteen more than 5 m shorter (at most 38.6 m, 61 to 22 m, the start behind the post office to that launcher).
- **Pickups and starts** in and beside the two places stand where they stood.
- Traps 0. Map check passes with the same four notes; it lists one more floating prop, the wall clock. No piece of the two old packs added. 93 of 96 partitions, as asked.
- **Draws:** the hedges add 3 on Low in the mean of eleven places near the court and the post office, 6 at the worst; counted from the map with `plant-draws.py`, not measured.

## Not proven

No real graphics card: every picture and time is this container's software. Nobody has played there; the shots and walks are the game's own code
without players. Real draws and frame times with the three lists aren't measured.

## Found on the way

**The dotted line.** On High, wherever the sun shines, a dark line one pixel wide runs across the whole map along x = 0, and by the same rule along z = 0; it shows on plain floors like
the court. The clouds' shade is a picture that repeats there, and it is read with sharpened (anisotropic) sampling: at the seam the four samples spread over
the whole sky and give its average. In the open page I set that one picture's `anisotropicFilteringLevel` from 4 to 1 and the line was gone.
One line for core-feel, after `shade.wrapU = …` in `packages/client/src/game/cloudLayer.ts`. Seen in software drawing only; a graphics card samples by the same rule.

**The dark walls in the shade.** [As it is, and with a quarter and a half more light from the sky](79-walls-in-shade.jpg), set in the page only, 15:00, High.

| | As it is | Sky × 1.25 | Sky × 1.5 |
|---|---|---|---|
| Harlan Pryce's north side: middle brightness, share darker than 40 of 255 | 39, 50 % | 52, 14 % | 66, 8 % |
| DeVarne's east side | 41, 37 % | 52, 17 % | 61, 7 % |

A quarter more is what I would take: the stone and the brick frames show, and the halls still throw a clear shadow. With half more the shadows on the lawns nearly go, because what
lies in the sun is already as bright as it can get. It is the light of every map, so it is no change for this map alone.
