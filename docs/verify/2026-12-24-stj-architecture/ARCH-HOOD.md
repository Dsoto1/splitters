# ARCH-HOOD-STEPS: one ring of stones round an arch, on every dressed front

25 December 2026, the architecture session. **A patch for lane A, not applied anywhere:** `patches/arch-ring.patch`, against main `692049b8a`.
Lane B's lead has read it, passed it on and said yes to the brick at arched windows and to the open joints (15:25 UTC).
It also applies to main of 13:39 UTC (`98d6afb43`), to the next two trains' commits (`2160f2441`, `623eda7dc`) and to lane A's newest fix batch
(`wip/fixes-20261225-mapmaker`, `f8427a06c`), as checked at 15:05 UTC. On that batch its tests give the same result as on main.
Pictures from this container's software renderer.

![Four kinds of arch on High, today and with the patch](101-arches-high.jpg)

## What one saw

On a front that dresses its openings (a hood over a door, brick round a window), the dressing climbed along an arch in stairs, inside a square
frame. A wall's arch collides in small steps along its curve, and the front took each step for an opening of its own: nine hoods over one
window, seventeen over a door. On the two harbour fronts each step also got its own pair of jambs down to the ground, so an arched doorway was
boarded up entirely; the half-timbered front laid its stone panel over the arches ([sheet 105](105-arches-every-front.jpg); none of our maps
has either).

The arch's own stones were there all the time, buried: they are laid on the wall, and the front's cladding stands 8 to 16 cm before it.

## What the patch does

An arch gets what a straight opening gets on the same front, bent along its curve.

- **One arch is one opening.** Jambs, quoins and shutters go up to the springing; no hood, lintel or brick head is laid over a step.
- **Its stones stand on the front's face** instead of under it, in the stone of that front's hoods and lintels: limestone on the collegiate
  halls, oak on the half-timbered ones, blue paint at the harbour. A front without a lintel of its own shows them in the tile's trim, as its
  frames are. Doorways keep the two blocks the arch springs from.
- **A window on collegiate stone gets a closed brick ring** with a stone keystone, running into the quoins, as its straight neighbours have
  brick heads. The reference's halls have that at every window.
- **The underside goes on through the cladding** on the same curve, so nothing of the steps shows from inside either.
- A course along the wall (the string course, the hieroglyphs, the tile band) stops at an arch that reaches up into it. Two roof beams that
  would hang into a tall arched door are left out.
- The stones are never taller than the storey leaves room for.
- An arch no front clads (`arch_segmental`, `arch_grand`, `gate_arch`) loses the square frame that stood before it: it shows its own stones. No
  map has one on a dressed room.

Two files, `map/edgeShapes.ts` and `map/geometry.ts`, one new test and one line of a fixture. No format, no content, no new material.

## Lane A's conditions

| Condition | Result |
|---|---|
| What collides stays the same, `parapetsOf`'s walls too (it is given the same boxes) | **The same to the last number, in the same order,** on all 94 maps, on the two next maps of St. Jasper's, and in 3,720 rooms: every front (and none) with every edge style, one and two storeys, alone and beside an open yard |
| Every front without an arch stays as it is | What is drawn differs in 812 of those rooms, all with one of the seven arch styles, and on two maps: St. Jasper's and the coverage map |
| No two drawn faces in one plane | `coplanarOverlaps` with the faces that `visibleFaces` leaves, and `doubled`: none, on a two-storey house with every kind of arch in each of the 29 fronts |
| `tiles-resolved` | one line differs: the `decor` of its map of every edge style, which has arches on fronts. The line is in the patch |
| `paintLooks` | two lines differ: `faces` of `st_johns` and of `test_coverage`. **Not in the patch,** because the map changes several times today: `node --experimental-transform-types --no-warnings tools/maps/paint-looks.ts --write` after applying it. Tried on lane A's batch: it writes those two lines and no other, and all 95 cases pass |

`scripts/arch-proof.mts` works the first two out again on any checkout (some 10 seconds before and after, then `--compare`).

**The new test, `packages/shared/test/facadeArches.test.ts`,** looks at a front from the street, point by point: which piece stands foremost?
Round the curve it has to be that place's own stone (or a piece the same front has before a plain wall: a buttress, a cornice), and nothing may
stand in the opening. On main **181 of its 263 cases fail** (116 for the ring, 65 for something in the opening); with the patch all pass.
All 72 test files that draw or dress walls ran with it: 2,350 cases pass, and the three that didn't are the lines named above. Types: clean in
all four packages.

