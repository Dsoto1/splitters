# Harlan Pryce: offices with two halves and two doors, landings one can tell apart

24 December 2026, campus session. **Drafted on a scratch copy; the map is unchanged.** The owner has approved this hall's look as pictured (24 December, 00:40 UTC), kept its wide
offices and asked for a hall that looks good and works (19:17 UTC, through lane B's lead). This page holds what changed since the pictures they approved
([the middle, piece by piece](../2026-12-24-pryce-middle/README.md)). Everything is MapMaker's own steps: `draft-pryce-hall.json` (32), `draft-old-showers.json` (19) and `draft-old-showers-pool.json` (10) in
`docs/map-briefs/st_johns/`; what the piece is made of stands in `HALL_PIECES.md`, "Offices, landings and washrooms".

| Picture | What it shows |
|---|---|
| [1-changed-places.jpg](1-changed-places.jpg) | the rooms that changed, as approved and now, the same camera and the same afternoon light (15:00), High; the last two rows on Low |
| [4-stair-arches-home.jpg](4-stair-arches-home.jpg) | the hall, the stair, both landings, the arches and the officers' home, as approved and now; the last row on Low |
| [2-plan.jpg](2-plan.jpg) | the second floor of the middle, as approved and now, with the way in at one door and out at the other |
| [3-washrooms.jpg](3-washrooms.jpg) | three washrooms elsewhere on the campus: the old showers of another pack and our own stalls |

## What one meets now

- **Every office has two halves and two doors.** At one end a desk on a rug with two chairs before it, at the other a long table with six chairs and a chalkboard. It was one desk on eight metres of bare
  floor behind one door: a dead end, good only for whoever waited in it. The furniture is cover in the middle of the room, it doesn't break, and one can walk round all of it.
- **Every floor has another office:** the duty officer's on the ground floor (orders, a telephone, ledgers, our flag furled), the chart room on the second (rolled charts, a large chart of islands nobody will find; the
  desk stands at the other end), a study on the top floor (books, a walnut bookcase, our crest).
- **One knows the floor by its landing:** an honours board and a trophy case on the second, the officers' pictures over two benches and our crest on the third. All of it stands clear of the doorways and the stair.
- **In each office hangs another officer,** painted, nobody's likeness. The first pictures of this draft had shown nearly black silhouettes in two places; the pictures here are the later ones
  (`patches/office-portraits.patch`).
- **The visitors' room and the duty room by the entrance have light,** the visitors' room a rug.
- **The arch stands free:** the two spruces that hid the windows beside it stand one window further out.
- **The stair belongs to the campus now:** black iron rails as on every other stair, a walnut board along each flight, plaster under the upper one. It had pale steel and bare pale boards.
- **The arches in the hall show their whole ring of stones.** They were made for a taller room, and the ceiling cut the ring off. They sit half a metre lower; the way through is as wide as before.
- **The doors of the officers' homes stand clear of the stair hole's rail,** 1.3 m further along the wall.
- **The bay window on the top floor has a seat to sit on,** with a red cushion. It was an oak box behind a couch, and from the street a dark strip under the lights. The couch faces the hearth from the west wall.
  (These four: `patches/pryce-details.patch`.)

## What was checked

| Check | Result |
|---|---|
| Bodies in three sizes between 55 places in the hall, by the game's own movement | 5,940 of 5,940 arrive, each size |
| Round the desk, round the long table, through the room from door to door, both ways, three floors | 18 of 18, each size, the largest too |
| Bots | a way between all 55 places; all 1,888 ways on the map found, 1 cm longer in the mean; flag to flag 257.73 m both ways |
| Is an office still a dead end? | no: with either door shut one gets out by the other (a test that fails with the old single door) |
| Double partitions | 93 of the campus's 96, as the owner decided; no half left over |
| The washrooms with our own stalls | all walks of small and standard bodies arrive, and they step into every stall and out; the largest body is wider than a stall, as it was wider than the old ones |
| Map check, traps for bots, dashed edges | 4 notes known from before, 0, 0 |
| Headroom on every way between the 55 places | 2.57 m at the least; the largest body is 2.12 m tall |
| Tests of the pieces and tiles, with the later details in | all pass (24 December, 23:54 UTC) |

## What it costs

| | Before this change | With it | Limit |
|---|---|---|---|
| Solid blocks | 2,764 | **2,780** (the stalls' thin partitions) | 3,000 |
| Props | 1,444 | **1,443** | 1,500 |
| Kinds of prop | 120 | **120** (one new, one old one gone) | 120 |
| Lights | 216 | **221** | 256 |

(Counted on 24 December, 23:55 UTC, on the copy with the chapel's new inside and outside and the first buildings, with the second set of campus pieces.)

## For later: the west wing's corner pier

One step after the landing (`draft-pryce-pier.json`, 25 December): the cream strip in the low wing's back corner takes the walls' stone.

![The corner before and after, on Low](5-wing-pier.jpg)

## What the pictures don't show

- They are software pictures: colours and shapes are the game's, the speed is not a phone's.
- The wide office keeps three partitions out that stood twice in the old hall. That is the owner's decision for this hall alone.
- Under the arches a pale patch shows at the keystone, and thin white lines between the stones. That is so under every stone arch of the game, not only here: the wall behind comes
  through. A cure is ready for lane A, which owns that file (`patches/arch-underside.patch`, request 38 in `MAPMAKER_REQUESTS.md`).
