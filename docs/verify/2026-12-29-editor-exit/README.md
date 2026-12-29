# Leaving MapMaker and opening it again (EDITOR-EXIT)

Core-feel session, 29 December 2026, main 22f2cb444. GPT's list: LEAVE-MAPMAKER together with HELD-LOD. **Nothing wrong found; nothing changed.**

One page kept open, four rounds: St. Jasper's in MapMaker, left for the menu, a match on St. Jasper's (Low, High, Low, High), left. Beside it the same four matches on a page that never opened MapMaker. Software-drawn, 960 × 540; script memory after a forced clean-up; one run each.

## Memory (script, MB)

| round | in MapMaker | Home after it | match | match, never MapMaker | Home after the match | the same, never MapMaker |
|---|---|---|---|---|---|---|
| 1 Low | 474 | 155 | 893 | 764 | 226 | 167 |
| 2 High | 553 | 254 | 996 | 912 | 299 | 224 |
| 3 Low | 602 | 301 | 901 | 888 | 304 | 231 |
| 4 High | 605 | 303 | 1,031 | 979 | 305 | 240 |

- MapMaker's map goes each time: 7,025 meshes open, 16 of its own left, the same after every round.
- Home climbs over the first matches with or without MapMaker, then levels off. What MapMaker adds stays at 59 to 75 MB and doesn't grow by the round. Pictures on the card at Home: 68 MB in every round, 7 without MapMaker.
- The matches differ by 12 to 130 MB; one run each, so I read no trend into that.
- **Lane A's case again** (St. Jasper's in MapMaker, then Sandgate on Low): 442 MB in the match, 368 fresh. Lane A had 643 and 543 on 27 December: the difference is 74 now, 100 then. The absolute figures aren't comparable (another machine setup and a newer main).

## Page elements

In the match 1,855 to 1,883 (2,036 to 2,080 without MapMaker); at Home after the match 943 or 944 in every round. **At Home straight after leaving MapMaker its page is still there: 24,056 to 24,109**, and it goes when a match starts. That is how EDITOR-PAGE-STAYS was built (set aside for a match), not a growth.

## Held guns

- Asked of the game's own choice after each visit: every kind of gun held (3 to 5 kinds, 23 to 36 guns) goes 12,000 → 2,400 → 12,000 triangles (or its own like share) at 3, 60 and 3 m.
- In play, watching bots after MapMaker for over a minute each: Low 7 changes to the simpler model and 9 back, High 9 and 16. Full detail up to 13.8 m, the simpler one from 10.2 m on (the band that keeps it from flickering). Never a model that was gone, empty or without a material.

## Black or missing things, errors

- No page error, no failed request, no visible mesh without a material, no dead picture in a material, in any round.
- Pictures looked at: `rounds.jpg` (MapMaker left, match right, rounds 1 to 4), `guns.jpg` (watching bots after a visit: Low left, High right), `blasts.jpg` (the same blasts: first and third row never MapMaker, second and fourth after it). All right. A pale, hard-edged burst in `guns.jpg` made me compare blasts: the hard edges are the effect's own look, the same on both pages. That one pale moment itself I didn't catch on the other page.
- Console: one warning each time St. Jasper's opens in MapMaker, `Setting vertex data kind 'position' with an empty array` (a mesh made with nothing in it; harmless here, `editor/*` or what it calls, lane A's to look at if they like), and "the page fell 5 to 7 s behind its match" at the start of each match, with and without MapMaker (this machine draws slowly).

## Not covered

A real graphics card; closing MapMaker with unsaved work; Medium; two players. Three font files were missing from my test page (not from the game). My first run lacked 184 of main's newest files and isn't used; the one here has every file as main has it (6,047 compared).

Scripts: `exit.mjs.txt` (`<built page> low,high,low,high st_johns maker|fresh [map to play]`), `exitguns.mjs.txt`, `exitfx.mjs.txt`.
