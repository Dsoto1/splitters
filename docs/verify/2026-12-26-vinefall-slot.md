# vinefall_sanctum: the new file beside today's map

26 December 2026, Athletics session (lane B). Measured only: nothing in the file was changed, nothing is on the map list. No picture of it here on purpose; faults are given as coordinates.

- **New:** the owner's file (sha256 2d070247…0cdc), put under the id with lane A's `intoSlot`. **Old:** main's own map of that id. Both on main 2e59452cc, same seeds.
- All of this ran in a container without a graphics card: draws are exact counts, picture times only compare the two maps with each other. No person and no real device has played it.

## In short

**Nothing found that stops a player. One thing is over the limit: on High the new map draws more than 650 a picture at its busiest starts** (711 to 779 for one player; today's map 424 to 506). In the check St. Jasper's uses, with 24 players: 915 and 773; today's map 599 and 534. On Low it stays under the limit, with one player and with two.

## Loading and modes

- The file and the copy load without a complaint; `slot-check` has nothing to say. Format 79, as main.
- The same eight modes on both: Team Deathmatch, Capture the Flag, King of the Hill, Deathmatch, Roulette, Fort Wars, Elimination, Zombies. Each was started without a screen with two people and ten bots and ran 45 seconds without an error, on both maps. 8 to 24 players on both.
- In the browser: Team Deathmatch with one player (Low, High) and with two (Low, High), Capture the Flag with two (Low, looked at): no page error in the runs that listen for one. The other modes were not opened in a browser.
- The old map carries a fixed team layout of 12 against 12, the new one none.

## Places

| | New | Old |
|---|---|---|
| Starts (a side, a side, shared) | 48 (12, 12, 24) | 36 |
| Starts out of play | 0 | 0 |
| Pairs of opposing starts in sight of each other | 0 of 144 | 0 of 144 |
| Tight starts | 4 | 0 |
| Spots a standard body reaches (1 m apart) | 34,297 | 23,487 |
| of these with no way back to a start | 0 | 0 |
| ways to fall out of the map | 0 | 0 |

- **Small body, new map:** 32,757 spots, none without a way back, no fall.
- **Tight starts:** (30, 0, 46), (−30, 0, −46), (18, 0, 34), (−18, 0, −34): the nearest wall is 1.00 m off and three of eight directions are free for more than 1.5 m. There is room to stand and to leave. All four are shared starts.
- **Edges of play:** 29 spots in 8 places count as out of play, most of them about 8 m up at z ±57, two near the ground at (−32, 1, −54) and (−48, 1, −52). A body put on each came back into play by itself or was put back after 6 seconds. The old map has one such place.
- **A narrow gap, on both maps alike:** (−11.2, 0, −11.6) and its mirror (11.2, 0, 11.6). A standard body can walk in and gets out in 5 to 8 of 36 directions; a small one gets out easily. A large one doesn't fit in. One bot stood there for more than a minute in one of 64 matches on the new map, in none on the old.
- **Carried ways:** the two jump pads land in play. The two passages that open for about 18 seconds carry bodies of 0.5, 1 and 1.4 times the standard size both ways. Both ziplines carry a small and a standard body to the end; a large one comes off after half a second, stands at (±24.3, 4.9, ∓20.6) in play and can walk on. The same on the old map.
- What a player can set off by hand was set off in Team Deathmatch, Capture the Flag and Deathmatch: it does what it should, and the match goes on.

The walk counts doors as open.

## Matches: 16 seeds a mode and map, bots at normal skill (128 matches)

| | TDM 12 v 12 new / old | CTF 12 v 12 new / old | Deathmatch, 12 new / old | Story's size, TDM 10 v 12 new / old |
|---|---|---|---|---|
| Length, middle (shortest to longest), minutes | 13.0 (10.4–13.8) / 12.7 (10.0–13.4) | 13.6 (5.9–16.3) / 7.3 (2.4–10.7) | 10.0 (9.6–10.0) / 8.2 (6.1–10.0) | 3.2 (2.5–4.3) / 3.2 (2.6–3.9) |
| Wins, first side : second side | 11:5 / 12:4 | 6:10 / 9:7 | – | 12:4 / 13:3 |
| Back in an enemy's sight (within 100 m) | 10.9 % / 17.7 % | 9.6 % / 16.3 % | 6.2 % / 45.7 % | 7.3 % / 14.7 % |
| the same within 20 m | 0.2 % / 0.1 % | 1.1 % / 0.2 % | 0 % / 30.0 % | 0.3 % / 0.1 % |
| Killed within 5 s of coming back | 1.3 % / 1.4 % | 5.0 % / 3.4 % | 1.9 % / 8.1 % | 1.5 % / 1.2 % |
| Bots standing still for 25 s or more | 44 / 43 | 0 / 0 | 4 / 1 | 11 / 12 |
| Bodies out of play | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

- **Correction, same day:** these matches were filled with bots in random looks, not with the bots the new file names itself. With those the first side wins Team Deathmatch far more often, 73 of 80, and Capture the Flag 57 of 80, from either end; Capture the Flag then takes about 10 minutes. The cause is in 2026-12-26-side-mix.md.
- Every match ended by itself, every team match with a winner. **Capture the Flag takes nearly twice as long:** 61 captures from 719 takes, against 67 from 274.
- **The first side wins Team Deathmatch more often on both maps;** with 16 matches that is a hint, not a proof. In Story's size the first side is the one with ten.
- Bots standing still: 30 places on the new map, none out of play. Of the seven I followed, six were holding a post. From every place the standard body gets out, the gap above included; only there does a body of 1.4 times the size not.
- No death by falling out: the deaths without a killer that I grouped are bots' own explosives.

## Draws and picture time

The five heaviest starts of each map, each in its heaviest direction (found by counting all starts in eight directions). Limit 650 a picture.

| | New: draws | Old: draws | New: time | Old: time |
|---|---|---|---|---|
| Low, one player | 315–330 | 206–222 | 447–483 ms | 364–393 ms |
| Low, two players | 406–418 | 260–286 | 571–650 ms | 577–626 ms |
| High, one player | **711–779** | 424–506 | 854–958 ms | 673–749 ms |
| High, two players | **909–972** | 620–**782** | 4.1–7.2 s | 7.4–11.0 s |

- Low at 960 × 540, High at 480 × 270. Middle value at each start. Two players on High gave only 3 to 10 pictures a start, so its times say little. Single pictures went higher: 1,253 (one player), 1,657 (two), also 895 on the old map; I have not looked into why.
- **The heaviest starts on High:** (40, −0.15, 42) 779, (30, 0, 46) 743, (44, 0, −50) 740, (−44, 0, 50) 717, (40, −0.15, −42) 711. Over all starts and directions, in a quicker count, the middle is 347 (old 210) and the highest 686.
- **St. Jasper's own check** (`perf96.mjs`, High, limit 650), here with this map's full 24 players: spread out 915 (old 599), crowded together 773 (old 534). It fails on the new map and passes on the old. The fight differs from picture to picture, and slow pictures leave few to average, so read these as about.
- Where the draws of the 915 go: the picture itself 569, the depth map 155, shadows 87, sun shafts 79 (with the sun in view; they are visible, no waste), the water's mirror 25.
- Loading shaders after the start: none to speak of on either map (0 to 2).

## For the lead to decide

1. **High over 650.** The limit was set for St. Jasper's; whether it binds this map is yours or the owner's to say. My recommendation: don't hold the map back for it, measure it on a real computer first, and look for savings in our code rather than in the owner's file.
2. **The narrow gap** is in today's map too. Leave the file as it is and tell the owner the coordinates.

## Not proven

Real devices and real players; the way from the import through the mission and back (lane A); King of the Hill, Roulette, Fort Wars, Elimination and Zombies beyond 45 seconds.
