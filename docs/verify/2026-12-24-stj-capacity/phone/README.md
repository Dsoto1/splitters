# A phone test the owner can run (PHONE-KIT)

Capacity and validation, 24 December 2026. The nine front buildings wait until they are measured on a real phone. Nobody on the team has one;
the owner does. This folder makes a zip that costs them a few minutes: start one file with Node, open the address it prints on the phone, tap
Start, put the phone down. It runs by itself, says when it is done, and leaves one file on the computer.

It is tried from end to end here, in a browser that plays the phone. **The owner's phone has measured since, with the page: [what it found](results-2026-12-25.md).**

**Easier still, since 25 December: [the same test as one private page](page/README.md)** that the owner only opens on the phone, with the copies of 25 December
and drawing round 3. The zip stays as the second way.

**The zip for the owner is made** (24 December, 19:54 UTC): 142.0 MB, SHA-256
`cedfbdbbadc2932244cd416bce10f3d53cb22e9e43f26794bef3c02e270c1fff`. It is neither in the repository nor on GitHub.

| Made from | |
|---|---|
| The game | `wip/phone-build` 93b5b577: the page round, the campus pieces, BREAK-MERGED |
| The step lists | `wip/stj-baseline` 708aba3b |
| The rectory's repair, `steps-front.json` | `wip/stj-architecture` d0cd71cf |

## What the pictures cost, from this build

Draws, the mean of the 34 places on Low, 639 × 294 pixels, nobody else on the map:

| Copy | without BREAK-MERGED | with it | saved |
|---|---|---|---|
| Today's map | 213 | **205** | 8.5, 4 % |
| With the nine front buildings, furnished, the rectory mended | 259 | **229** | 30, 12 % |
| Everything, furnished | 268 | **231** | 37, 14 % |

**The nine front buildings cost 16 draws more than the map as players have it now** (213 → 229, +8 %), if BREAK-MERGED comes with them; without it 46
more. Once today's map has BREAK-MERGED as well, the step is 25 (205 → 229, +12 %). The most at one place is 32 more, by the gable house.

- **The owner decided on 215 → 231.** That 231 was the buildings without their furniture; furnished they drew 259 (below). With BREAK-MERGED the
  number they were given is about right again, now with every room furnished.
- **BREAK-MERGED changes no picture** (Low, 480 pixels wide): I compared all 102 pairs, with it and without, and only pickups that turn on the
  floor differ.
- Counted with the zip's own files, after each place had settled. Without BREAK-MERGED every place comes out within one draw of the older
  build (14dba3eb).
- Draws are the script's work. What they cost in milliseconds is the phone's to say.

![The start page, a place being measured, the result](pages.jpg)

The result on the right is the short test here, two places drawn in software; it says nothing about a phone.

## Make it

```
LISTS=origin/wip/stj-baseline REPAIR=d0cd71cf61 FOURTH=perfoff=breakmerge docs/verify/2026-12-24-stj-capacity/phone/make.sh 93b5b57737 <work folder>
```

One go, 38 minutes here: a checkout of its own, the copies of the map from the team's step lists, the client, a run that shows which files a
phone and a tablet ask for, the zip, a short run from the zip unpacked. The result is `tile-trigger-phone.zip` in the work folder; about 39 MB of
it are for tablets.

- `FOURTH=perfoff=breakmerge` adds the furnished copy once more without BREAK-MERGED, as a fourth row ("The same, drawn the old way").
- `AGAIN=1` packs and plays once more without building, when only a word of the kit has changed.
- `LISTS=<commit>` and `REPAIR=<commit>` take the step lists and `steps-front.json` from elsewhere when the build's own commit doesn't have them.
  The zip's MORE.txt and the results name all three commits.

## What the phone does

| | |
|---|---|
| Copies | today's map; the five front lists with the rectory's repair and without the tower; everything, furnished; the same without BREAK-MERGED |
| Order | all four, then all four in the opposite order: warmth falls on all alike |
| Places | the campus session's 34: four worked out from today's map, 30 from `views-phone.json` (`places.json`) |
| Level | the one the game picks for that phone, Low. A tablet starts on Medium; Low follows in rounds of its own |
| Time | the still picture drawn for half a second or more, one pixel asked back behind each, so it counts only when it is finished. Not held to 60 a second. The middle one of five stretches |
| Beside it | the script's share, draws, triangles, seconds until the loading screen is gone, megabytes, a small picture of each place |
| Left out | other players, flames, smoke |

Three things to know when reading the numbers:

- **Script and graphics chip are added up**, because one waits for the other here. In play they overlap, so a place a little over 16.7 ms can
  still run at 60. Copy against copy is the safe reading.
