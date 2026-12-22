# A player can stop dead on open floor

For whoever takes it in the movement lane; from the campus session, 2026-12-22, measured on main `f2d779bb1`. It was filed as a
standstill at Rail Stockyard's tile seam. That was my mistake: the 28 of 150 runs there ran into the lamp post `prop_212`, and
without it none stops. This is the real one, found while checking that. **No game code is changed here:** a count, a failing test and
what it depends on.

> **The cause is found and the cure is built (movement lane, 20:12 UTC; branch `wip/fix-diagonal-stop` def7bb005, not on main yet).**
> On that line the physics package's snap to the ground misses the floor's face and ends the move inside the floor; the game's own room
> test then puts the player back, every tick the same. With the cure such a move keeps its step at the height it had. This page's count
> on it, as lane B's lead reports: 0 of 19,744 runs at the start points, 0 of 24,207 on the line. The branch has its own test
> (`diagonalStop.test.ts`), so the one below is no longer needed.

## What happens

**A body that runs exactly along a floor's corner-to-corner line can stand still in the middle of the flat, empty floor, and it stays
there as long as the same keys are held.** At the 26 stops found at start points:

| Then | Goes on |
|---|---|
| the same keys, two seconds more | 0 of 26 |
| let go, a third of a second later the same keys again | 1 of 26 |
| the mouse one degree aside | 24 of 26 |
| one key more or less | 26 of 26 |
| a jump | 26 of 26 |

## How often

- **On the line: 540 of 24,208 runs** of half a second (3,139 floors on 86 maps, both lines, both ways). **1 cm beside it: 6 of
  24,208.**
- **From the start points: 19 of 2,468, on 14 maps.** Each at the facing it gives, a second in each of the eight directions the keys
  give: 26 of 19,744 runs. On `phase0_arena`, W alone stops 9 cm from `sp_room_sw`.

So a player meets it mostly right after a start, before the mouse has moved: 507 of the start points lie on the line of the floor they
stand on (to a millimetre), 487 of them also face along the grid, and two keys then run at exactly 45 degrees.

## What it depends on

- **Not on a seam or a prop.** One floor of 8 x 8 m and nothing else is enough: with its middle at (72, 8), 12 of 17 starts stop.
- **On rounding:** with the floor's middle at (0, 0), (4, 4) or (20, 20), where x and z are always the same number, none of
  the 17 stops.
- **Seldom on the ground.** On Rail Stockyard's `tile_032` the same 62 of 211 stop with the ground taken out. Only two start points on
  Coldwater Gulch (`spawn_025`, `spawn_072`) need the ground 15 cm under their floor; those run straight across it, not along the line.
- **The edge of a low step does it too,** when the body's middle runs exactly over it: Cedar Lane `spawn_126`, Underdrain
  `spawn_1115`.
- **A pointer, not a cure:** on the lone floor none of the 17 stops with the controller's snap to the ground switched off
  (`enableSnapToGround`, `sim/physics.ts`), and 9 still do with the autostep off. The snap keeps feet on stairs and slopes, so it
  can't simply go.

## The files

Both are text, so that nothing here runs by itself.

- **`dead-stops.mts.txt`** counts. Copy it out as `.mts` and run it from a checkout's root (the first lines say how): a run counts
  only where the game's own test finds room for the body over the next half metre, so walls, corners, tables and beams are out. All
  start points take half a minute; `--floors` is the wide count.
- **`dead-stops.test.ts.txt`** is the test, for `packages/shared/test/deadStops.test.ts`. Today two of its three cases fail (the line,
  a kerb's edge) and one passes (1 cm beside the line).
