# Recheck: the pool's ladder and the ground by the chapel (2026-12-21)

STJ-RECHECK, evidence only. The question: does `wip/stj-pool-chapel` (tip `63a926c17`, 12 December, not on main) still
matter on current main? Measured on `f96af5d8a`; the files involved are the same on `387b53f15`.

**Answer: yes, both of its fixes are still needed, and both still work on current main.** The ground fix wanted one
correction: it helped the chapel, but it also lowered the ground along DeVarne, where nothing was wrong (section 2).
**Core-feel has put that in** (`2a0b2cca5`, 22 December, 00:33 UTC), and it measures right. The recheck also found an
older fault in the same water code that the branch does not fix. This session changed no shared code.

**The branch has moved on since:** core-feel brought it up to date (`4776c8c96`, 21 December, 23:49 UTC). Its ground
code is the version measured here. Its ladder rule is stricter: in deep water the ladder is yours only by swimming into
it, facing it. The pool was tried again on that version (end of section 1), and it still works.

| Fault | On main today | With the branch's fix |
| --- | --- | --- |
| Out of Tolland pool by its ladder | A person or bot that has touched the bottom never gets out | Out in 4.2 to 4.6 s after falling in |
| Ground hanging over the chapel's basement roof | Up to 25 cm, a light strip along three sides | None |
| The ground along DeVarne's east side | Fine: the hall's wall covers the edge | First version: 37 cm lower, a grey strip under the stone. Corrected version: as on main |
| Jumping while standing on the bottom of deep water | Does nothing, on any map; on Iron Tide you drown | Not fixed by the branch |

## 1. The pool's ladder

**To see it in the game:** St. Jasper's, into Tolland pool at its north end (x 170, z 30). Sink until you stand on the
bottom, then swim north into the ladder (x 170, z 32.5) with or without jump. On main you stay in the water. With the fix
you are on the deck in 1.4 to 2.0 s.

Method: the real map, the game's own movement and physics, one player falling into the pool (water 1.4 m deep, deck
1.5 m up, one ladder) and then heading for the ladder or a side for 20 s.

| What the player does | Main | Main + the ladder change |
| --- | --- | --- |
| Falls in, then to the ladder, no jump | never out | out at 4.3 s |
| Falls in, then to the ladder, jump held | never out | out at 4.2 s |
| Falls in, then to the ladder, jump tapped | never out | out at 4.6 s |
| Falls in, then to the west side, jump held or tapped | never out | never out (see 3) |
| Jump held from the first splash, before touching the bottom | out in under 1 s | the same |

Cause: `stepMovement` (`packages/shared/src/sim/movement.ts`) takes the ladder away as soon as the water reaches the
chest. The branch lets a ladder in reach win over swimming.

The branch's own tests, run on unmodified main: 4 failed, 34 passed (one of the four only checks the fix's own field).
With the ladder change on current main: 9 related test files, 62 tests, all passed.

Tried again on the updated branch (`4776c8c96`), starting on the pool's floor at the ladder's foot:

| What the player does | Main | The updated branch |
| --- | --- | --- |
| Swims into the ladder, no jump | never out | out at 1.5 s |
| The same, jump held | never out | out at 1.4 s |
| The same, jump tapped | never out | out at 2.0 s |
| Heads for the west side or the south end instead | never out | never out (see 3) |

**Other maps have such ladders too.** Of 147 ladders on the 90 map files, 19 on six maps stand in liquid deeper than the
chest (1 m). One of each kind, tried by swimming straight into it until clear of the liquid (`2a0b2cca5` is the updated
branch):

| Map | Ladders | Depth | Main, from the bottom | Main, from the surface | `2a0b2cca5` |
| --- | ---: | ---: | --- | --- | --- |
| St. Jasper's (the coverage map has the same Pool Hall) | 1 each | 1.4 m | never | only with jump, 0.4 to 0.9 s | out in 0.4 to 1.0 s |
| Saltmarsh Harbor's dock | 6 | 2.5 m | never | only with jump, 0.4 to 1.3 s | out in 0.4 to 1.5 s |
| Vinefall Sanctum | 4 | 1.2 m | only with jump, 0.4 to 2.1 s | | out in 0.4 to 2.1 s |
| Razor Edge, acid | 1 | 1.2 m | only with jump; without it the acid kills at 6.7 s | | out in 0.4 to 3.9 s |
| Iron Tide's ships | 6 | 7.5 m | never | only with jump, 0.4 to 1.3 s | from the surface 0.4 to 1.3 s; **from the bottom never** (section 3) |

## 2. The ground by the chapel

**To see it in the game:** St. Jasper's at 15:00. Stand on the lawn south-east of the chapel (x 39, z 49) and look at the
edge of the basement roof (x 28 to 36, z 52 to 68). Exact spots: the `chapel_edge` views in `viewpoints.json`.

