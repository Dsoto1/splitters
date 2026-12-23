# Guns, vehicles and map pieces whose files can't be fetched (PIECE-REFUSED, GUN-REFUSED), in a real page

Lane B's lead, 23 December 2026. Repair: `wip/fix-piece-refused` 6da46bc25, in the drawing round after LANE-B-NEXT-6 (LANE-B-NEXT-9).
Without it: a build of 916e381f1, the drawing round LANE-B-NEXT-6 as it is in its check (17:14 to 17:18 UTC). With it: a build of
4ab9ae168, the same round with this repair and the trees' observer (17:24 to 17:27 UTC). Software drawing, one page each, Low, 800 x 450,
Iron Compound, Team Deathmatch, three bots standing still. [missing.mjs](missing.mjs) refuses six models, and the backups of the four that have one
(ten files), from the start until 12 s after play has begun, as a lost connection does. No report is ever sent.

![without and with the repair](pair.jpg)

Rows: without the repair just after the line is back, and two minutes into play; with it just after the line is back, and at the end.
Columns: the red container, the jeep, a turret, the launcher waiting on the map, your own hands and the player in front of you.

| | Without the repair | With it |
|---|---|---|
| The line is back at | 66.1 s | 63.2 s |
| The container (`kit/container.shipping.red.glb`) | last asked for at 36.7 s, never comes | asked again and there at 63.9 s |
| Tires (`vehicles/offroad_tire.glb`) | last at 36.8 s, never come | 64.4 s |
| The rocket launcher on the map, and its backup | last at 60.0 s, never comes | 68.6 s |
| The rifle in a player's hand, and its backup | last at 65.4 s; your own comes at 174.7 s, once you have taken up another gun and gone back to it; the other player's never | 69.7 s, yours and the other player's |
| The turrets, and their backup | last at 60.2 s, never come (three of three) | 69.9 s, three of three |
| The jeep, and its backup | last at 60.2 s, never comes | 70.1 s; for the seconds before only its wheels stand there |
| Errors nobody catches | 16 | 0 |
| "Something went wrong", with the offer to send a report | over the game from the start of play | never |

- **What is missing still stops you,** by the code: the match keeps the container, the turret and the jeep, only the page doesn't draw them
  (nobody walked into them in this run). In the second row the sandbags stand round a turret that isn't there.
- Whoever loses the line for some seconds while a match loads had this until the match ended; nothing in it goes by mode or graphics level.
- The game asks three times (6.5 s), as before; what is still wanted then is asked for again 10, 30 and 60 s later. Nobody waits for it:
  the match starts as before. A piece that is gone by then, or a gun no longer held, isn't asked for again.
- One earlier run without the repair (17:11 to 17:14 UTC) said the same, with 14 errors; its pictures were taken from places with a wall in the way.
- The launcher on the map is looked for by picture, not by count: a waiting gun's model is handed to a shared batch. In both last pictures
  somebody has taken it, so its glow is gone too.
- 13 unit tests (`packages/client/test/pieceRefused.test.ts`) cover each kind, a gun changed there and back during the wait and a city's
  fronts; each fails without the repair.

## The rest, the same evening (20:12 to 20:39 UTC)

The same build with the repair (4ab9ae168), software drawing, one page each, [rest.mjs](rest.mjs) and, for the levels, missing.mjs.

| Played | Found |
|---|---|
| Another gun taken up while the rifle's files are refused | the shotgun comes into both hands; a rifle that arrives late doesn't take its place in the 75 s we watched; the rifle is there when it's taken up again (6 of 6 checks) |
| City fronts refused, Halcyon Station and Glasswork Office | none stand; 4 s after the line is back they come by themselves (4 of 4 on each) |
| Medium | container, jeep, turrets, tires, launcher and both players' rifles are there within 5 s of the line |
| High | the same, all within 12 s of the line; the red container and the tires come last |
| Errors, a crash report on offer | none in any of them |

![Medium just after the line is back, High two minutes later](medium-high.jpg)

In the first picture on Medium the own rifle hasn't been drawn up yet; in the last row somebody has taken the launcher.

## On the landing round's own build (23:26 to 23:30 UTC)

LANE-B-NEXT-9 as it was checked and landed (37acf60bd), Medium, missing.mjs once more: line back at 93.2 s; the files of the tires, the rifle, the
launcher, the turrets and the jeep come within 1.5 s of it, the container's at 122.1 s (its next try was the one after 30 s). At the look at 123.6 s and
at both later ones everything is drawn, for you and for the player in front of you. No error, no report on offer.
