# Rewind Mine: the six pictures again, on the joined code (for the lead; never merges)

`wip/rewind-mine-5` a7a51d677 (with `wip/play-round-11` and `wip/flicker-lines` in it), Rockfall Canyon and Fort Meadow, High, frames stepped on a stopped clock.

1. **Lying**, a Proximity Mine beside it: arming, just armed, then at 4 m and 8 m. The arrows go a second after it arms.
2. **Sent back**: seen, and your own view (no shape within 4 m; the health sign).
3. **No place free** (seen, and your own), **shot**, **taken up**. (The second hourglass and the Proximity Mine are picture 1's, still lying there.)
4. **Four players**: lying 4 m from player 1 at dusk, small and dark on grass; somebody sent back.
5. **The flag** dropped at the mine: the ring and the lines in player 1's view alone.
6. **In the hands, thrown, landed, the pickup.** (Thrown shows the plain disc: its model was still on its way in, the clock being stepped faster than files load.)

## 7 and 8: as easy to find as a Proximity Mine (04:10 UTC)

Once armed, the two gold rims glow steadily (never brighter than the Proximity Mine's red light) and a dark foot slides
out under them, for pale ground by day. Both mines in the same spot, one player's quarter of a four-way screen (640 × 360),
noon, dusk and night, grass and gravel, 4 m and 8 m. Sheet 7 enlarges the spot (each pixel shown larger); sheet 8 is the
quarter view as it is. Sheets 1 to 6 were taken again with this look (04:35 UTC, 72d892e15).

How much each stands out from the bare ground (sum of colour differences / strongest pixels):

| | Proximity Mine | Rewind Mine before | now |
|---|---|---|---|
| grass, dusk, 4 m | 914 / 66 | 3468 / 43 | 4333 / 59 |
| grass, dusk, 8 m | 293 / 38 | 479 / 30 | 1358 / 60 |
| gravel, dusk, 8 m | 296 / 32 | 292 / 26 | 878 / 57 |
| gravel, night, 8 m | 188 / 24 | 226 / 19 | 725 / 48 |
| grass, noon, 8 m | 894 / 42 | 692 / 43 | 897 / 45 |
| gravel, noon, 8 m | 1110 / 46 | 319 / 27 | 711 / 35 |

Noon on pale gravel at 8 m is the one place it still measures under the Proximity Mine, whose body is all black.

## 9: the four sounds

`9-sounds.ogg`, 6 s, one after the other with a second of silence after each: armed (`rewind.tick`), sent back
(`rewind.snap`), no place free (`rewind.fail`), shot (`rewind.break`). Made by the game's own code (`audio/synth.ts`,
first variant) at the levels the game plays them (the tick as the first one, when it arms; later ticks are under half that), as heard right beside you; without distance, room echo and the
player's volume setting.
