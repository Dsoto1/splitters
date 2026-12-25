# The grounds: walks, beds, trees

24 December 2026, Architecture session, for lane B's lead. Game pictures of the team's common copy with my DeVarne and halls lists, both of my
scripts and the campus session's drafts on it, from a software renderer; **nothing here is on the map.** The reference is described in
`docs/map-briefs/st_johns/OWNER_NOTES_2026-11-21.md`.

**Nine walks that stopped in the grass or short of a door now end at a door, at a road or at one another, the gym's front door has a walk, and 28
walls of the halls have planting at their foot, 25 of them in a strip of mulch.** Ten lists; together they cost 26 solid blocks, no prop, no kind and no light.

**Where it stands:** eight of the lists are on the team's common copy since 23:10; the porch's walk waits for LAWN-EDGES. New since then: [the strip at twelve more
walls](#the-strip-for-twelve-more-walls), a list of its own, and the longer strip beside the gym's street door. The owner sees sheet 41 with the question of placement, because
Harlan Pryce was approved without beds.

**The owner likes the mulch strip** (24 December, their words: "i like that mulch strip, fyi"), so it stays as it looks now. That is not yet a yes to placing it; the lead
asks that with the pictures.

Also here: [every door and every end of a walk](#every-door-and-every-end-of-a-walk) with a drawing, [one bed tried in three ways](#one-bed-three-ways), and
[what a shrub hides](#rules-i-held-the-beds-to).

| List | Steps | What it does | Solid blocks | Sheet |
|---|---|---|---|---|
| `steps-walks.json` | 25 | Nine walks go on: Lantern Hall's brick walk across the green to DeVarne's gate tower; the three round the flagpole, which now meet; the cairn's drive, into the road at both ends; the north-east drive, to the long house's back door; the parish church's two north walks, square into its doors; the two north of the clock tower, which now meet | 0 | [40](40-walks.jpg), [94](94-walks-joined.jpg) |
| `steps-walk-porch.json` | 3 | The walk past Harlan Pryce's west porch turns to its double door, over a landing: a ditch 37 cm deep lies there. **LAWN-EDGES closes that ditch by itself;** with it in, leave the third step (the landing) out | 1 | [40](40-walks.jpg) |
| `steps-walk-gym.json` | 7 | The gym's front door opened on bare grass. The cobbled walk past Aldergrove goes on across the road to it, and the lawn before the door is levelled to its floor | 0 | [40](40-walks.jpg) |
| `steps-beds-mulch.json` | 26 | Mulch at the foot of 13 walls, 279 m in all: one low strip a wall. It also covers the dark gap where the lawn dips at a wall | 13 | [41](41-beds-street-and-green.jpg), [42](42-beds-east.jpg) |
| `steps-beds-mulch-2.json` | 35 | The same strip at 12 more walls, 177 m, with a tuft before each high end. After the first strips, before the plants | 12 | [48](48-mulch-twelve-more.jpg), [49](49-mulch-every-wall.jpg) |
| `steps-beds-plants.json` | 404 | Small shrubs and tufts along 28 walls, the 25 with a strip among them | 0 | [41](41-beds-street-and-green.jpg), [42](42-beds-east.jpg) |
| `steps-beds-flowers.json` | 88 | White flowers in eight tight groups beside the doors | 0 | [41](41-beds-street-and-green.jpg), [42](42-beds-east.jpg) |
| `steps-oak.json` | 1 | An oak that grew through a stone wall by the playing fields stands two metres off it | 0 | [43](43-above-cairn-oak.jpg) |
| `steps-cairn-flowers.json` | 44 | Real red and white flowers on the bare soil of the cairn's bed | 0 | [43](43-above-cairn-oak.jpg) |
| `steps-gym-portal.json` | 12 | My bed before the gym's new street door leaves the doorway free, and the strip of mulch runs on to the door's stone. The two maples there move with the gym's own landing. Only after Athletics' `steps-ways.json` | 0 | [47](47-gym-street-door.jpg), [49](49-mulch-every-wall.jpg) |

The same views [on Low](44-grounds-low.jpg).

## The strip for twelve more walls

![](48-mulch-twelve-more.jpg)

The same strip as the first thirteen: gravel in the same brown, its top 6 cm or a little more over the highest ground under it, one block a wall. No shrub moves; each stands on the mulch
where it stood in the grass. [Every one of them as it would look](49-mulch-every-wall.jpg). The pictures and the draws come from the common copy before 23:10's, the checks from the new one;
walls, strips and plants are the same on both.

| | Wall | Length | Outer edge over the grass, on average |
|---|---|---|---|
| 1 | Harlan Pryce, west wing towards the drill field | 20 m | 9 cm; 23 at the west corner |
| 2 | Harlan Pryce, the front wing's west side | 4 m | 6 cm |
| 3 | Harlan Pryce, east wing towards the drill field | 12 m | 9 cm |
| 4 | Harlan Pryce, the front wing's east side | 4 m | 7 cm |
| 5 | Harlan Pryce, the east end, up to its door | 9 m | 8 cm |
| 6 | Brennock, the court side | 9 m | 11 cm |
| 7 | DeVarne, beside the walk | 4 m | 9 cm |
| 8 | Aldergrove, the corner of the L | 6 m | 6 cm |
| 9 | The gym, north side | 40 m | 11 cm |
| 10 | The gym, right of the street door | 11 m | 10 cm |
| 11 | The gym, the east end | 32 m | 16 cm |
| 12 | The gym, the back wing's north side | 25 m | 9 cm |

- **Twelve blocks:** 2,811 → 2,823 of 3,000 on the common copy (content 8fe4eb004210 → ea25a63ab3bc). Of the 30 I may spend, 18 are left, 17 once the lookout is on. No prop,
  no kind, no light, and the draw estimate stays at 131.
- **Draws on Low at the two worst places:** none more. Harlan Pryce's street has 446 before and after, the brick walk 328; five places beside the new strips stay the same too
  (302, 181, 187, 159, 420). The game joins the strips with the first list's.
- **The strip along the gym's street side runs on to the new door's stone,** without a block of its own: it is the first list's strip, 8 m longer, with two shrubs and
  two tufts where the old washroom's door was. That step is in `steps-gym-portal.json`, because it needs Athletics' building.
- **Three walls keep plants without mulch:** Aldergrove towards the road, DeVarne's south-east end and Lantern Hall's south end slope too much for a level strip.

## The flowers once more: by the doors, and cheaper

88 white flowers in eight tight groups of eleven, each beside a door or a walk where somebody passes within about 4 m; none along the streets any more. **On Low they
cost 6 draws on Harlan Pryce's street, 28 before.**

Draws on Low, at 15:00:

| | Harlan Pryce's street | Brennock's street | Aldergrove's court |
|---|---|---|---|
| Beds without flowers | 442 | 229 | 231 |
| Before: red and white, 136 along the walls | 470 (+28) | 247 (+18) | 237 (+6) |
| One colour, the same rows | 458 (+16) | 241 (+12) | 235 (+4) |
| White, ten loose drifts at doors and corners | 452 (+10) | 239 (+10) | 233 (+2) |
| **Now: white, eight tight groups at doors** | **448 (+6)** | **233 (+4)** | **235 (+4)** |

- **What counts is not how many there are.** Each colour costs two draws for every 64 m square it stands in, one flower or fifty. So: one colour, few places,
  and there enough of them to be seen.
- **They stand** on both sides of Harlan Pryce's front door, of Lantern Hall's court door and of Aldergrove's court door, beside DeVarne's main entrance, and at the
  south end of Aldergrove's court side, where the roped walk passes.
- A flower is 30 cm wide; mine are 20 to 60 % larger and stand 35 cm apart. Groups of four, half a metre apart, were gone at ten metres.
- A quarter of the shrubs in red leaf instead of flowers would cost only 1 to 3 draws. I tried it; against the brown mulch it doesn't show.
- Capacity's trial of drawing planted flowers and tufts together over wider squares (`wide-squares.patch`) would bring these down further. The list needs no
  change for it.

## The gym's street door stands free

![](47-gym-street-door.jpg)

| Seen from | Free of trees, before | Now |
|---|---|---|
| Across the street | 53 % | 100 % |
| The road's bend in the east | 70 % | 88 % |
| The foot of the walk | 100 % | 99 % |

Worked out from the trees' measures, and looked at. Both maples stand 1.5 m before the wall's line, 9 m left and right of the door. No tree goes. The left
one keeps 3.5 m to the start place the owner chose at (157, −4.4), and 5.6 m to the middle of the walk.

**My own bed along that wall stood in the new doorway.** The list moves two of its shrubs off the door's stone and takes five plants out of the opening. Without
Athletics' building, leave the list out.

144 of 144 walks between nine places arrive, in all three sizes. 288 bodies let loose before the door for 20 seconds: none shut in or caught.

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
| 3 | One strip of mulch, our own generated shrubs and tufts on it (my lists) | 1, 0, 0 | 35 | 547 and 449 | a planted bed from near and far, on High and Low |

**My recommendation is the third.** I tried other painted grounds earlier (roots, packed dirt); they came out blotchy with round leaf spots. Of the
second there is no picture: the count rules it out before it is built. If you want to see one all the same, I build one wall's.

## What it costs

Counted with Capacity's `check.sh` on the common copy (content 9f7b0a5cbda7) and on the same copy with the seven lists that go in now (content d0231458e509):

| | Before | After | Limit |
|---|---|---|---|
| Solid blocks | 2,745 | 2,758 | 3,000 |
| Props, kinds, lights, tiles | 1,491, 116, 216, 250 | the same | 1,500, 120, 256, 1,500 |
| Draw estimate | 127 | 129 | 136 |
| Plants, and their variants | 244, 10 | 780, 12 | 4,000, 24 |
| Map file | 828 KB | 968 KB | 3 MiB |

The porch's walk adds one block when it comes; `steps-gym-portal.json` adds nothing. The second list of strips: twelve blocks and 8 KB, nothing else.

**Measured in the game** at the same five places, before → after:

| Place | Draws, High | Draws, Low | Thousand triangles, High |
|---|---|---|---|
| Harlan Pryce's street | 527 → 554 | 424 → 448 | 1,919 → 1,940 |
| Aldergrove's court | 334 → 351 | 223 → 235 | 1,267 → 1,281 |
| The brick walk, from Lantern Hall | 428 → 449 | 309 → 328 | 1,629 → 1,648 |
| Above the gym's walk | 439 → 445 | 229 → 233 | 1,998 → 2,006 |
| Above the green | 414 → 432 | 295 → 315 | 1,628 → 1,638 |

That is 6 to 27 draws more on High (1 to 5 %) and 4 to 24 on Low (2 to 7 %); the triangles grow by 1.3 % at most. On Harlan Pryce's street, where it is
most, the flowers are 10 of the 27 on High and 6 of the 24 on Low.

To download, the gravel's two pictures are new to this map, about 155 KB, and the two flowers, 9 KB.

## For whoever applies them

- In the order of the table; the plants stand on the mulch, so **both lists of strips come before the plants.** The common copy's `base.sh` gives every list its own seed;
  the second list of strips goes between `steps-beds-mulch.json` and `steps-beds-plants.json`. Put on after the plants, it would bury their feet.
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

- **The strips are level, the lawn is not.** At Harlan Pryce's west corners and Aldergrove's south end the outer edge stands 22 and 23 cm over the
  grass, and its gravel side shows. By the wall some ends stand higher; tufts stand before those. Brennock's strip beside the court walk ends in an open step of 13 to 17 cm.
- **The mulch is gravel, coloured brown.** From close by it is small stones, not bark, and on Low it turns reddish in the sun. The other
  materials I tried looked worse.
- **Three walls have plants without mulch,** because they slope too much for a level strip.
- **On sides in the shade the beds nearly vanish:** Harlan Pryce towards the drill field, Wexcombe's and the gym's north sides, DeVarne beside the main
  entrance. The strip is a dark line there.
- The shrub is the game's leafy one at half its size, looser than the clipped ones in the reference.
- The cairn's bed keeps its flat yellow and purple blocks; they are part of the piece (`kit.monument.island_bed`, 36 of them), not of any list here. A look without them
  and a list with real flowers are ready: [the bed round the cairn](WALK-FRONT.md#the-bed-round-the-cairn).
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
- **Light dots on the gym's brick wall beside the street door: it is the drawing, not a gap.** They stand only where the shared brick panels of the pool building meet, and those
  edges agree to 0.01 mm; the Gym Front has no part there. With every panel's edge 0.4 mm further out, all of them are gone: [the picture](51-gym-light-dots.jpg). That
  mend would be one line in the client (`cityVisuals.ts`, `instanceFacades`) for the brick fronts of every map; I tried it in the open page only. This container rounds sixteen times more
  coarsely than graphics cards do, so there should be few on a real one, which nobody has looked at yet.

## Tested

- **The twelve new strips,** in their place on the common copy of 23:10: `check.sh` finds nothing wrong. 172 of 172 walks onto, along and off them arrive in all three sizes
  (`places-beds-mulch-2.json`, 40 places); no bot's way is lost; 288 bodies let loose round the gym's end for 20 seconds, none shut in or caught. Every plant stands on top of its strip.
  One point of the ground sinks by 1 cm, under the strip at the gym's east end; no other moves.
- **Walked** with the game's own movement along the ways bots take, both ways, walking and running, in all three sizes: from the street, over the
  mulch, along each new walk and through the doors at its end. All 1,356 walks arrive (`places-grounds.json`, 35 places).
- **Bots' ways** over the whole map: 1,888 before and after, none lost; on average they are 7 cm shorter, none more than 9.9 m longer.
- **Thresholds** at the new ends, ground against floor: the gym's arch and Harlan Pryce's porch within 6 cm, the long house's back door a step of 11 cm,
  the church's doors 22 and 14 cm.
- **Every end of every walk** against doors, paving and other walks: 24 ends lay loose, 16 do now. Two of those are the gap before DeVarne, one lies
  before the health centre's door, the rest run off the map's edge.
- **Seams:** 236 places on the whole map, before and after. **MapMaker's map check:** the same three notes as before.
- **Nothing else moved.** Of all that was on the map, only the oak, the lamp by the cairn's drive and one pickup by the flagpole have a new place, and
  all three are steps in the lists.

- **Let loose:** 288 small and large bodies for 20 seconds at the doors, in the beds and on the walks: none shut in, none caught.

**`check.sh` ends with one failure, not from these lists:** 81 of the 96 partitions stand, where it asks for 93 since Harlan Pryce has its wide offices. The same 81 stand on the
common copy without my lists, and the finding is the same line for line.

## Not proven

- Real graphics cards and phones: the pictures come from a software renderer, and nothing was timed.
- **Bots that drive.** They follow only ways at least 4 m wide (`bots/guides.ts`), so the walks don't concern them. Two of the ways I changed are
  that wide: the cairn's drive and the drive to the long house, which now leads up to its back door. Worked out with the game's own rule, a
  vehicle bound for a place behind that house can leave the way right at the door. The nearest vehicle stands 90 m off; I did not watch a bot
  drive there.
- How the beds look in another season or at night.