Sentinel Chapel's basement offices (cells x 28 to 36, z 52 to 68) have their slate roof at ground level. The ground is
cut at the roof's edge but still stands above it, so the cut edge hangs over the roof with a light gap under it.

| Place | Main: ground over the roof | With the fix |
| --- | --- | --- |
| Chapel basement, south office | 25 cm east, 24 cm south, 16 cm north | none |
| Chapel basement, north office | 16 cm east and south, 8 cm north | none |
| DeVarne's four basement cells, east side (x 52, z -68 to -36) | 26 cm along all 32 m, hidden by the wall | 11 cm under the floor; as on main in the corrected version |
| Chapel stair cell, north edge | 3 cm on 0.2 m | none |

Cause and fix: `packages/shared/src/map/groundBore.ts` (`GroundSeal`). With it on current main: 10 related test files,
170 tests, all passed. Looked at in eight matched pairs of pictures (`pictures/recheck-chapel-edge.jpg`; they show the
first version).

**At the chapel it is right.** The strips are gone. Two small things are left, neither a reason to wait:

- The ground now ends 1 cm under the roof, on purpose. The roof's side is light plaster, so from the south lawn those
  1 cm draw as a thin pale line.
- By the south buttress (x 28 to 29.5, z 52) the ground falls to 33 cm under the roof, and a pale patch shows. On main it
  is already 21 cm under there, but the grass in front hides it.

Core-feel keeps both on purpose (22 December): ground exactly level with the roof would flicker in its plane. A shrub in
front covers the patch; it is noted for the chapel in RESTORATION_PLAN.md.

**Along DeVarne the first version was a step back.** Those four basement rooms have the hall standing on them, so their
edge was never seen: on main the grass meets the stone cleanly. That version treated them as open roofs. The ground
dropped by 37 cm at the wall and 45 cm half a metre out, and 11 cm of the basement's plain grey wall showed under the
stone along all 32 m.

**Suggested to core-feel, and tried in a throwaway checkout:** seal only the pieces with nothing standing on them (no
tile in the cell above). DeVarne's ground is then exactly main's again, and the chapel's stays fixed. 11 related test
files, 275 tests, all passed. A test for it: the ground at (52.5, -52) stays where it is on main.

**In the branch since `2a0b2cca5`,** and measured again there: DeVarne's ground is main's, the chapel's edge is fixed,
and the ground is the same as in the trial on every square metre of the map.

**Reach of the change:** of the 90 map files only this one and the coverage map have such pieces, and the coverage map's
ground does not move. Here 567 m² change, or 306 m² with the condition, all by the chapel. Nothing standing outdoors is
left in the air by either.

## 3. New: a jump from the bottom of deep water does nothing

Standing on the bottom of any water deeper than the chest, holding jump for 2 s raises the player 2 cm. Started 20 cm
off the bottom, the same jump rises 2.55 m. It is the same in a plain 3 m test pool, so it is not this map. It dates from
23 October (`a223d775e`) and is not a regression.

Likely cause, read but not proven: the first tick's push up (about 4 mm) is smaller than the 1 cm the ground probe needs
to let go (`START_LIFT`, `physics.ts`), so the body does not move, and `movement.ts` then reads "did not rise as asked"
as a ceiling and sets the upward speed to zero, every tick.

What a player notices: in Tolland pool the ladder is the only way out once you have touched the bottom. With the ladder
fixed the pool is no longer a trap.

**On Iron Tide it kills.** The sea is 7.5 m deep there and the ships' ladders end 1.1 m under the surface. A player put
on the sea floor (x -32.3, y -9, z -108) rises 2 cm with jump held or tapped, or swimming off with jump held, and drowns
at 25 s. It is the same on main and on `2a0b2cca5`. So this one should not wait long behind the ladder.

## 4. Also seen: a bright line in the clear sky

A thin bright line stands upright in the clear sky, due west, at every hour looked at. It is the seam of the sky picture
(`skies/clear.jpg`): with the texture's anisotropic filter at 4 the two ends of the picture smear into each other where
it wraps; at 1 the line is gone. It is `skyTexture()` in `packages/client/src/backdrop.ts`, so every map with that sky
has it. Seen with the software renderer only: it needs one look on a real machine before anyone changes it.

## 5. What happens next

1. **The branch has a named writer:** core-feel, claim STJ-POOL-SEAM (`wip/notes-b`, 21 December, 23:39 UTC). It
   changes shared movement and ground code only: no map file, no format number.
   The pictures come from the `chapel_edge` views in `viewpoints.json`, so they can be taken again.
2. **The jump from the bottom has no writer yet;** core-feel passes it to lane B's lead. It wants its own small fix with
   a failing test first: a player on the floor of 3 m of water holds jump and must reach the surface.
3. **The line in the sky** needs the look on a real machine first, then a small fix.

Until then the map carries both faults. Neither can be corrected by a map edit without hiding the cause.
