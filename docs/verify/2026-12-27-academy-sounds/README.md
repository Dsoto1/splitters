# The academy's sounds: what the ambience leaves of them

27 December 2026, lane A. What was built: docs/AUDIO.md, "Clocks, flags and birds" and "Interiors sound like interiors". Everything here is measured, by the files and by recordings of the page's own mixer. **Nobody has heard it on speakers.**

## What the first recording showed

St. Jasper's on Low, the mixer's output recorded at five places (quad, chapel, pool hall, under the flag, 45 m from the clock tower):

- The rooms ring as designed: after a pistol shot the 50 ms levels fall by 6, 4 and 4 dB a step in the chapel, by 6 and 4 in the pool hall, and outdoors straight to the breeze.
- The birds stand 9 to 17 dB out of the breeze in their bands.
- **The clock chimed (the page counted it) and could hardly be made out:** its four bells stood 7 to 9 dB over the noise right beside each note, less than the ear needs next to a whole band of wind. A low bell (415 Hz) sounds where the breeze is strongest.
- **The breeze covered somebody else's steps on concrete from 4.5 m on.** The levels in docs/AUDIO.md say how loud a sound is, not what covers it.

## What changed

| | Before | Now |
|---|---|---|
| The bell's note | 415 Hz | 622 Hz: 11 dB over the breeze at 40 m, 7 at 70 m |
| Campus bed (St. Jasper's alone uses it) | gain 0.155, -33 dBFS | 0.078, -39 |
| Hall bed (St. Jasper's alone uses it) | 0.17, -34 | 0.085, -40 |
| Birds, flag | | 4 dB lower: they still stand out, and a step near them does too |

## The second recording, with the change

The same five places in the page, the same way:

- **The clock is out of the breeze now:** its four notes stand 15 to 16 dB over the noise right beside each of them, 45 m from the tower (7 to 9 dB before).
- Chapel and pool hall ring for as long as before and can be followed for about 0.2 s longer, the bed under them being lower; outdoors still no echo.
- The birds still stand 9 to 24 dB out in their bands, the flag's cloth 9 to 23.

## How far off a step stands 3 dB out of each bed

`node --import tsx ../../docs/verify/2026-12-27-academy-sounds/mask.mts steps` from packages/server; metres, up to the 30 m at which a step stops playing.

| Bed | Maps | Concrete | Metal | Wood | Grass | Dirt | Gravel | Snow |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Campus, now | 1 | 8.5 | 7 | 9 | 29.5 | 11.5 | 24 | 9.5 |
| Hall, now | 1 | 7.5 | 7 | 9.5 | 27 | 12 | 12 | 11 |
| **Industrial** | 15 | 4.5 | 4 | 4.5 | 13 | 5.5 | 7.5 | 5 |
| **Coast** | 5 | 5 | 4.5 | 5.5 | 6 | 7 | 7 | 6 |
| **Nature** | 11 | 6 | 5 | 7 | 18.5 | 8.5 | 8.5 | 7.5 |
| **City** | 17 | 9 | 3.5 | 3 | 29.5 | 6 | 20.5 | 10 |
| Desert | 12 | 20.5 | 12 | 10.5 | 30 | 17 | 30 | 26 |
| Night, station, cold, jungle | 21 | 30 | 28 to 30 | 14.5 to 30 | 28.5 to 30 | 24.5 to 30 | 30 | 30 |

Not changed here: the four bold ones, on 48 maps. 6 dB lower they would let a step on concrete through to 8.5, 9.5, 11 and 17 m (`steps 6`). That is how the game sounds on half its maps, so it is a proposal of its own (QUEUE, STEPS-UNDER-BEDS).

The measure is simple: the step's loudest 93 ms against the bed's median in the same third octave, no head, no speakers, no other sound. It compares beds with each other well; its metres are not what a person hears to the metre.
