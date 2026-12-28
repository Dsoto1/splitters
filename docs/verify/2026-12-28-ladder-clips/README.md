# Climbing a ladder (LADDER-CLIPS)

Lane A, helper 3, 28 December 2026. Approved by the owner on 28 December, 01:55 UTC (GPT's master list, "Integration approvals"). How it works: docs/CHARACTERS.md, "Ladder clips".

**Three sizes** (The Visitor 0.78, Dapper 1, the Knight 1.18), 0.73 m off the wall, where the game holds a climber. Drawn on a page of their own with the game's bodies, guns and animator.

![Getting on, going up at two heights, holding on, sprinting, going down, near the top, off at the top at frames 3 and 14, firing](three-sizes.jpg)

**Far off** (past about 25 m the arms and legs aren't solved, as for any body): the clips alone, drawn close to see them.

![Going up, holding on, going down, near the top and firing at the far level](far-level.jpg)

**Other weapons**, carried above and used below.

![A pistol, two pistols, two machine pistols, a knife, a spear, a medkit, a flak cannon, a harpoon bolter and a knife with a shield](weapons.jpg)

**In a match** (Low, software-drawn): your own body on Jungle Steps' vines, seen from behind and with the aim turned to both sides; below, a bot held on Flatpack Depot's ladder, in the last picture turned round to shoot.

![Above the vines, below the bot](in-a-match.jpg)

Bots left to themselves on Flatpack Depot for a minute and a half: one climbed; in 70 of the 71 frames it was on the ladder it was drawn climbing, and in none off it.

**Every body that walks (187), its worst moment going up, 0.73 m off the wall:**

| | median | 9 in 10 under | most |
|---|---|---|---|
| a hand from its rung | 0 | 2 cm | 12 cm |
| a foot from its rung | 0 | 0 | 22 cm |
| the head from where it stands | 10 cm | 19 cm | 25 cm |

Hands are over 5 cm off on ten looks, all with short arms (zencapybara 12, easterbunny, tasmaniandevil, boxduck, croakley, ragdoll, koala 6 to 8), feet on two (penguinking 22, koala 14). The host's shapes go 12 cm round a head and 18 round a body, and they don't move: on 49 looks the drawn head goes further than 12 cm from its place, on 21 further than 18.

**Cost.** The clip file is 150 kB (105 before; 255 with the five clips whole). A scene step without a graphics card on this machine, alone: 1 climber 0.35 ms (0.34 in the jump pose main draws there), 16 climbers 4.9 ms (5.6), 16 firing 6.9 ms, 16 far off 2.6 ms (2.3). Getting on takes about 1.5 ms once for each body.

**Not tried:** a real graphics card, a match with other people over a real line, couch play.
