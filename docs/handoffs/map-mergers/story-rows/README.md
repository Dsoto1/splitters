# STORY-ROWS: opening time and memory, rows against the Atlas

**After the mend (31 December, main 364b9cc82): both leaks are gone.** Numbers in section 4; sections 1 to 3 describe the state before it.

**Short answer:** the rows open as fast as the Atlas. With a new save they cost no more JS heap; with much unlocked they keep 5.3 to 5.4 MB of heap that nobody uses, even after leaving. That comes from one line, and leaving it out in a trial brought the growth from 6.2 MB down to 0.3 MB. The code is the same on `main` at 292b83170.

30 December 2026. All times are **software** drawing in this container: good for comparing the two, no measure of a real device.

- **Old:** the front end of 376cb4533 (first parent of b8ae468546), the Atlas. **New:** b8ae468546, the rows. Both are production builds with everything else the same.
- **Order:** old, the same old build again (A/A), and new took turns, five rounds, each in a fresh browser session. 60 sessions, no page error.
- **Desktop** 1920 × 1080 on High, **phone** 844 × 390 at double density on Low. "Much unlocked" has every mission won.
- Story was pressed about 4 s after Home had stopped loading, so the page's code was already there. Files came from this machine: a slow line isn't measured.

## 1. From the press to the first complete picture (every image loaded, decoded and drawn), ms

Middle value of the runs, lowest and highest in brackets. The two old columns are the same build, so their difference is the noise.

| | Old | Old again | New |
|---|---|---|---|
| Desktop, new save, first visit | 493 (413–634) | 524 (467–545) | **425** (418–456) |
| second visit | 451 (388–518) | 430 (388–459) | **389** (369–435) |
| Desktop, much unlocked, first visit | 474 (440–502) | 522 (443–592) | **434** (404–535) |
| second visit | 439 (364–456) | 404 (368–513) | **395** (378–498) |
| Phone, new save, first visit | 142 (93–168) | 153 (128–172) | **113** (112–129) |
| second visit | 112 (99–136) | 123 (96–167) | **116** (104–121) |
| Phone, much unlocked, first visit | 139 (97–154) | 141 (103–146) | **158** (125–206) |
| second visit | 135 (97–137) | 110 (93–134) | **126** (107–154) |

The same build differs from itself by up to 48 ms, and the ranges overlap nearly everywhere. So: no slower on the desktop, and on the phone no difference that can be told from noise. The page's words and buttons stand after 22 to 29 ms (old) and 26 to 35 ms (new).

Long work on the main thread in the first visit, with much unlocked: desktop 383 / 396 → **671 ms**, phone 50 / 0 → **308 ms**. With a new save it doesn't grow (404 / 383 → 399; 61 / 56 → 0). The cause is point 1 in section 3; it runs beside the page's own pictures, so the times above hardly show it.

## 2. Memory

**JS heap after a forced clean-up, change against Home before the first visit, MB** (Home itself: 53 to 54). Runs of one kind differ by 0.1 at most.

| | Story open: old / old again / new | Back on Home: old / old again / new |
|---|---|---|
| Desktop, new save | −0.3 / −0.3 / −0.3 | −0.3 / −0.3 / −0.3 |
| Desktop, much unlocked | −0.3 / −0.3 / **+5.7** | −0.3 / −0.3 / **+5.4** |
| Phone, new save | −0.5 / −0.5 / −0.4 | −0.4 / −0.4 / −0.4 |
| Phone, much unlocked | −0.5 / −0.4 / **+5.6** | −0.4 / −0.4 / **+5.3** |

"Back on Home" is after the second visit; that visit adds nothing more.

**Pictures on Story's page** (desktop and phone alike). The decoded size is worked out as width × height × 4 bytes; each file counts once.

| | Old | New |
|---|---|---|
| New save: images / decoded / fetched on the first visit | 4 / 4.1 MB / 118 KB | 10 / 7.2 MB / 210 KB |
| Much unlocked | 4 / 4.1 MB / 52 KB | 26 / 15.0 MB / 234 KB (desktop), 318 KB (phone) |

