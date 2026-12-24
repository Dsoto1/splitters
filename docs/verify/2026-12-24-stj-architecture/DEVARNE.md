# DeVarne's two ways in

24 December 2026, Architecture session, for lane B's lead. Game pictures of the team's common copy with this branch's lists on it;
**nothing here is on the map.** The reference is described in `docs/map-briefs/st_johns/OWNER_NOTES_2026-11-21.md`.

**The gap at the north door is real.** It is not the light that came through plank doors: that cure (42e91dec5) changes nothing
here, because the doors of this entrance are props. A door 1.5 m wide stands loose in an arch 2 m wide. Light shows on both sides
of its frame and over it, and the lobby's own door stands open right behind it.

**Recommended:** the broad porch at the north door and doors in the court's arch. Either list can be taken without the other.

**Decided by the lead, 24 December:** the porch goes onto the common copy. The court's doors stay a proposal, because that court is held (A7)
until the owner speaks.

| | List | What it does | Solid blocks | Props | Kinds | Lights |
|---|---|---|---|---|---|---|
| **North, recommended** | `steps-devarne-porch.json` (3 steps) | A stone porch 5.6 m broad in place of the 3.4 m bay: one pointed arch, one double door deep inside it, a window over the door, a lantern either side | +14 | 0 | 0 | +2 |
| North, the small way | `steps-devarne-one-door.json` (1 step) | Takes the loose door out. The lobby's own door, which fits its opening, is then the one door | 0 | −1 | 0 | 0 |
| **Court, recommended** | `steps-devarne-court-doors.json` (12 steps) | A double door set back in the gate tower's arch with a window over it, a bulb instead of the bright office panel, the landing paved | +7 | +2 | 0 | 0 |

Both recommended lists together: 2,766 solid blocks, 1,493 props, 116 kinds, 218 lights, 127 draws. That is 21 of my 40 blocks,
2 of my 4 lights and both of my props.

## The north door

Sheets: [today, the small way, the broad porch](20-devarne-north.jpg), [from farther off, from above, inside the arch](21-devarne-north-more.jpg),
[on Low](23-devarne-low.jpg).

| Reference | Today | The porch |
|---|---|---|
| A front 5 to 6 m broad | 3.4 m | 5.6 m, between the hall's two buttresses |
| One pointed arch, about two fifths of the front, through a thick wall | A small gable of two stones | 2.3 m of 5.6 m, 0.9 m deep, nine dressed stones |
| One dark double door with glass over it | Two single doors, one behind the other | One, 2.6 m wide with its frame, fitted from side to side |
| A pale coping that rises a little in the middle, under the window | A battlement in front of the window | The same coping, its top 0.6 m under the window's sill |
| A lantern on either side | None | Two |

Left out on purpose: the iron sign over the arch, and the slanted side wall.

**The piece** is `setpiece.broad_porch`, "Broad Porch (pointed arch, double door)", in `content/setpieces/campus_fronts.json`. It
works on any map, in the Collegiate and Gothic looks, turned and mirrored.

## The court's side

Sheets: [the arch and the landing](22-devarne-court.jpg), [on Low](23-devarne-low.jpg).

The gate tower, its two turrets and its two mirrored stairs already follow the reference. What was missing is the dark door deep in the
arch. The two leaves use up my two props. The two held lists for this court (A7) are untouched; the lamps by the tower stay with them.

**One thing left as it is.** Each outside stair is solid up to the hall's wall and buries the foot of one ground-floor window: in the
south to about half its height, in the north to a third. It shows only to someone on the stair; what looks like half a window from the
lawn is a whole one with the stair's wall in front. I tried a thin stone wall over them and took it back: it blinds the rooms behind.

## What I still fault

- **The hall's north side is dark all day.** The porch is lit by its own lamps and stands out from a wall that is nearly black. That is the
  stone and its shade on every north front (audit, section 2), not the porch.
- **White lamp shades.** The reference has black lanterns; the game has one wall lamp, and it is this one.
- **The arch stones stand a little proud of the wall under them,** on the porch as on our other arches.
- **The hall's own arch behind the court's doors has a stepped head,** and it shows past the window over them. Known, lane A.
- From the lobby the porch is seen through a plain wooden frame: the door that hung there is the one that went.

## Tested

- **Walked,** with the game's own movement along the ways bots take, both ways, walking and running, with the small, the usual and
  the large body: paving, porch, lobby, the floor above, the court, the arch, the hall, both outside stairs, the landing. All 660
  walks arrive.
- **Clear way:** north 2.00 m at the narrowest (1.60 m today), 2.25 m of headroom under the beam over the door. Court 2.71 m, headroom 2.59 m.
- **Seams:** MapMaker's own check finds 236 places on the whole map, with and without the lists. The two at the porch are undersides on the ground.
- **The hall stays furnished:** compared as played, the map differs only in the bay, the doors named above and their lamps.
- **With the held court list** (`draft-devarne-court.json`): it goes on before or after these two without a refusal, and the map comes out the same.
- **The piece:** `packages/shared/test/setPieceCampusFronts.test.ts` (the door fills its way from side to side; nothing shows through
  the front but the arch; every size of player and bots walk through it in all turns, mirrored too), and the shared tests every piece
  passes: `setPieceExpand.test.ts`, `setPiecePlay.test.ts`.

## When the piece lands

A new piece turns two checks red until its landing brings these along. I left both alone, they are not my files:

- **The coverage map** wants one of every piece. `steps-coverage.json` (1 step, for `maps/test_coverage.json`) puts it on a free cell; tried on a
  copy, `coverageMap.test.ts` passes with it and fails without.
- **The palette picture:** `pnpm content:rebuild`. Not run here.

## For lane A: two small patches

Both are for `content/setpieces/academy.json`, each with its test. Either can be taken alone. Run
`pnpm content:rebuild` afterwards: it writes the table and makes the changed pieces' palette pictures again. Two more changes for lane A are on
[the halls' page](HALLS.md).

| Patch | What it mends | Cost on this map |
|---|---|---|
| `patches/entrance-bay-door.patch` | The same gap in the piece itself. The Entrance Porch's "Entrance bay" form gets the 2 m door that fits its 2 m arch, and a piece of wood closes the triangle over it. Only DeVarne uses that form today; the patch keeps the gap off the next map. [Before and after, side by side](24-lane-a-bay.jpg) | none if the broad porch is taken |
| `patches/arch-joints.patch` | The arch stones of the Entrance Porch and the Gate Tower Front stand apart at their outer edge, and dark wedges show between them (sheet 22, close by). They get 9 to 11 cm longer and meet. [Before and after](25-lane-a-arch-joints.jpg) | 0 |

With the new piece and both patches in, I ran the set-piece and palette tests, 19 files: 420 of 421 pass. The one that fails wants the palette
picture named above.

## Not proven

- Real graphics cards and phones: the pictures come from a software renderer, and nothing was timed.
- The doors stand open, as all doors of this kind do; they are not doors a player opens.
