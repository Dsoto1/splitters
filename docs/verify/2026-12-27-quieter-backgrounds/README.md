# Four backgrounds 6 dB quieter (STEPS-UNDER-BEDS)

Owner approved, 27 December 2026, 19:57 UTC (GPT's MASTER be7a6a243): "Lower only the four ambient mixes by 6 dB. Keep footstep, speech and weapon levels, other backgrounds and map content
unchanged." The reason: outdoors a running enemy's steps drowned in the industrial, coast, woods and city backgrounds a few metres off.

| Background | Gain before | Now | Maps |
|---|---|---|---|
| City (`ambience.city`) | 0.13 | 0.065 | 17 |
| Industry (`ambience.industrial`) | 0.14 | 0.07 | 15 |
| Woods (`ambience.nature`) | 1.0 | 0.5 | 11 |
| Coast (`ambience.coast`) | 0.2 | 0.1 | 5 |

Nothing else in `content/sounds.json` changed.

## Recorded in the game, one map of each

[`hear.mjs`](hear.mjs) plays a page of the real game, stands the player at a start and plays the game's own concrete footstep 6, 10 and 14 m away, six
steps at each, recorded behind the mixer. Before is the round with the academy's sounds (eea2d0f13), after is this branch (ff0713c71). The same map, place, steps and
volume. [`steps.py`](steps.py) reads how far a step's strongest band stands above the background's louder moments in that band (the middle of the six).

| Map (background) | Background itself | Step at 6 m | 10 m | 14 m |
|---|---|---|---|---|
| Cedar Lane (city) | −33.7 → −39.9 dB | 13.7 → **21.9** dB | 10.6 → **17.5** | 6.1 → **14.4** |
| Ironworks (industry) | −34.5 → −40.2 | 6.1 → **14.3** | 4.4 → **11.2** | 6.1 → **8.2** |
| Saltmarsh Harbor (coast) | −35.3 → −41.1 | 8.0 → **14.5** | 5.4 → **9.9** | 3.1 → **7.8** |
| Market Town (woods) | −36.8 → −41.9 | not comparable | not comparable | 10.8 → **17.0** |

- **The background can still be heard:** between two steps it is what the recording holds, at −40 to −42 dB, 5 to 6 dB under today's.
- On Market Town a burst of something louder falls into the first steps of the recording before (3 to 4.5 s), so only 14 m can be compared.
- By reckoning (docs/AUDIO.md): a step on concrete stands 3 dB out up to 8.5 m on an industrial map (4.5 before), 9.5 m on a coast (5), 11 m in woods (6),
  17 m in a city (9).

## Not done

Counted, not listened to by a person on speakers or headphones; lane B compares the same four maps by ear. No other surface than concrete, no weather.