## How many boxes

| | Collide | Drawn only, today → patch | Polygons drawn, today → patch |
|---|---|---|---|
| St. Jasper's at `692049b8a` | 15,699 | 16,526 → 16,482 | 174,732 → 171,797 |
| the same with the first buildings (main since 13:39 UTC) | 16,770 | 19,795 → 19,751 | 207,814 → 204,879 |
| the same with Harlan Pryce (the next train) | 16,914 | 20,338 → 20,302 | 214,762 → 212,225 |
| the coverage map | 24,529 | 36,531 → 36,467 | 421,418 → 419,394 |

One side of one room, all its drawn boxes: on collegiate stone an arched door 100 → 107, a round arch 101 → 94, twin arches 163 → 146, a window
115 → 114; on the harbour's render a door 117 → 78. It adds at most 19 (twin arches on the half-timbered front, 144 → 163), except on the
Egyptian front, whose painted band is cut along the curve: 25 to 53 more. None of our maps has an arch on either. The walls stay in fewer
pieces, because no hood cuts them any more; that is where the polygons go.

## Pictures

All looked at, High and Low, near and far.

| Sheet | What |
|---|---|
| [101](101-arches-high.jpg) and [102](102-arches-low.jpg) | An arched door 3 m wide, twin arches, a round arch and a window, each from the street, from the room and from close below, High and Low |
| [103](103-arches-campus.jpg) | St. Jasper's: Aldergrove, DeVarne, Wexcombe and Brennock, near, from close below, across the yard, from 58 and 60 m, and from inside through the glass |
| [104](104-arches-coverage.jpg) | The coverage map: a hall's door, the stair at a hall's end, a library's window upstairs, a chapel's three windows |
| [105](105-arches-every-front.jpg) | All 29 fronts, Low, today and with the patch |
| [106](106-arch-joints.jpg) | The joints between the stones, open and closed |

**One look changes by itself:** a front took an arched window for a doorway until now, because no step of its arch had a sill. It is a window now
and gets what the straight ones beside it have. So Wexcombe's arched windows (and the library's on the coverage map) have red brick with quoins
in place of the limestone steps; on fronts none of our maps shows with an arch they get shutters (clapboard, suburban brick, the two village
fronts) or the lattice (the two desert ones).

**The joints between the stones stay open,** as the arch's inner ring has them: closed, the ring reads as one moulded band and no longer as
stones ([106](106-arch-joints.jpg)). Whoever prefers that adds `closed: true` to `of` in `ARCH_STONES`; the brick rings have it
already, and the new test passes with either.

**Flaws I see:**

- On Low, which draws no shadows, the ends of the stones that face the sun shine on a wall that lies in the shade (Brennock's entry, on the
  right). Ledges, buttresses and the arch's inner ring do the same today. On High they are dark. Closed joints would hide them.
- Under the arch two seams run round, where the front's stones, its cladding and the wall meet. Straight doorways have them too.
- Below the springing a strip of the wall's own dark stone shows in the doorway's side, between the front and the plaster. As today.
- From inside, a flat roof's ceiling cuts off the top of the 3 m door's arch: the ceiling hangs at about 3.5 m and the arch goes higher. As today.
- On clapboard, suburban brick and the temple that same door's inner keystone looks out over the roof's edge. As today.
- On the hull, glass and neon fronts the model's own strip of light still climbs over an arch in small steps. It belongs to the model, and
  none of our maps has an arch there.

## Found on the way, for lane A (straight openings, so not touched)

- The half-timbered front lays one stone panel over the whole ground floor, doors and windows included. None of our maps has a door in one.
- The Egyptian front's painted band hangs into 26 doorways of `sunken_kingdom.json`. It is only drawn; one walks and shoots through it.
- The temple's base, 90 cm high, runs across 8 doorways of `step_temple.json`, and its frieze reaches into 4 archways. Both are solid.

The new helper `belt` in `packFacadeBoxes` would mend the first two as well: drop `o.arch &&` from its condition. I left it, because then fronts
without an arch would change.

## Not proven

- Nothing was timed, and no real graphics card or phone has drawn it.
- Nobody has played with it. Movement and shots can't change, since no box that collides does.
- Community maps may have an arch on a front none of ours has; the test covers every front, the pictures show each once.

**A line for the changelog:** "Arched doors, windows and archways in stone, brick, timber and plaster fronts: one ring of stones follows the
arch's curve. The trim climbed round it in steps."
