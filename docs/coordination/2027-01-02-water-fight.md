# WATER-FIGHT: shooting and being hit in water

Core-feel session, `wip/water-fight` off main 7ce500d1a6. Part 1 (what happens today) 11:35 UTC 01-02.

## How it was measured

The real match and the real predicting page (`Match`, `LocalPlayer`, `HitMarks`) without a browser, on a bare test map: a bank, 9.5 m of water, a bed. Shooter and target are held still (or the target moves sideways at 3 m/s), the target's health is high enough that nobody dies, so every hit has its own marker. 12 shots a row, 6 with the shotgun; 35 degrees down or up, or level under water. "Far" is the same shot from a tower 38 m away, so the round is still flying when it goes in. What the event code in `session.ts` and `seatPlayer.ts` does with the match's events was read, not seen: the look in a browser, online and in split screen, comes with part 2.

## What the host does

| Gun | Water to the target | Host's hits | Damage a shot | Stops in open water |
|---|---|---|---|---|
| Pistol (24) | 0.8 m | 12 of 12 in all five cases | 6.2 to 10.4; far 4.4 | |
| Pistol | 1.15 m | 0 | 0 | 12 of 12, after 0.98 m |
| Rifle (18) | 1.5 m | 12 of 12 | 8.6 to 9.9 | |
| Rifle | 2.65 m | 12 of 12 | 2.1 to 3.0 | |
| Rifle | 3.05 m | 0 | 0 | 12 of 12, after 2.85 m |
| Revolver (90) | 4.1 m | 11 or 12 of 12 | 10.9 to 25.3 | |
| Revolver | 4.6 m | 0 level; 3 and 11 of 12 going up and from far (spread) | 0 to 12 | the rest |
| Shotgun, first trigger (10 x 12) | 1, 3, 6 m | 60, 60, 54 to 59 of 60 pellets | 118 to 125, 122 to 123, 100 to 122 | never |
| Shotgun, both barrels (16 x 12) | 1, 3, 6 m | 92 to 96, 69 to 96, 35 to 64 of 96 | 189 to 197, 139 to 199, 62 to 131 | never |
| Crossbow (slow bolt) | 1, 6 m | 12 of 12 | 100 | never |

Dry to water, water to dry, both under, and a moving swimmer differ only by the spread. A wall 0.25 m behind the reach is never touched.

**For the owner's choice: water takes nothing from the shotgun.** The same shots with the water taken away: 118 to 125 (1 m), 122 to 123 (3 m), 100 to 121 (6 m) on the first trigger; 189 to 197, 139 to 198, 62 to 131 on both barrels. Equal within the spread. At 3 m under water one shot takes about 122 where a rifle round takes nothing. The cause: only weapons with a `ballistic` entry meet the water (`bulletSegment`); pellets, both triggers, go the plain ray's way, which doesn't ask for water. So do all pellet guns (sawed-off, automatic, blunderbuss, net scattergun, volley carbine, runebreaker), the mounted machine gun, sentries and the Gilded Pistol; beams too, where it may be meant. Nothing of this is changed.

## What shooter and swimmer get

| | Today | Right? |
|---|---|---|
| Marker, all rounds and pellets | on every shot that did damage, on no other | yes |
| **Where the shooter's own round ends on a miss** | flies on to the bed or beyond: 12 to 16 m past the host's stop downwards, 63 to 66 m under water, 75 to 81 m upwards | **no** |
| The same, a wall 0.2 m behind the stop | drawn on the wall, with its hole | **no** |
| Other people's rounds still in the air | traced without water as well | **no** |
| Pellets | end where the host says (0.00 m) | yes |
| Splash, a round that lands at once | one, going in or coming out | yes |
| **Splash, a round still flying at the surface** | none (12 of 12) | **no** |
| **Sound of a round spent in open water** | the knock of a hard wall | **no** |
| Swimmer's direction, rounds and pellets | points at the shooter for 0.4 s, as on land | yes |
| Drowning | the same red edge without an arrow; inside 0.4 s after a hit the hit's arrow stays | yes |
| **Any blast anywhere on the map** | sets the direction of the next loss for 0.4 s, however far: a swimmer running out of air (or burning) is pointed at a stranger's rocket | **no: it gives people away** |
| **Bolt, arrow, nail on a further split-screen player** | no direction at all; the first player has it | **no** |
| Kill cam after a round that was still flying | doesn't know where it came from (only set for rounds that land at once) | small |

The third and second from last aren't the water's own; they show there most.

**Not ours, found on the way: a bolt that hits and doesn't kill shows its shooter no marker** (12 of 12, on land the same): `hitMarks.ts` and `hitCues.ts` don't read `land` events. It looks like an omission in HIT-FEEDBACK rather than a choice; the weapons session's file.

## Already in lane A's `wip/swim-look-20270101` b1e94898f0

The muffled stop (`spentInWater`) and the delayed round's splash (session.ts, `impact`). Both are theirs and aren't built again here. One gap in the splash: a round that leaves the water and is then lost in the sky (`gone`) makes none.

## What is mended in part 2

1. `traceBullet` (`sim/gunplay.ts`) takes the water: the same sum as the host's `bulletSegment`, for your own rounds (`prediction.ts` `hitscanShot`) and others' flying ones (`session.ts`, `shot` event).
2. A blast gives a direction only if it can have reached you (`session.ts` and `seatPlayer.ts`, `explode`).
3. `land` sets the direction for further players; `impact` tells the kill cam where from.

The host's own sum isn't touched: no damage, range or message changes.
