# MapMaker's Test on a big map: the level comes ready drawn (MM-TEST-START, second half, 24 December 2026)

The speed gate `perf (mapmaker)` presses Test on St. Jasper's with 3 bots and wants the match ready within 10 s times the
machine's factor. The first half (docs/perf/2026-12-24-sun-strips.md) took 0.5 s off that start here; on GitHub it still ran at
the edge (run 51615872985: 12,807 ms of 12,544, then 11,117 at its second try). The gate and its limits are unchanged.

"Ready" is the moment the match's welcome has been worked off: the level built, the player on it, the loading screen on its
last stretch.

## Three causes

**The page drew the level that the check beside it could have drawn.** While one works in MapMaker, a check goes through the map
in the background (`editor/mapTestWorkerCore.ts`): the bots' map, the jump pads and the level's faces, which a Test then took.
Everything after the faces was still done at the press, on the page: each face's material, every mesh's corners, the strips that
keep lines of sun out of rooms. On St. Jasper's that was 0.8 to 0.9 s of the start here; it is 0.1 to 0.2 s now.

**The page waited for the picture before.** In the browser version GitHub uses (Chromium 141, drawing in software) one process
paints everything in turn. At the press it still has MapMaker's last picture to paint, then the loading screen: 2.5 to 3.5 s of
work here. Whatever the page asks of the graphics card in that time is answered when all of it is done. Our shadow cache
(`game/shadowCache.ts`) asked one such question while the match was being made: whether its depth textures can be copied. The
page stood still for it for 0.4 to 2.1 s, and the match's own worker gets its map only after that. In the newest browser (159)
the same question takes 6 to 27 ms, which is why no profile here had shown it.

**MapMaker kept that queue full.** At rest it asked for 15 pictures a second however long the graphics card took over one. Drawing
in software takes 0.4 to 0.5 s for a picture of St. Jasper's, so there was always one being painted and another waiting, and the
Test's first upload stood behind them. A player's slow graphics card has the same trouble on a smaller scale.

## What changed

- **The check draws the whole level** (`levelDrawing.ts`, new, without the graphics engine): every mesh's corners by material and
  tint, and the sun strips. MapMaker hands the drawing to the Test it starts, and the match makes its meshes from it. A drawing is
  taken only for the map and the boxes it was made of (a fingerprint over every box, material and theme); any other map, an edit
  since, or a Test pressed before the check is through, and the page draws the level itself, by the same code.
- **The shadow cache asks at its first copy**, not while the match is being made. A device that can't copy goes on as before: every
  layer draws its still things each picture.
- **MapMaker waits for its last picture** (`editor/renderGate.ts`, `PictureClock`). It leaves a mark after each picture and looks once
  a frame whether the card has got there. While something moves, a card that takes over 150 ms a picture gets one at a time. At
  rest it gets none while it still draws, and the next one no sooner than twice the time a picture takes. A card that needs up to
  33 ms a picture stays at 15 a second at rest, as before. `?perfoff=editorpace` switches this off for comparisons. A change
  made while the card is still at a picture is owed (`owes`): it is the next picture, as soon as that one is done. As first
  landed (2f6940158) it could wait for the next picture at rest, up to 2 s; and the browser checks aimed their clicks by a
  picture that hadn't been drawn yet, red on two slow runners of one check (run 51696019746, `editorbuild` and `editorux`):
  their `frames` waits for an owed picture too now.

## The same level

All 90 maps drawn three ways: by the code before, by the new code itself, and handed over by the check. Every number of every
mesh and strip is the same, and the hand-over was taken on 90 of 90. `packages/client/test/levelDrawing.test.ts` holds it on small
maps, with breakable walls, turned blocks and own materials, and that a drawing of another map isn't taken;
`shadowCacheCopy.test.ts` holds that making the cache asks nothing, that a device that says no gets no cache, and that the "no"
of a lost graphics context counts only until the context is back.

Looked at on High, main and this branch side by side at the same places of St. Jasper's: MapMaker before a Test, the first Test,
MapMaker after it, a second Test, and a Test right after an edit (a dormitory bay taken away). Walls, roofs, ceilings and shadows
are the same in all of them. The second Test took the ready level too; the one right after the edit was drawn by the page, as its
check wasn't back yet. What differs from picture to picture on both builds is what moves: grass, clouds, smoke, bots. The grain on
props differed as well, by which prop had loaded first: a fault of main's own, mended by itself (GRAIN-SCALE).

Low and Medium, looked at the same way after the landing (25 December, 00:20 UTC): ten places on each, MapMaker before, two Tests,
a Test right after an edit, MapMaker after. Walls, floors, roofs and doors are the same in every pair. On Low between none and
0.3 % of a picture's dots differ, all on things that move: a pickup turning, puffs of smoke, somebody walking by. On Medium up to
3 %, nearly all of it grass and trees in the wind.

## The time

St. Jasper's opened in MapMaker, its check back, then Test with 3 bots, each time in a fresh browser, the three builds in turn, in
the browser version GitHub uses. This machine draws in software. `main` is a704714fa; "without the third" is this branch with
`?perfoff=editorpace`.

| Ready after (ms) | Round 1 | Round 2 | Round 3 | Round 4 | Middle |
|---|---|---|---|---|---|
| main | 4,727 | 4,704 | 5,605 | 7,222 | 5,166 |
| this branch without the third change | 3,866 | 4,684 | 6,471 | 4,407 | 4,546 |
| this branch | 2,998 | 3,654 | 4,033 | 3,653 | 3,654 |

What the page did in those twelve starts, by their CPU profiles:

| Time on the page (ms) | main | without the third | this branch |
|---|---|---|---|
| building the level's meshes | 712 to 1,001 | 266 to 904 | 189 to 240 |
| standing still for an upload to the graphics card, before "ready" | 28 to 62 | 90 to 699 | 1 to 78 |
| the same after "ready", behind the loading screen | 13 to 5,396 | 27 to 1,790 | 16 to 87 |
| asking whether depth textures can be copied | 73 to 290 | 21 to 25 | 18 to 26 |

From the press until the page answered again (its first pictures behind it) it took 8.9, 17.8, 24.2 and 26.7 s on main, 9.1, 9.9,
25.6 and 9.4 s without the third change, and 7.6, 8.0, 9.3 and 8.3 s on this branch. The gate's limit scales with the machine
and stays as it was.

