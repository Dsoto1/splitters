# What stands still is worked out once (28 December 2026)

Part of STJ-FRAMES (45 pictures a second in heavy fights at St. Jasper's).

Things in a match are told their place in every picture: a door how far it is open, a vehicle its springs, a dropped gun
where it lies. To Babylon a place set again is a new place, the same numbers or not. The thing's matrix, its bounds and
everything below it are worked out anew, and the kept shadows look at it again. So a match kept working out things that
stood still.

**Counted** in one Chaos fight of 64 at St. Jasper's (High, 40 seconds, `stale.mjs.txt`): every matrix worked out, and how
many came out as they were.

| a picture | worked out | as they were |
|---|---|---|
| before | 1,981 | 1,216 |
| after | 745 | 135 |

Two runs are never the same fight, so the counts carry what happened in each as well. What is left as it was is mostly spines and bodies between
two evaluations of their clips.

## What changed

- **Doors, buttons, targets, breakable blocks** (`scenarioVisuals.ts`): each door's leaves, planks and lamps, a button's
  colours, a target's tilt, a block's cracks are set when they differ from what stands there. A broken block stops falling
  once it is out of sight; it fell on for ever before.
- **Parked vehicles** (`updateMounts` in `view.ts`): the pose was set, then moved again by the springs, so it was new in
  every picture. It is gathered first and set once, where it differs; wheels, a tank's turret and a tripod's gun as well.
- **Dropped weapons** (`updateDrops`): only while they fall.
- **Fallen bodies** (`fallenBodies.ts`): the hips of a body that has come to rest were looked for in every picture, up a
  chain of joints. Now once, until something moves the body again.
- **Hands on a gun** (`freshWorld.ts`, `settledUnder`): each look at a finger or a wrist climbed the whole body to see
  whether anything above had moved. While the hands are placed the chest stands still, so a look climbs no further.

| placing the hands, one body at full detail (node, this machine) | before | after |
|---|---|---|
| rifle | 0.327 ms | 0.299 ms |
| pistol | 0.993 ms | 0.840 ms |
| shotgun | 0.289 ms | 0.281 ms |

`game/atRest.ts` holds the two small helpers (`putAt`, `ifChanged`).

## Checked

- `partsAtRest.test.ts`: every kind of door, a button, a target and a block at rest: nothing worked out anew (57 parts on
  the old code), and each still opens, tilts and breaks.
- `mountsAtRest.test.ts`: a car on its springs, a tank, a tripod gun and a hulk at rest: nothing anew, each where its springs
  have it; driven, aimed or turned, it moves in that very picture.
- `fallenBodies.test.ts`: a body at rest is looked for once, and again when it is moved.
- `settledHands.test.ts`: rifle, pistol and shotgun, 240 pictures each: every joint and the gun the same to the last bit.

**Looked at and left alone:** the list of what may be drawn (0.2 ms a picture once the page is warm) and a first cheap look
that lets still things rest outside the view (`stillfirst`: +0.21 ± 0.27 ms over 157 blocks of pictures, so nothing gained).
