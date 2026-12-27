# The street lamps

27 December 2026, St. Jasper's helper session (lane A). Step 92 (SEED=250) on `wip/stj-grounds-20261226`, on top of the lead's looks (steps 88 to 90, c04f74487). CAMPUS-LAMPS: the campus's requests 8 and 26. The pieces themselves, their cover and their glass: [Street lamps of our own](../../coordination/2026-12-27-campus-lamps.md).

**In short: the 20 street lamps from the old packs, 14 pale ones and 6 bright green ones, are black cast-iron lamps of our own. Each stands on its old spot, turned as before. Their glass shines from dusk to dawn. Nothing else on the map moves.**

- **14 Street Lanterns** for the Lantern Posts: the north street, the parade walk, the walks round the lawns.
- **6 Cast-Iron Lamp Posts** for the Lamp Posts: the east road and the north-east gate.
- **From the old packs nothing stands on the campus any more.** The last two pieces, the cannons, are ours since step 93, the same day, on the same spots. The four banners in the refectory's bays, which hung inside the wall, are ours since the same day and hang on it ([cannon and banner](../../coordination/2026-12-27-cannon-and-banner.md)). Everything else of the 21 old kinds is gone.

## Measured

| What | Before (steps 88 to 90) | With the lamps |
|---|---|---|
| Props, of 1,500 | 1,481 | 1,481 |
| Kinds of prop, of 120 | 120 | 120 |
| Lights, of 256 | 225 | 225 |
| Draws, MapMaker's bar, of 136 | 133 | 133 |
| Collision boxes, 17,411 in all | | the 20 lamps' within 5 mm of the old ones', every other one the same |
| Triangles of the 20 lamps, from the worst place beside one | 4,324 | 3,218 |
| Draws on High with 64 players, limit 650, from the dearest start (`spawn_2911`) | 615 | 611 |
| The same from the start that looks at the parade-field gate (`spawn_2899`) | 508 | 497 |
| Draws of ten still views without players, on Low | 86 to 223 | 0 to 4 fewer in each |
| The same on High | 166 to 585 | 0 to 4 fewer in nine, 4 more in one |

Such a run with players is only good to about 15 draws, because they stand elsewhere each time; the still views say more. Fewer, because all 20 lamps share one material now, where the two old kinds had one each. The still views were counted on a trial copy before steps 88 to 90.

## What a shot does to a lamp post

What it did before: every round stops at one of the six posts, and none glances off. The new posts have a surface of their own for that, `cast_iron` (the lead's decision, 27 December, 09:32 UTC). Only the look and the sound of a hit change: plate's mark, sparks and ring, where the old post was drawn and sounded as concrete. Fired at, 486 rifle rounds a post, straight and grazing: [the pieces' page](../../coordination/2026-12-27-campus-lamps.md), section 2. The street lanterns take a round exactly as the old ones did.

## The banner lamps and the globes

Since the same day (the lead's yes, 07:59 UTC) the glass of the ten banner lamps and the two globes on the gate piers at (66, −8.5) shines by the same switch. Nothing on the map changed for it, only the two pieces. **No other map shows them,** so no other map changes.

Filmed at that gate as above, 12 m off, two lamps and both globes in view: the glass goes from 0.14 to 0.40 in brightness in 24 steps, none larger than 0.013 and none back; it takes 0.5 % of the picture. There the ground lights up with it, because the globes have a light each: the whole picture rises by a tenth over the six seconds, by at most 0.0007 a step.

Four places at noon, dusk and night, before over after: [High](lamps-gate-high.jpg), [Low](lamps-gate-low.jpg). By day nothing differs. At dusk and at night the lamps and the globes shine, also from 80 m, where they were grey before.

## What still doesn't shine

- **The ground stays dark.** The glass glows, but none of the street lamps or the banner lamps has a light in it, before or after. The list that would give them one (`draft-lamps.json`, 28 lights) is held. With it the map would have 253 of its 256 lights.
- **Indoors** the hanging lanterns and the bowl chandeliers keep their plain glass, day and night. The rooms have their own lights.

## Checked

On the state with everything above in it: the lead's looks c1f79a711 (with main f6401ccbd), step 92, the glass of banner lamps and globes, the cannon, the refectory's banners, the posts' iron.

| Check | Result |
|---|---|
| Content rebuilt and checked, typecheck | exit 0, exit 0 |
| `setPiecesAcademy`, `facesUpdate`, `zfight` | 342 tests green |
| Test files that read the maps (43) | 762 green |
| Kit, far looks, set pieces in play, old pieces, coverage map (8 files) | 188 green |
| Surfaces, impacts and holes, footsteps, lamps' glass, kit (28 files), with the posts' iron | 383 green |
| Browser flows, one by one, on a build of it (before the posts' iron) | `editorpieces` (243 s), `editorenv` (279 s), `warmvariants2`, a fight on St. Jasper's on High (355 s), `flashing11` with its dusk (222 s): all green |
| The map loads, with the two remarks it had before | yes |
| Dusk filmed on the campus, Low, a picture every quarter of a second, a lamp 4 m off | the glass goes from 0.16 to 0.47 in brightness in 24 steps, none larger than 0.016 and none back; it takes 1 % of the picture, whose own brightness never moves by more than 0.0005 a step |

The ways of bots, players and cars were not run again: the lamps stand where the old ones stood, with the same boxes. Not run here: the whole suite, the other flows, prepush; a phone and a real graphics card were not tried.

## Looked at

Three places at noon, dusk and night, the map before this step over the map after it, from the same commit, and a fourth where an old lantern stands beside ours: [High](lamps-high.jpg), [Low](lamps-low.jpg). All of them were opened.