After leaving, none of Story's images is held by the page's code in either build: the same 4 files, 7.5 MB, all Home's. What the browser and the graphics card keep in caches of their own isn't measured.

## 3. What is plainly wasteful, worst first

1. **A portrait drawn that nobody sees:** `packages/client/src/frontend/design/atlasRows.ts:50`. The row's tooltip wants only names, but takes them from `o.someone(id).name`, and `someone` (`frontEnd.ts:1371`) also fetches the portrait. One look has no shipped portrait, so `portraits.ts:172` loads its model, draws it and reads it back. It happens once per session, as soon as that name appears in a tooltip.
   *Tried* on the built file, tooltip names without `someone`, two runs each: heap +6.3 and +6.2 → **+0.3 and +0.3 MB**; long work 712 and 641 → **375 and 412 ms**. Remedy: a name of its own for the tooltip (`lookName`), or make `picture` in `someone` start only when it is read. Capturing the missing portrait would help too, wherever that look is shown.
2. **Every old Home page stays in memory**, in both builds, so not the rows' doing: `packages/client/src/frontend/design/home.ts:236`. The painting is one element for the whole session (`paint`, line 117), and each new Home adds an `error` listener to it that holds that whole page. Per return to Home about 145 elements, 3 image elements and 0.02 to 0.06 MB stay; seen over ten visits in one session, and a heap snapshot names this listener as the holder. Small, but it never ends. Remedy: remove the listener when the page is left, or keep one listener beside the painting.
3. **Every card's picture loads at once,** seen or not: `atlasRows.ts:67`, 640 × 360 for a card 244 wide on the desktop and 139 on the phone. That is most of the 15 MB. `loading="lazy"` would spare the rows further down. Not tried; today it costs no time that can be measured, so last.

## 4. After lane A's mend

31 December 2026, same method, again **software** drawing. **Before:** main 573d82893, built once and measured twice in turn (A/A). **After:** 211a6384f, on main since 364b9cc82 with no difference in the front end's files. Three rounds, 27 sessions (nine each for desktop and phone with much unlocked, and for desktop with a new save), no page error. The phone with a new save wasn't repeated. Middle value, lowest and highest in brackets.

| Much unlocked | Before | Before again | After |
|---|---|---|---|
| Heap kept after leaving Story, desktop, MB | +5.4 | +5.4 | **−0.3** |
| the same, phone | +5.3 | +5.3 | **−0.4** |
| Long work on the first visit, desktop, ms | 733 (612–834) | 679 (676–803) | **354** (354–391) |
| the same, phone | 353 (303–368) | 290 (267–354) | **53** (0–58) |
| First complete picture, first visit, desktop, ms | 444 (378–467) | 463 (439–465) | 400 (397–436) |
| the same, phone | 170 (159–173) | 142 (140–156) | 158 (124–178) |
| second visit, desktop | 389 (384–400) | 408 (372–454) | 389 (380–401) |
| second visit, phone | 117 (104–120) | 137 (120–150) | 113 (98–135) |

- **Opening time:** no difference that can be told from noise. What went is the work beside it.
- **New save, desktop:** nothing changed, as it should: heap −0.3 MB before and after, long work 363 / 378 → 388 ms, first picture 391 / 398 → 427 ms with wide, overlapping ranges.
- **Portraits for a tooltip:** none is drawn any more, judged by the 5.6 MB and the long work that went. The list of files fetched can't show it: it held no portrait model before the mend either. The files themselves are the same in all three.
- **Tooltips and faces:** the row tooltips' words are the same before and after in every session, and so are each card face's name and picture file; every one had loaded. The tooltip holds words only, so its picture is the face on the card. Compared as text, not judged by eye.
- **Return to Home:** 145 elements stayed per return, 1,450 over ten; now **0**, and no image element either.
- **Still there, small:** the heap grows by 0.35 to 0.38 MB over ten rounds of Story and Home (before: 0.38 to 0.42), though no element stays. Where that comes from isn't known; it may be the browser's own bookkeeping.

## Not measured

A real phone or graphics card; a slow connection; a press on Story in the first seconds, before its code is there; signed-in players.