- **It is the picture alone.** A match costs more.
- **Loading is over the owner's Wi-Fi**, nothing packed, nothing kept from the load before. The copies compare; the seconds aren't the real
  site's.

If the phone runs out of memory, its browser loads the page again and the run goes on where it was. After three such starts that copy is left out
and the file says so.

## Tried here

At this machine's own address in its network, not 127.0.0.1, over plain http, in Chromium with an iPhone's size, finger and name. The browser
itself says the page isn't secure, as a real phone's would; the game starts all the same.

| Tried | How it went |
|---|---|
| **The owner's zip,** unpacked into an empty folder, from Start to Done: 2 places, four copies, two rounds | Done. No file missing, nothing asked of any other address |
| The same files at all 34 places on all three copies, with BREAK-MERGED and without, one round | Done. No file missing, none fetched once a copy had loaded. The pictures are the older build's (next row), but for a wash basin in Harlan Pryce, 5 cm further in, and pickups that turn |
| The older build's zip (14dba3eb), whole: 34 places, three copies, two rounds | 38 minutes here, the same result; I looked at its 102 pictures: the same place on all three copies, each with its own buildings |
| The screen dark for 20 seconds, then the page lost in the middle | waited and measured that place again; went on with the next place. Both are in the file |
| A tablet | starts on Medium, Low follows |
| Draws beside `tools/perf/client-perf.mjs`, today's map, the same 34 places | at most one apart at every place |
| `start.mjs` by itself | five tests |

That whole run, before BREAK-MERGED:

| Mean of 34 places, Low, 639 × 294 pixels | Draws | Triangles | A picture, in software | The script's share of it |
|---|---|---|---|---|
| Today's map | 213 | 0.90 M | 239 ms | 7.8 ms |
| With the nine front buildings, furnished | **259, +22 %** | 0.96 M | 246 ms, +3 % | 9.3 ms, +19 % |
| Everything, furnished | **268, +26 %** | 0.98 M | 257 ms, +8 % | 9.5 ms, +22 % |

In software nearly all the time goes into filling pixels, so a picture hardly gets slower. The script's share follows the draws. Which of
the two a phone follows is what the phone has to tell.

### Why it was 259 and not 231

`OLD_BUILDINGS.md` and the owner's decision give 215 → 231 draws for these places. **That is the buildings without their furniture.** The
package to be placed is the five lists together, every room furnished. Counted again with `client-perf.mjs` at the campus session's views, one
build with each map in it (844 × 390, today's map 852 × 393):

| Copy | Model files | of them drawn one by one | Draws, mean of 34 |
|---|---|---|---|
| Today's map | 154 | 13 | 214 |
| The nine buildings alone (`draft-old-buildings.json`) | 165 | 23 | **229, +7 %** |
| The five lists together, furnished | 201 | 47 | **256, +20 %** |

The buildings alone match that page group by group: 390, 273, 132, 257 and 183 there, 390, 273, 132, 257 and 183 here. The tool takes two of its
34 places from each map's own starts, and the lists move those; at the very same places, as the kit has them, it is 213 → 259. The
rectory's repair changes nothing: at the other 32 places at most one draw.

So 27 of the 42 extra draws come with the four lists that furnish: beds, sofas and stoves in many colours, each a file of its own that can
break and so is never merged. BREAK-MERGED merges them, and brings the 259 to 229.

## What can't be tried here

- **Safari on an iPhone.** There is only Chromium here, told to be a phone. Safari could refuse something, or run out of memory sooner. Its clock
  only knows whole milliseconds; that is why a place is drawn for half a second.
- **Real heat, and how fast a phone is.** Drawing is software here. The milliseconds on this page only show that measuring works.
- **Whether the screen stays on.** Over plain http a phone refuses the usual way to ask for that, so a black, silent film plays. By WebKit's own
  rules that is enough; not tried. If the screen goes dark all the same, the run waits and goes on once it is woken.
- **A Mac.** `start.mjs` ran on Linux with Node 22; it is written for 18 and newer.

## The files

| | |
|---|---|
| `kit/` | what goes into the zip: `start.mjs`, `README.txt` for the owner (one screen), `MORE.txt` (if something is in the way, what is measured, which commits it was made from), the page, the measuring part, the film |
| `make.sh`, `pack.mjs` | make it |
| `drive.mjs` | plays the phone or the tablet |
| `compare.py` | prints a `results.json` place by place; `--page <file.html>` shows what the phone drew |
| `start.test.mjs` | the order, a lost page, a copy that never loads, a tablet, a computer that stops, another site's page: `node --test` |
