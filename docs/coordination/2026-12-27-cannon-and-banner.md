# A cannon of our own, and the refectory's banner

27 December 2026, lane A, St. Jasper's helper session; order: lane A's lead, 07:59 UTC. Built in-house; nothing bought, downloaded or generated. No old id points at either piece here.

**In short:** the last two kinds from the old packs on St. Jasper's each have a piece of ours. The cannon is new, with the old one's size, boxes and cover; since step 93 it stands on St. Jasper's in place of the two old ones. The refectory's four banners are ours now, and one can see them: the old ones hung inside the wall.

## 1. The cannon

`kit.monument.cannon`, "Cannon on Oak Carriage" (MapMaker, Military): a short naval gun on a stepped oak carriage with four small trucks, iron over its trunnions, the bore open. In iron, in bronze, and with a white carriage for a parade ground. It fires nothing and has no mark and no text.

| | The old Cannon | Ours |
|---|---|---|
| Size (w × h × d, m) | 1.33 × 1 × 1.825 | the same |
| Collision | 4 boxes | the same 4 boxes |
| Triangles near / from 20 m / from 60 m | 232 at any distance | 554 / 314 to 330 / 106 to 118, by look |

Measured with `tools/content/compare-pieces.mts --pairs docs/coordination/2026-12-27-cannon-and-banner/pairs.json --table`:

| old piece | ours | boxes | ground it takes | people | bots' ground | sight | shots | worst side | gaps | material | submachine gun | rifle | precision rifle | over a limit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cannon | `kit.monument.cannon` | 4 → 4 | 4.99 | same | same | same | −3.1 +4.6 | 6.8 | 0.01 | concrete | 1.42 → 1.43 | 1.35 → 1.33 | 1.19 → 1.18 | gap |

The one flag: 0.01 m² (a hand's breadth square) between the stepped cheeks and the barrel lets a round past where the old block did not. Everything else a player, a bot or a round meets is the same.

**Where the old one stands** (map files, 27 December): Citadel 4, Serene City 2, St. Jasper's 2. The two on St. Jasper's, on the chapel's lawn and west of the parade field, are ours since step 93 (lane A's lead, 11:51 UTC): the same spots, turn and scale (1.1). The old flagpole's spot stays empty until the owner answers.

**What a shot meets there, old against new, at that scale:** the same four boxes and the same class; a rifle's round is stopped on 1.63 m² instead of 1.65, a submachine gun's on 1.73 instead of 1.71, a precision rifle's on 1.46 instead of 1.47. Somebody standing on it stands as high. The one flag is the gap named above.

[The two on the campus, before and after](2026-12-27-cannon-and-banner/sheet-cannon-campus.jpg), High, noon, from a player's height: the one by the parade field from behind, the one on the chapel's lawn from the front. Opened and looked at.

[Old beside new](2026-12-27-cannon-and-banner/sheet-cannon.jpg), High and Low: from the front, from behind, from above, from 30 and 100 m, and on Low from 130 m. All opened and looked at. The pictures changed one thing: from above, the two lighter versions let the ground shine through beside the barrel, because the far cheek had no inner side; it has one now (12 triangles).

## 2. The refectory's banner

`setpiece.refectory_bay` (Refectory Bay) held `prop.dg_banner`, 0.9 of its size, at 3.66 m from the bay's middle. The wall's inner face is at 3.5 m. So the banner stood inside the wall, its back 22 cm behind the face, and nobody saw it, on St. Jasper's or in MapMaker.

`kit.wall.banner` (made by lane B's campus session, 24 December) has the same size. It takes the place, 23 cm nearer, its back 5 mm before the wall, in the look `academy`: purple and white with gold. It has no collision, as before, so play is the same. A test holds it on the wall's face for every way in the wall can have.

- On St. Jasper's: four, one a bay, beside the windows of the aisle. As many props and kinds of prop as before.
- On the coverage map: six of the seven Refectory Bays show one too; the seventh has its main door on that side.
- The other 22 old banners, on five other maps, wait for the alias (lane A's lead).

[Before and after](2026-12-27-cannon-and-banner/sheet-refectory.jpg), High and Low, opened and looked at.

## 3. What was checked

| Check | Result |
|---|---|
| Content rebuilt and checked, typecheck, on this branch without the map | exit 0, exit 0 |
| The same on St. Jasper's with it (steps 88 to 92) | exit 0, exit 0 |
| `setPiecesAcademy` (with the new test), `facesUpdate`, `zfight`, there | 342 green |
| 43 files that read the maps, there | 762 green |
| Kit, far looks, set pieces in play, old pieces, coverage map, there | 188 green |
| The new test with the banner on its old spot | red: "its back stands -0.225 m before the wall" |
| Props and kinds of prop on St. Jasper's, set pieces laid out | 2,618 and 131, as before |

Not run here: the whole suite, prepush. A phone and a real graphics card were not tried.
