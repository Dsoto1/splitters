# The grounds: walks, beds, trees

24 December 2026, Architecture session, for lane B's lead. Game pictures of the team's common copy with my DeVarne and halls lists, both of my
scripts and the campus session's drafts on it; **nothing here is on the map.** The reference photos are described in
`docs/map-briefs/st_johns/OWNER_NOTES_2026-11-21.md`.

**Seven walks that stopped in the grass now end at a door, at a road or at one another, the gym's front door has a walk, and 28 walls of the halls
have planting at their foot.** I recommend all seven lists. Together they cost 14 solid blocks, no prop, no kind and no light.

| List | Steps | What it does | Solid blocks | Sheet |
|---|---|---|---|---|
| `steps-walks.json` | 19 | Seven walks go on: Lantern Hall's brick walk across the green to DeVarne's gate tower; the three round the flagpole, which now meet; the one past Harlan Pryce's west porch, now to its double door, with a landing over the ditch there; the cairn's drive, into the road at both ends; the north-east drive, to the long house's back door | 1 | [40](40-walks.jpg) |
| `steps-walk-gym.json` | 7 | The gym's front door opened on bare grass. The cobbled walk past Aldergrove goes on across the road to it, and the lawn before the door is levelled to its floor | 0 | [40](40-walks.jpg) |
| `steps-beds-mulch.json` | 26 | Mulch at the foot of 13 walls, 279 m in all: one low strip a wall. It also covers the dark gap where the lawn dips at a wall | 13 | [41](41-beds-street-and-green.jpg), [42](42-beds-east.jpg) |
| `steps-beds-plants.json` | 404 | Small shrubs and tufts along 28 walls, the 13 among them | 0 | [41](41-beds-street-and-green.jpg), [42](42-beds-east.jpg) |
| `steps-beds-flowers.json` | 136 | Red and white flowers before the shrubs on the front sides | 0 | [41](41-beds-street-and-green.jpg), [42](42-beds-east.jpg) |
| `steps-oak.json` | 1 | An oak that grew through a stone wall by the playing fields stands two metres off it | 0 | [43](43-above-cairn-oak.jpg) |
| `steps-cairn-flowers.json` | 44 | Real red and white flowers on the bare soil of the cairn's bed | 0 | [43](43-above-cairn-oak.jpg) |

The same views [on Low](44-grounds-low.jpg).

## To decide

1. **The two walk lists touch lane A's ground** (paths and roads). They use steps the build tool has and change no code. My recommendation: take
   them with the beds. The beds stand the same without them.
2. **The gym's walk is new;** the others only finish what was there. So it has a list of its own and can be left out.
3. **Harlan Pryce was approved by the owner without beds.** Its street front and front door are the first and third row of sheet 41.
4. **On the street the flowers cost more draws than the shrubs and tufts together** (below). I would keep them; if draws run short,
   `steps-beds-flowers.json` is the list to leave out first.

## What it costs

| | Before | After | Limit |
|---|---|---|---|
| Solid blocks | 2,786 | 2,800 | 3,000 |
| Props, kinds, lights | 1,495, 117, 218 | the same | 1,500, 120, 256 |
| Draw estimate | 128 | 130 | 136 |
| Plants, and their variants | 244, 10 | 828, 12 | 4,000, 24 |
| Map file | 840 KB | 993 KB | 3 MiB |

Counted on the common copy with my DeVarne and halls lists and the campus drafts, without the two scripts. **My own budget is used up:** 40 of 40
solid blocks, 2 of 2 props, 2 of 4 lights. My turret script gives 60 blocks back when it lands.

**Measured in the game** at the same five places, visited in the same order, before → after:

| Place | Draws, High | Draws, Low | Thousand triangles, High | Thousand triangles, Low |
|---|---|---|---|---|
| Harlan Pryce's street | 527 → 576 | 424 → 470 | 1,919 → 1,941 | 1,347 → 1,365 |
| Aldergrove's court | 334 → 353 | 223 → 237 | 1,267 → 1,281 | 803 → 813 |
| The brick walk, from Lantern Hall | 428 → 459 | 309 → 338 | 1,629 → 1,648 | 1,147 → 1,161 |
| Above the gym's walk | 439 → 451 | 230 → 239 | 1,998 → 2,006 | 738 → 742 |
| Above the green | 414 → 440 | 298 → 323 | 1,628 → 1,638 | 1,142 → 1,155 |

