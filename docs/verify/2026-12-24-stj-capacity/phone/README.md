# A phone test the owner can run (PHONE-KIT)

Capacity and validation, 24 December 2026. The nine front buildings wait until they are measured on a real phone. Nobody on the team has one;
the owner does. This folder makes a zip that costs them a few minutes: start one file with Node, open the address it prints on the phone, tap
Start, put the phone down. It runs by itself, says when it is done, and leaves one file on the computer.

It is tried from end to end here, in a browser that plays the phone. No real phone has seen it. Built from `wip/campus-pieces`
14dba3eb for now; **the one for the owner is made from the joined tree, once the lead names the commit.**

![The start page, a place being measured, the result](pages.jpg)

## Make it

```
docs/verify/2026-12-24-stj-capacity/phone/make.sh <commit> <work folder>
```

One go: a checkout of its own, the three copies from the team's step lists, the client, a run that shows which files a phone and a tablet ask
for, the zip, a short run from the zip unpacked. The result is `tile-trigger-phone.zip` in the work folder: 142 MB, 39 of them for
tablets. It isn't in the repository. The first whole run took 19 minutes here; the run from the unpacked zip was added after it.

- `FOURTH=perfoff=breakmerge` adds the furnished copy once more without BREAK-MERGED, as a fourth row. The switch is on `wip/break-merged`
  (14ccf345), not in the build tried here; that a row's switch reaches the game's address is tested (`start.test.mjs`).
- `LISTS=<commit>` and `REPAIR=<commit>` take the step lists and `steps-front.json` from elsewhere when the build's own commit doesn't have them.
  14dba3eb needs both: `LISTS=origin/wip/stj-baseline REPAIR=origin/wip/stj-architecture`.

## What the phone does

| | |
|---|---|
| Copies | today's map; the five front lists with the rectory's repair and without the tower; everything, furnished |
| Order | today, front, furnished, furnished, front, today: warmth falls on all alike |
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
| The zip, unpacked into an empty folder, from Start to Done: 34 places, three copies, two rounds | 38 minutes here. No file missing, none fetched once a copy had loaded, nothing asked of any other address |
| The 102 pictures it took on the way | looked at: the same place on all three copies, and each copy shows its own buildings |
| The screen dark for 20 seconds, then the page lost in the middle | waited and measured that place again; went on with the next place. Both are in the file |
| A tablet | starts on Medium, Low follows |
| Draws beside `tools/perf/client-perf.mjs`, today's map, the same 34 places | at most one apart at every place |
| `start.mjs` by itself | five tests |

| Mean of 34 places, Low, 639 × 294 pixels | Draws | Triangles | A picture, in software | The script's share of it |
|---|---|---|---|---|
| Today's map | 213 | 0.90 M | 239 ms | 7.8 ms |
| With the nine front buildings, furnished | **259, +22 %** | 0.96 M | 246 ms, +3 % | 9.3 ms, +19 % |
| Everything, furnished | **268, +26 %** | 0.98 M | 257 ms, +8 % | 9.5 ms, +22 % |

In software nearly all the time goes into filling pixels, so a picture hardly gets slower. The script's share follows the draws. Which of
the two a phone follows is what the phone has to tell.

### The nine front buildings draw 259, not 231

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
break and so is never merged. That is what BREAK-MERGED is for.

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
