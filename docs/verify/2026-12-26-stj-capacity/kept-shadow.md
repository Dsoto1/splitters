# The sun's kept shadow: about once a second one picture draws it all again (26 December 2026)

St. Jasper's at night, 64 players, High, main 2e59452cc, the five starts at the east rim. The game keeps the shadow of everything that stands still (`packages/client/src/game/shadowCache.ts`) and draws it
again when it must. The counts at the rim met pictures of 850 to 900 draws beside 620 to 650; this is what they are.

**In short**

- **How often:** 15 times in 856 pictures, which are 14 seconds of the match. That is about once a second; by start between none and five in three seconds. A short look, so take the order of size, not the number.
- **What sets it off:** something came to rest (12) or moved off (3). **Nine of the 15 were doors**, four a parked vehicle settling, one two guns dropped, one bullet holes. Never the 240 pictures: that safety redraw does one cascade at a
  time, three pictures a few apart, about 75 to 125 draws each.
- **What it costs:** 190 to 250 draws more in that one picture, so 800 to 910 at these starts. The page's own time goes up by 1 to 11 ms, in the middle 3, on 25 to 35 here. Drawn by software the picture takes 15 to 25 % longer. A real
  graphics chip's share isn't known from here.
- **My recommendation: worth spreading.** Not for the 650, but because it is a hitch in one picture that comes about every second of a full match.

## Why doors do it so often

The doors of one kind share their parts, and the cache keeps the shared part while none of its copies moves (`instancesVersion`, `scenarioVisuals.ts`, `instanceRigidParts`: one hash over every copy on the map). So **any one door of that
kind, anywhere on the campus, seen or not,** throws all of them out and has all three cascades drawn again, and a second later, at rest, again.

What the perf session might try, in this order (read from the code, none of it tried):

1. **Joining can wait.** A caster that has come to rest is still drawn as a moving one until a cascade takes it. So a cascade a picture can take it, as the turning light already does (`spreadRedraws`). That is 12 of the 15.
2. **Leave out what no cascade sees.** A door outside a cascade's square doesn't change that cascade. Leaving has to be at once where it does stand in one, or its shadow stays behind.
3. **A longer rest for doors** than 60 pictures: a door that has just opened is often moved again soon, and each stop costs two pictures.

## How it was measured

[`kept-shadow.mjs`](../2026-12-24-stj-capacity/kept-shadow.mjs) hooks the cache's own functions in the page and keeps, for every picture, its draws, its time, which cascades were drawn again and what changed. It runs inside `gate-starts.mjs`:

```
STAND=20 KEPT=3600 KEPT_S=300 QUALITY=high START=spawn_2911,… node gate-starts.mjs <checkout> <map> <map> <out.json> <built client>
node kept-shadow.mjs <out.json>
```

- **The page's clock goes a sixtieth of a second a picture while it watches**, so doors, bots and vehicles move as they do at 60 pictures a second. The match kept that pace: 196 to 253 pictures a start, 200 to 255 of its ticks.
- **The 600 pictures a start asked for weren't reached**: 196 to 253 in five minutes each. The first 60 are left out, because things that had rested before joined in them; with them in it reads 19 in 1,156.
- Two earlier runs by the wall clock, at a picture a second, saw far fewer: a thing hardly ever rests for 60 pictures there. They are why the clock was changed, and none of their rates count.
- The time was taken by asking for the redraw at every eighth picture, six times a start, beside the pictures around it: once with the browser's draw calls empty and once drawn by software.
- Only High and Medium have this shadow. Low, and so the phones that choose it, isn't touched.
