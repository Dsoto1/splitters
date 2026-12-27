# The street lamps

27 December 2026, St. Jasper's helper session (lane A). Step 92 (SEED=250) on `wip/stj-grounds-20261226`, on top of the lead's looks (steps 88 to 90, c04f74487). CAMPUS-LAMPS: the campus's requests 8 and 26. The pieces themselves, their cover and their glass: [Street lamps of our own](../../coordination/2026-12-27-campus-lamps.md).

**In short: the 20 street lamps from the old packs, 14 pale ones and 6 bright green ones, are black cast-iron lamps of our own. Each stands on its old spot, turned as before. Their glass shines from dusk to dawn. Nothing else on the map moves.**

- **14 Street Lanterns** for the Lantern Posts: the north street, the parade walk, the walks round the lawns.
- **6 Cast-Iron Lamp Posts** for the Lamp Posts: the east road and the north-east gate.
- **From the old packs there now stand** two cannons on the map, and four banners inside the refectory's bays. Everything else of the 21 old kinds is gone.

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

## What still doesn't shine

- **The ground stays dark.** The glass glows, but none of the street lamps or the banner lamps has a light in it, before or after. The list that would give them one (`draft-lamps.json`, 28 lights) is held. With it the map would have 253 of its 256 lights.
- **Ten banner lamps and the two globes on the gate piers at (66, −8.5)** keep their plain glass; the globes do have a light in them. They are our own pieces, so the same switch could light them; nobody has asked for it yet.

## Checked

| Check | Result |
|---|---|
| Typecheck, content rebuilt and checked | exit 0 |
| Test files that read the maps (43) | 760 tests green |
| `setPiecesAcademy`, `facesUpdate`, `zfight` | 341 green |
| The map loads, with the two remarks it had before | yes |
| Dusk filmed on the campus, Low, a picture every quarter of a second, a lamp 4 m off | the glass goes from 0.16 to 0.47 in brightness in 24 steps, none larger than 0.016 and none back; it takes 1 % of the picture, whose own brightness never moves by more than 0.0005 a step |

The ways of bots, players and cars were not run again: the lamps stand where the old ones stood, with the same boxes. Not run here: the whole suite, the browser flows, prepush; a phone and a real graphics card were not tried.

## Looked at

Three places at noon, dusk and night, the map before this step over the map after it, from the same commit, and a fourth where an old lantern stands beside ours: [High](lamps-high.jpg), [Low](lamps-low.jpg). All of them were opened.
