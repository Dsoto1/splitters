# HAS-RULES: what still makes the page redo its `:has()` rules in a fight

Measured on c32148210, St. Jasper's, 64 players, Chaos CTF, one player, Low, at 32 to 34 pictures a second, on my machine (drawing calls do nothing, so the page keeps its pace). The player was alive throughout.

**What sets it off** (two minutes, 4,010 pictures; the browser's own record of its style work)

| what | a minute | each time |
| --- | --- | --- |
| a line leaving or entering the kill feed | 115 | 1.5 ms, about 205 elements |
| a power-up's seconds counting down (`#powerups` is written anew) | 55 | 1.6 ms, about 206 elements |
| a power-up begins or ends | 2 | 1.5 ms |

Nothing else did: no score, points, captions, chat or pickup text in these two minutes. 170 spells a minute, 31 of them over 2 ms, the dearest 4.6 ms. Together 0.15 ms a picture; a picture without one costs 0.07 ms.

**Which rules cost it.** 98 rules have `:has()`. A text or an element put in or taken out anywhere in the page, inside the HUD or not, costs the same; a class, a style or a text changed in place costs nothing. All 98 out: nothing left. Taken out one after another, always the dearest of what is left:

| rule out | a change then costs |
| --- | --- |
| none | 0.92 ms |
| `:root:has(#hud.sb-final) #couch-panel > *` and what stands with it (the final board over the couch's panel) | 0.60 |
| `:root:has(#hud.sb-up) :is(#banner.own, #death-recap)` | 0.40 |
| `#hud.hud-quads:has(> #four-lines:not(:empty)) #feed div:nth-child(n+3)` | 0.18 |
| `#hud:has(#msg-menu:not([hidden])) #chat:not(.open)` | 0.16 |
| `#hud:has(#match-progress:not([hidden]) .mp-result) #scorebar` | 0.07 |

The menus' 35 rules and the pause menu's 4 cost nothing that can be measured. The gain of each depends on the order; the sum does not.

**In the fight**, turn about in one page, 40 s each: with the first rule 206 spells, median 1.71 ms, 34 over 2 ms; without it 225, 0.99 ms, 2 over 2 ms.

## Built: `wip/has-rules`

The five rules, and the others of their kind (four players' map lines, the touch buttons after the match and with two players), now go by classes on `#hud` and what stands inside or after it. `msg-up`, `result-on` and `lines-on` are new; the others were there. A power-up's seconds change in the line that is there. Files: `style.css`, `hud.ts`, `progressScreen.ts`, new `writeInPlace.ts`. No menu or couch file.

**The same fight, two minutes each:**

| | before | after, run 1 | after, run 2 |
| --- | --- | --- | --- |
| style work a picture | 0.218 ms | 0.104 | 0.139 |
| spells of 1 ms and more, a minute | 170 | 0 | 7 |
| of them over 2 ms | 31 | 0 | 4 |
| a kill-feed line in or out (median) | 1.5 ms | 0.11 | 0.15 |

In run 2 the player died; the spells left are the death itself (the card, the banner, the replay's name coming up: 40 to 180 elements that do change). Neither run is the same fight to the shot as the one before. Done by hand 60 times each: a feed line 0.98 ms before, 0.09 to 0.11 after.

**The look:** old and new style sheet swapped in one step of the same page, every computed property of every HUD element, at 133 moments: one to four players, 1280 × 720, phone (844 × 390) and tablet, touch, left-handed, Reduce flashing on and off, the fight, the message menu, the list held open, the final board, the results card. No property differs; each of the 13 old rules asked about applied in some of them. The pictures are the same to the byte but for seven on the phone-sized screens: rounding (at most 90 pixels, by at most 13 of 255) and, once, a kill-feed line that ran out between the two shots. All looked at; the phone's with two players were taken again, all eight pairs, at most 14 pixels apart by at most 6 of 255.

**The results card that didn't come up on a phone alone:** my script. A match you were in for under half a minute doesn't count and has no card (`MATCH_MIN_SECONDS`), and the script's phone match was that short. Phone and desktop, old page and new: ended after about 12 s more of play no card on any of the four; after about 45 s more the card on all four, 4.0 to 4.8 s after the end.

**Tests:** `hasRules.test.ts` (3, all fail on the old sheet); a check in the touch HUD's flow that fails on the old page; `listOnTop.test.ts` pinned the old rule's wording and reads the new one, as strictly. 478 neighbouring tests in 51 files pass, types clean.

**Four players' views, the same fight, 80 s each, turn about** (`&seats=4`; the other three stand still):

| | before, run 1 | after, run 1 | before, run 2 | after, run 2 |
| --- | --- | --- | --- | --- |
| style work a picture | 3.08 ms | 0.53 | 4.49 | 0.68 |
| spells of 3 ms and more, a minute | 286 | 7 | 253 | 17 |
| the dearest | 26 ms | 5.5 | 35 ms | 5.7 |

Pictures came at 11, 12, 8 and 11 a second, so by the second it is less than by the picture. What is left is mostly the strip between the views, written anew 225 times a minute at 0.9 ms.

**The strip, mended too** (`hud.ts` `setStrip`, the same in-place write; a check in the flow `couchhudsmore`): the same fight again, 80 s, four views: style work 0.32 ms a picture, 14 spells of 2 ms and more a minute, the dearest 5.4 ms. The strip is no longer among the causes; what is left is the kill feed, about 1.4 ms a line.

**Not done:** a phone's own time (waits for a device). No prepush, no check.
