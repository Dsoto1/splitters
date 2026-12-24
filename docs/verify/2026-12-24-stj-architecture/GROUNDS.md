# The grounds: walks, beds, trees

24 December 2026, Architecture session, for lane B's lead. Game pictures of the team's common copy with my DeVarne and halls lists, both of my
scripts and the campus session's drafts on it, from a software renderer; **nothing here is on the map.** The reference is described in
`docs/map-briefs/st_johns/OWNER_NOTES_2026-11-21.md`.

**Nine walks that stopped in the grass or short of a door now end at a door, at a road or at one another, the gym's front door has a walk, and 28
walls of the halls have planting at their foot.** Eight lists; together they cost 14 solid blocks, no prop, no kind and no light.

**A plan was asked for first.** The lists went further than that before the word reached me: they are finished and checked, nothing is placed, and each can be
left out. What the plan asks is here too: [every door and every end of a walk](#every-door-and-every-end-of-a-walk) with a drawing, [one bed tried in
three ways](#one-bed-three-ways), and [what a shrub hides](#rules-i-held-the-beds-to).

| List | Steps | What it does | Solid blocks | Sheet |
|---|---|---|---|---|
| `steps-walks.json` | 24 | Eight walks go on: Lantern Hall's brick walk across the green to DeVarne's gate tower; the three round the flagpole, which now meet; the cairn's drive, into the road at both ends; the north-east drive, to the long house's back door; the parish church's two north walks, square into its doors | 0 | [40](40-walks.jpg) |
| `steps-walk-porch.json` | 3 | The walk past Harlan Pryce's west porch turns to its double door, over a landing: a ditch 37 cm deep lies there. **LAWN-EDGES closes that ditch by itself;** with it in, leave the third step (the landing) out | 1 | [40](40-walks.jpg) |
| `steps-walk-gym.json` | 7 | The gym's front door opened on bare grass. The cobbled walk past Aldergrove goes on across the road to it, and the lawn before the door is levelled to its floor | 0 | [40](40-walks.jpg) |
| `steps-beds-mulch.json` | 26 | Mulch at the foot of 13 walls, 279 m in all: one low strip a wall. It also covers the dark gap where the lawn dips at a wall | 13 | [41](41-beds-street-and-green.jpg), [42](42-beds-east.jpg) |
| `steps-beds-plants.json` | 404 | Small shrubs and tufts along 28 walls, the 13 among them | 0 | [41](41-beds-street-and-green.jpg), [42](42-beds-east.jpg) |
| `steps-beds-flowers.json` | 136 | Red and white flowers before the shrubs on the front sides | 0 | [41](41-beds-street-and-green.jpg), [42](42-beds-east.jpg) |
| `steps-oak.json` | 1 | An oak that grew through a stone wall by the playing fields stands two metres off it | 0 | [43](43-above-cairn-oak.jpg) |
| `steps-cairn-flowers.json` | 44 | Real red and white flowers on the bare soil of the cairn's bed | 0 | [43](43-above-cairn-oak.jpg) |

The same views [on Low](44-grounds-low.jpg).

## To decide

1. **The three walk lists touch lane A's ground** (paths and roads). They use steps the build tool has and change no code. My recommendation: take
   them with the beds. The beds stand the same without them.
2. **The porch's landing can wait for LAWN-EDGES.** Without that repair a walk ends in a ditch there. I would hold this list and take the other seven.
3. **The gym's walk is new;** the others only finish what was there. So it has a list of its own and can be left out. Its first step levels the lawn
   before the arch, 4 by 4 m with a soft rim, to the gym's floor: ground, not a floor.
4. **Harlan Pryce was approved by the owner without beds.** Its street front and front door are the first and third row of sheet 41.
5. **On the street the flowers cost more draws than the shrubs and tufts together** (below). I would keep them; if draws run short,
   `steps-beds-flowers.json` is the list to leave out first.

## Every door and every end of a walk

Traced on the common copy, 24 December: [the drawing](45-doors-and-walks.jpg), its numbers in the table. A door counts as "on a walk" when paving,
a walk or a road leads up to it. In brackets: metres over bare grass to the nearest walk or road.

**Of 54 outside doors 14 lie on a walk, one on the paving of the held court, 39 on bare grass.** My lists bring a walk to three of those.

| | Building | On a walk | On bare grass |
|---|---|---|---|
| 1 | Farmhouse | | porch (7), back door (20) |
| 2 | Brick house | | porch (30), back door (35) |
| 3 | Cottage | | porch (23), back door (21) |
| 4 | Gable house | | porch (20), back door (10) |
| 5 | Long house | | **back door (8): a drive in my list**; porch (18), garage (23), the garage's back (19) |
| 6 | Sentinel Chapel | west front, back door | south door (15) |
| 7 | Aldergrove | | south end (2), stair door (4), north wing (5), court door (8) |
| 8 | Gym and pool | | **the gym's front door (25): a walk in my list**; the pool's south door (15) and stair door (41) |
| 9 | Lantern Hall | front door | north door (14) |
| 10 | DeVarne | north door, gate tower | |
| 11 | Old parish church | both north doors; the walks stopped 75 and 25 cm short and turn into them in my list | west door (13), south door (17) |
| 12 | Harlan Pryce | front door, west porch on its north side | **the porch's double door (2): a walk in my list**; east end (10) |
| 13 | Brennock | north door | west end (6), stair door (11) |
| 14 | Wexcombe | clock tower | south door (4), north door (7), east end (10); one more on the held court's paving |
| 15 | Rectory | | porch (13), back door (23) |
| 16 | Hall | | street doors (12 and 9), south doors (16 and 8), west door (24) |
| 17 | Health centre | west door, east door | north door (8) |
| 18 | Post office | north side | west side (3) |

Coldbrook Gate's passage (8, −80) is no door, but the widest way in from the street, 5.6 m: grass on both sides, 11 and 7 m to the nearest walk.

**Ends that led nowhere**, x and z on the common copy. All others lie at a door, on a road, on another walk or at the map's edge.

| Where | What ended there | Now |
|---|---|---|
| (−9, −49) | Lantern Hall's brick walk, halfway across the green | goes on to DeVarne's gate tower |
| (−118, −3), (−136, 25), (−136, −31) | the three walks to the flagpole | meet there |
| (−152, −67) | the walk past Harlan Pryce's west porch | turns into its double door |
| (151, 138) | the north-east drive | goes on to the long house's back door |
| (61, −12), (35, −9) | the cairn's drive, cut off beside the road | runs into it at both ends |
| (115, −50), (127, −50) | the parish church's two north walks | turn square into the doors |
| (19, −54), (15, −59) | two walks before DeVarne, 3 m apart | the held court (A7) closes the gap |

**Which of the other 36 doors want a walk?** I would give one to the hall's street doors, to Coldbrook Gate, to Wexcombe's south and Brennock's west
door, to the pool's south door and to the porches along the two streets; the back doors are fine on grass. None of it is in my lists: the build tool
has steps to move and to lengthen a walk, none to draw a new one. MapMaker's own path tool can, or lane A adds the step.

## One bed, three ways

The wall is Harlan Pryce's street front, 64 m: [the sheet](46-bed-three-ways.jpg). Draws are at the first picture's place, High and Low; bare it is
525 and 424.

| | What it is | Blocks, props, kinds | Plants | Draws there | How it looks |
|---|---|---|---|---|---|
| 1 | Forest ground painted along the wall; MapMaker scatters by itself on it | 0, 0, 0 | 0 | 540 and 430 | **no bed:** a yellow-green band, paler than the lawn, one round red bush here and there. The edge is blurred on High and a hard line on Low |
| 2 | A whole bed as one in-house prop | 0, 28, 1 for all walls | 0 | not built | **cannot go in:** 9 props are free, and no kind once the chapel's outside is on |
| 3 | One strip of mulch, our own generated shrubs, tufts and flowers on it (my lists) | 1, 0, 0 | 83 | 577 and 470 | a planted bed from near and far, on High and Low |

**My recommendation is the third.** I tried other painted grounds earlier (roots, packed dirt); they came out blotchy with round leaf spots. Of the
second there is no picture: the count rules it out before it is built. If you want to see one all the same, I build one wall's.

## What it costs

Counted with Capacity's `check.sh` on the common copy (content 9f7b0a5cbda7) and on the same copy with the eight lists (5879af0a221f):

| | Before | After | Limit |
|---|---|---|---|
| Solid blocks | 2,745 | 2,759 | 3,000 |
| Props, kinds, lights, tiles | 1,491, 116, 216, 250 | the same | 1,500, 120, 256, 1,500 |
| Draw estimate | 127 | 129 | 136 |
| Plants, and their variants | 244, 10 | 828, 12 | 4,000, 24 |
| Map file | 828 KB | 982 KB | 3 MiB |

**These 14 blocks are the last of my 40** (porch 14, court doors 7, clock door 5). The court doors wait under A7, so 7 are free until they are placed, and
one more if the porch's landing waits for LAWN-EDGES. My turret script gives 60 back when it lands; nobody has counted on them yet.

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

- In the order of the table, all in one run with one seed (61071); the plants stand on the mulch. It takes about 25 seconds. Run twice, it gave the same
  map but for its id and time.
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
- The shrub is the game's leafy one at half its size, looser than the clipped ones in the reference.
- The cairn's bed keeps its flat yellow and purple blocks; they are part of the piece.
- **The trees keep their bare trunks in the grass.** I tried earth at the foot of 34 of them and left it out: on High it hardly showed, on Low
  painted ground has hard edges and each tree stood on a brown mat.
- **The church's west door stands 22 cm over its walk** (14 before, beside it), the east one 14 (9 before): one step up, as at a sill. A levelled spot as
  at the gym would take it away; I left the ground alone.
- The brick walk climbs over the mound in the green. The porch's walk ends in a point beyond the landing.
- Where my walks meet a road or each other they have the faults every join on the map has: [the page for lane A](JUNCTIONS.md).

## Seen on the way, not mine to change

- **Two walks in front of DeVarne end 3 m apart** on the grass. The held court closes that gap.
- **Three oaks stand inside the lines of the drill field.** They give cover on an open field; I would leave them.
- Of the three drives my first page named, one ends at the long house's back door now. The other two run to the map's edge and stop with it.

## Tested

- **Walked** with the game's own movement along the ways bots take, both ways, walking and running, in all three sizes: from the street, over the
  mulch, along each new walk and through the doors at its end. All 1,356 walks arrive (`places-grounds.json`, 35 places).
- **Bots' ways** over the whole map: 1,888 before and after, none lost; on average they are 4 cm shorter, none more than 9.9 m longer.
- **Thresholds** at the new ends, ground against floor: the gym's arch and Harlan Pryce's porch within 6 cm, the long house's back door a step of 11 cm,
  the church's doors 22 and 14 cm.
- **Every end of every walk** against doors, paving and other walks: 24 ends lay loose, 16 do now. Two of those are the gap before DeVarne, one lies
  before the health centre's door, the rest run off the map's edge.
- **Seams:** 236 places on the whole map, before and after. **MapMaker's map check:** the same three notes as before.
- **Nothing else moved.** Of all that was on the map, only the oak, the lamp by the cairn's drive and one pickup by the flagpole have a new place, and
  all three are steps in the lists.

**What `check.sh` marks as failed, none of it from these lists:**

- *pairs:* 81 of the 96 partitions stand, and the same 81 on the common copy without my lists.
- *headroom:* the same figures without my lists; two are tree trunks, at (112, −2) and (23, −28).
- *loose-large:* one of 144 spots is shut in, at (−98.2, 0.8, −83.2): inside a room of Harlan Pryce, between a bunk and a desk. Nothing of mine reaches
  into the room. My box touched it; it is cut back now. The spot is worth a look by Capacity.

## Not proven

- Real graphics cards and phones: the pictures come from a software renderer, and nothing was timed.
- **Bots that drive.** They follow only ways at least 4 m wide (`bots/guides.ts`), so the walks don't concern them. Two of the ways I changed are
  that wide: the cairn's drive and the drive to the long house, which now leads up to its back door. Worked out with the game's own rule, a
  vehicle bound for a place behind that house can leave the way right at the door. The nearest vehicle stands 90 m off; I did not watch a bot
  drive there.
- How the beds look in another season or at night.