That is 12 to 49 draws more on High (3 to 9 %) and 9 to 46 on Low (4 to 11 %); the triangles grow by 1.3 % at most. On Harlan Pryce's street,
where it is most, I hid one kind at a time: without the flowers it is 32 draws fewer, without the tufts 14, without the shrubs 9.

To download, the gravel's two pictures are new to this map, about 155 KB, and the two flowers, 9 KB.

## For whoever applies them

- In the order of the table, all in one run with one seed; the plants stand on the mulch. The run takes about 25 seconds.
- **A strip's top lies 6 cm over the highest ground under it, and must.** At 4 cm the game took the ground for one that would show through,
  lowered it by a quarter of a metre, and the lawn beside it sagged (`settle.ts`, `terrainUnderFloors`: ground within 5 cm of a slab's top goes
  under it). As they are, the strips move no ground.
- DeVarne's held court (A7) applies before or after these lists. The held hedges and banks (C3) apply after them, and none of my plants stands on
  a held walk or in a held hedge.

## Rules I held the beds to

- **Nothing to hide behind, no new blind corner.** The game hides a player from bots only inside a bush that reaches over their eyes. All 222
  shrubs were tested over their whole width: they hide someone lying down, nobody who crouches or stands.
- The plants are not solid, so they block no way and no shot. No shrub stands within 2.2 m of a doorway.
- A strip is a step of 5 to 23 cm at its outer edge. Footsteps on it sound of gravel.

## What I still fault

- **The strips are level, the lawn is not.** At Harlan Pryce's west corner and Aldergrove's south end the outer edge stands 22 and 23 cm over the
  grass, and its gravel side shows. By the wall some ends stand higher; tufts stand before those.
- **The mulch is gravel, coloured brown.** From close by it is small stones, not bark, and on Low it turns reddish in the sun. The other
  materials I tried looked worse.
- **Fifteen of the walls have plants without mulch,** for want of blocks. The 60 the turret script saves would pay for twelve of them. The other
  three slope too much for a level strip: Aldergrove towards the road, DeVarne's south-east end, Lantern Hall's south end.
- **On sides in the shade the beds nearly vanish:** Harlan Pryce's front door, Wexcombe's and the gym's north sides, DeVarne beside the main
  entrance.
- The shrub is the game's leafy one at half its size, looser than the clipped ones in the photos.
- The cairn's bed keeps its flat yellow and purple blocks; they are part of the piece.
- **The trees keep their bare trunks in the grass.** I tried earth at the foot of 34 of them and left it out: on High it hardly showed, on Low
  painted ground has hard edges and each tree stood on a brown mat.
- The brick walk climbs over the mound in the green. The porch's walk ends in a point beyond the landing.

## Seen on the way, not mine to change

- **Two walks in front of DeVarne end 3 m apart** on the grass. The held court closes that gap.
- **The pool's two walks** stop 10 and 40 cm short of its paving (the athletics session's ground).
- **Doors without a walk:** Brennock's west end, Wexcombe's east end, the houses south of the street. The build tool has steps to move and
  lengthen a walk, none to draw one; MapMaker's own path tool can.
- **Three oaks stand inside the lines of the drill field.** They give cover on an open field; I would leave them.
- Of the three drives my first page named, one ends at the long house's back door now. The other two run to the map's edge and stop with it.

## Tested

- **Walked** with the game's own movement along the ways bots take, both ways, walking and running, in all three sizes: from the street, over the
  mulch, along each new walk and through the doors at its end. All 1,236 walks arrive.
- **Thresholds** at the new ends, ground against floor: the gym's arch and Harlan Pryce's porch within 6 cm, the long house's back door a step of 11 cm.
- **Every end of every walk** checked against doors, paving and other walks. Still open: the ones named above, the church's (on my first page) and
  the map's edge.
- **Seams:** 236 places on the whole map, before and after. **MapMaker's map check:** the same two notes as before.
- **Nothing else moved.** Of all that was on the map, only the oak, the lamp by the cairn's drive and one pickup by the flagpole have a new place, and
  all three are steps in the lists.

## Not proven

- Real graphics cards and phones: the pictures come from a software renderer, and nothing was timed.
- **Bots that drive.** They follow only ways at least 4 m wide (`bots/guides.ts`), so the walks don't concern them. Two of the ways I changed are
  that wide: the cairn's drive and the drive to the long house, which now leads up to its back door. Worked out with the game's own rule, a
  vehicle bound for a place behind that house can leave the way right at the door. The nearest vehicle stands 90 m off; I did not watch a bot
  drive there.
- How the beds look in another season or at night.
