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
