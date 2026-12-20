# Two Suns · First route study

[Ancient Suns](ANCIENT-SUNS.md#two-suns) · [Story](STORY.md) · [Engineering support](ANCIENT-SUNS.md#first-handoff)

**Creative work here with the owner · 20 December 2026.** This is a pencil plan for our first 6 v 6 comparison. The plan tests one question. Can a team that just lost the centre get back into the fight without a special pickup? The diagram contains story mechanics. It is separate from the Claude engineering sample.

![Two Suns route diagram showing a high aqueduct, offset stairs, and a lower spillway that gains an outlet into the bowl](design/two-suns-routes.svg)

## How the arena should feel

You step out of a shaded court and see the opposite city framed inside a familiar arch. From the west it looks like a silhouette in a river. From the east it looks like a city at the bottom of a well. One continuous pale strip leads to the fight. A high line promises a quick rotation between the two locks. The stonework below your feet is marked by water that should never have reached this height.

- **High.** Cross the aqueduct to change which lock you can defend. A solid central pier splits that view. A removable side screen can protect the crossing, but the pier itself must remain. Move to expose a firing angle.
- **Middle.** Enter the bowl on offset stairs. There is no straight sprint from one spawn through the other. The west lock has a sheltered diagonal ramp. The east lock feeds a shorter stair. Keep cover at each rim so a returning player can see the point before stepping onto it.
- **Low.** The spillway connects both courts even while its north outlet is sealed. Break the marked brace to open a third approach from the south. The wet marks on the floor should make players curious about this route before it opens.
- **The contested weapon.** Try the Singularity Cannon on an exposed side shelf away from the scoring area only after the plain hill has been tested. Watch for a team pinning both stairs with one shot. Remove or move the pickup first if it prevents a retake.

## What changed in the drawing

One 8 m grid square represents one planning cell. The layout spans 96 × 64 m. Coordinates below use east, south, elevation in metres relative to the bowl’s plan centre at street level. W and E mark reference exits. Actual spawn positions are undecided. The bowl floor is 2 m below street level. Architectural widths, wall height and collision remain to be tested.

| Route | West | East | Reading |
|---|---:|---:|---|
| Exit to nearest lock | 25.89 m | 25.89 m | Both teams can choose first contact at a control. |
| Exit to bowl centre by stair | 43.34 m | 43.34 m | Opposing paths have the same drawn length. |
| Lock to bowl centre, first sketch | 34.63 m | 26.63 m | The west player had to run an extra grid cell after taking a lock. |
| Lock to bowl centre, revised | 27.58 m | 26.63 m | The diagonal ramp cuts the difference from 8.00 to 0.95 m. Keep the original west stair as an alternative. |
| Exit to bridge midpoint via lock | 54.05 m | 54.05 m | The bridge is for changing sides. |
| Exit to bowl centre via opened outlet | 70.93 m | 70.93 m | Try the flank from a fight already in the lower passage. The stair remains quicker from home. |

**Reproducible checks.** Sum the straight 3D lengths between the waypoints. No movement speed, turn cost, actual stair pitch, cover detour or bot path is inferred. For the opposite side, negate east on the upper and lower paths. For the direct stair also negate south.

| Line | Waypoints in order |
|---|---|
| West to lock and bridge | (−40,0,0) → (−36,−8,0) → (−28,−8,0) → (−20,−12,0) → (−12,−20,4) → (−9,−20,4) → (−9,−24,4) → (−6,−25,4) → (0,−25,4) |
| West stair | (−40,0,0) → (−36,4,0) → (−24,4,0) → (−16,4,0) → (−10,4,0) → (−6,4,−2) → (0,0,−2) |
| First west return | (−20,−12,0) → (−16,−4,0) → (−16,4,0), then follow the west stair. |
| Revised west ramp | (−20,−12,0) → (−12,−8,0) → (−6,−8,0) → (0,−6,−2) → (0,0,−2) |
| East return | (20,−12,0) → (16,−4,0) → (10,−4,0) → (6,−4,−2) → (0,0,−2) |
| West to spillway and open outlet | (−40,0,0) → (−36,4,0) → (−32,12,0) → (−24,20,−4) → (−12,20,−4) → (0,20,−4) → (0,12,−4) → (0,6,−2) → (0,0,−2) |

**Pier check.** A 14 × 4 m footprint centred at (0,−19) spans east −7 to +7. The two plan lines from (0,−25) to the locks meet its north edge at ±6.15 m. Both intersect the footprint. At (±9,−24) the nearer line clears it while the farther line still crosses it. Test standing, crouched, airborne and split views in the eventual build. Occlusion at eye height is unverified.

## What we will play first

1. **Hill only.** Use the same twelve combatants. Swap rosters and starting sides. Record first contact, time to contest, retakes after losing the bowl, early deaths and route choice. Compare the plain hill, then the same match with the Cannon.
2. **The controls.** Capture the two locks in either order. Both point to the next useful action. The first stays latched through death. The objective must be finishable by one human with bots. Check a player arriving halfway through.
3. **The outlet.** Open the brace, retain both stair approaches and the original spillway exits. Compare a foot-only retake with the earlier hill. Pause defense progress during a contest. A restart must clear the locks, restore the brace safely and award no duplicate victory.

## What the Jade tests change

These are old local playtest observations on `ee2c2e276a1b57125e1dccb4865dcae915a88f92`, reviewed again on 20 December. Export SHA-256 prefixes identify the private files. No fresh gameplay run is claimed.

| Private reference | What happened | Design response here |
|---|---|---|
| Cradle III · `0d33581ba68a` | In a controlled two-player test using synthetic damage, Embers earned the point and Tide took the heal. | Make the challenge and optional prize separate. Show which side earned the result even if the prize goes elsewhere. |
| Vinefall II · `2d070247c10e` | In two short 24-player CTF trials, 5 of 116 deaths came within three seconds of a spawn. In three complete 16-player trials it was 7 of 471. The time windows differ. | Keep 16 as the comparison size and repeat equal-length rounds before assigning a size effect. |
| Step Temple · `780c2663ab18` | Tide won all three 6 v 6 team deathmatches. Zero of 190 deaths were early. In separate hill rounds, 8 of 458 deaths came within three seconds of a spawn, all after off-marker spawns. | Repeat with seeds 141, 42 and 88 and the same lineups swapped across the two starts. Record generated and authored starts separately. Three results cannot isolate map bias. |

Keep the existing private exports intact. These observations inform our own design checks. Lane B can investigate the underlying behavior on independent neutral samples.
