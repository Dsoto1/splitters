# RAIL-LIGHT: a flashlight that lights

Asked for: "Test a real spotlight that follows the weapon. Give it a bright centre, soft edges and distance falloff across walls, floors, furniture
and characters. Keep aim clear and limit visible haze to dust, fog or smoke." The prototype's pictures (`proto/rail-light` 21d9dc969) were
approved on 25 December 2026: the brightness as shown, on and off for each player, bots as they were, the light to be seen through a window before
its carrier, rapid flashing to be dealt with and real hardware measured before it goes out. **This page is about the one built for the game, on
`wip/rail-light`.** How it works, in short: docs/LOOK.md, "The Rail Light".

Pictures and times are from software drawing in a test browser: good for comparing two pictures or two times with each other, no word on a real
phone's or a real graphics card's frame rate. The house in them is a neutral one made for this (`house.mjs`); the shipped maps are dark by
themselves. St. Jasper's is not in it.

## What is different from the prototype

Aiming calmly, nothing: 23 pictures of the prototype taken again on High, at most 1 % of the points more than 8 of 255 apart, and those are people who
stand a little differently. The rest is what the approval asked for, and my own list.

| | prototype | now |
|---|---|---|
| Somebody shakes a light at a white wall beside you, Reduce flashing off | 15 changes of brightness a second | at most 2; two people shaking theirs together 4, on a phone 6 |
| A shut double door | a thin line of light where its wings meet | none: 0 of 20,167 points |
| On and off | always on | each player's own (`GameView.railLightOn`); off means off for everybody who looks. The key and the buttons are `wip/rail-light-switch`'s |
| Lights without a place among the nearest two or four | nothing to be seen | their lens is |
| A match in which nobody brings one | lamps' shaders with the light's half | the old shaders to the letter, nothing made (below) |
| The 21 maps without a lamp of their own | paid for the lamps in every match | only where somebody brings a light, and it looks the same there as everywhere |
| Somebody turns up with one in the middle of a match | every shader the lamps light made anew | none made anew (below) |
| At a scope, in a crowd, on a shared screen | out at a scope, missing in a crowd, twice for each player on a shared screen | one light a fighter, everywhere |
| On phones | pale furniture came out nearly white; by day hardly any light; in rooms of maps with lamps burnt out; a pane of light in a doorway behind a window; white lines where two pieces overlap | walls about as bright as on High, openings cut out, no spot brightened twice |

## What it does

Today a weapon's Rail Light is a pale see-through cone, 6 m long, that lights nothing and that you don't see on your own gun. Now the light falls on what
the gun points at, from your own gun as well as from others':

- **From the street** (`1-from-the-street.jpg`, `sweep-street.mp4`) you see it cross a room through the open window before the one who carries it steps
  into view. **From inside** (`2-from-inside.jpg`, `sweep-inside.mp4`) it comes in through the window and travels along the wall before they pass outside.
- **Your own light** in first person (`3-your-own-light.jpg`) and with the camera over your shoulder (`3b-over-your-shoulder.jpg`), and on other people
  (`4-seen-on-others.jpg`): in clear air there is no beam, only what it lights and a small bright lens on somebody else's gun.
- **By day** (`5-by-day.jpg`) it is half as strong and shows little outdoors. **In fog and smoke** (`6-in-fog.jpg`) a pale cone shows as well.
- **On shipped maps** (`8-shipped-maps.jpg`): plain on Blackout's dark walls, hardly to be seen in Mercy Ward's lamplight.
- **With Reduce flashing on** (`9-reduce-flashing.jpg`) it is 0.6 as strong and follows the gun more slowly.
- A wall, a floor, a shut solid door and furniture stop it; an open window or door lets it through, with straight sides.
- It turns itself down before a wall close by (from 8 m on, to 40 % at 1 m), so that a wall in your face doesn't blind you.

These sheets are the prototype's; the pictures are the same now. `7-medium-and-phone.jpg` is new (phones are better), and so are `10-two-openings.jpg` and
`11-shared-screen.jpg` (two players at one screen, 20 m apart, today's cone and the light).

## How it stops at a wall without shadows

A light without shadows shines through walls, so 132 rays go out from the gun over the beam against the match's own walls, doors and furniture (what
blocks a bot's sight: not glass, not bars), each brings back how far it got and which way the thing it met faces, and about 100 to 190 more find
the edges between what they meet. The lamps' shader reads the result from a table it reads anyway: no shadow pass, no texture and no drawn thing
more. The rays keep their directions in the world as the gun turns, so turning moves no shadow (`shadow-jumps.mjs`; how much of what the light falls on
changes from one frame to the next, on average):

| | the first try | now | the exact answer |
|---|---|---|---|
| turning 60 degrees a second in a doorway | 2.14 m2 | 0.00 | 0.00 |
| ... before a window | 1.42 | 0.00 | 0.00 |
| ... in a furnished room | 1.85 | 0.00 | 0.00 |
| walking past the doorway, 3 m/s | 1.00 | 0.66 | 0.44 |
| walking up to it | 0.33 | 0.09 | 0.08 |
| walking past the window | 0.58 | 0.36 | 0.22 |
| walking up to it | 0.29 | 0.06 | 0.10 |
| walking past the furniture | 1.02 | 0.30 | 0.29 |
| walking up to it | 0.53 | 0.28 | 0.14 |

## By graphics level (`7-medium-and-phone.jpg`)

| | how it lights | lights at once |
|---|---|---|
| High | a real spotlight in the map's lamps | 4 |
| Medium, Low on a computer | the same | 2 |
| Low on a phone, where the map's lamps are off | flat pieces laid on what the rays met that brighten it in its own colours, three draws a light | 2 |
| Everywhere, a light that turns up in the middle of a match (until the next map); WebGPU | the flat pieces | as above |

A shared screen has at most four in all, its own players' first, then the nearest. A light that gets or loses its place comes up or goes out over a quarter
of a second. A light's rays go out every second frame while its gun moves and every sixth while it is still, two lights' in one frame at most (one on Low
and Medium); with more lit they take turns, and each still looks where its gun looks in every frame.

**The flat pieces against the real light,** the same moments on High, how bright the lit wall comes out on the screen (0 to 255, the middle of the lit
points):

| | night room | through a doorway | white wall, 2.6 m | from the street | ground |
|---|---|---|---|---|---|
| real light, High at night | 69 | 82 | 84 | 69 | 40 |
| flat pieces, High at night | 77 | 84 | 87 | 66 | 42 |
| flat pieces, Medium at night | 67 | 57 | 85 | 71 | 42 |
| real light, High by day | 60 | 69 | 97 | 201 | 189 |
| flat pieces, High by day | 63 | 65 | 94 | 201 | 189 |

They lie where the rays end: 998 of 1,000 rays end on a piece that is within a few centimetres of what they meet. In a furnished room swept level and at the
floor, less than 1 in 500 parts of the light stands in the air before a thing. Past a window at a wall with an open doorway in it, over a whole walk along the
street, 6 of 100 parts of what the light should reach stay dark and 1 is lit too far. (Unit tests, all three.) Where two pieces overlap the spot is brightened
once, and none is seen from behind.

A phone draws rooms without their lamps and with twice the sky's light, so nothing there compares point by point. At night, unlit and lit: room 40 → 125
(High 9 → 81), doorway 27 → 69 (8 → 90), white wall 71 → 114 (21 → 102), from the street 46 → 75 (16 → 76), ground 25 → 45 (25 → 43).

## The leak test

The same view drawn twice, with the light and without, in the night house on High. For 20,736 points of each picture an exact ray from the gun says whether
the light can reach what is seen there. Where it can't, the picture must not change ("brighter": by more than 2 of 255); where it can, inside the beam, it must.

| | points it can't reach | brighter | by at most | points it reaches | left dark |
|---|---|---|---|---|---|
| shut solid door, seen from the next room | 20,167 | **0** | | | |
| inner wall, from the next room | 20,736 | **0** | | | |
| floor, from the storey above | 20,614 | **0** | | | |
| front door, from the hall | 20,302 | **0** | | | |
| open window, from inside | 15,809 | 14 | 3 of 255, along the patch's soft edge | 2,030 | 0 |
| open window, from the street, the light inside | 17,240 | 10 | 5 of 255, along the edge | 89 | 0 |
| your own light through a doorway | 18,485 | 2 | 18 of 255, at the door frame's foot | 758 | 0 |
| your own light on furniture | 17,889 | 187 | 32 of 255, at the edges of the chair and the desk: the match takes both for whole boxes, a little larger than what one sees | 1,252 | 0 |

**On a phone's settings** (the flat pieces), the same views: shut door, inner wall, floor and front door 0 of about 20,000 points each; the open window from
inside 0 of 16,593, from the street 4 of 16,850 by at most 4; of the 1,584 points the light reaches there none is dark. Its light through a doorway 48 of
15,359 by at most 26, on furniture 456 of 16,254 by at most 16, none of 3,702 dark (camera held still before the gun; High so: 37 by at most 22, 169 by at
most 4).

**Two openings one behind the other** (`10-two-openings.jpg`), such as a window with an open doorway in the wall behind it: when one ray goes through both, the
rays between it and the next find only one of the two edges, and a corner of the light stays dark for up to a third of a second. Two doorways in a row: 3.0 %
of the light is wrong, 0.9 % with one. In the clip from inside, 3.5 % of the patch is dark by mistake and 0.6 % lit by mistake, over its whole length.

## Flashing

"Address rapid flashing." The game's flicker check looks at a quarter of the whole picture. By the guideline's stricter reading (a quarter of any
ten-degree field) a light shaken at a white wall beside you flashed there. **This light is held to the stricter one, at most six changes a second, with
Reduce flashing off and on, in one view and in two:** the check's new moment `raillight` (flows `flashing10` and `flashingSplit5`) fails otherwise.

- A light that turns back on itself twice within 0.45 s, or whose carrier steps to and fro as fast, goes down to a tenth of its strength within a sixteenth
  of a second, too little for a change that counts, and comes back once it has been steady for 0.6 s. Lights shaken together share that tenth, and while the
  view of somebody who looks on is shaken itself, a light that sweeps across it goes down at once. Aiming, turning round, clearing a corner, a flick put
  right, recoil and a trembling hand never set that off.
- Off is off at once, but all the lights of a page together come on at most three times in two seconds, however fast somebody presses (once a second with
  Reduce flashing). A lens as well.
- Your own is held back in your own view only while another is shaken as well: the two add up on a wall. By itself it moves with you, and nothing
  flashes there.

Clips of two seconds with every frame drawn, a white wall 2.6 m off that fills the view. Changes a second in the worst ten-degree field:

| | High, setting off | on | a phone, setting off | on |
|---|---|---|---|---|
| yours, shaken 4 times a second | 0 | 0 | 1 | 0 |
| somebody else's beside you, 1.2 to 6 times a second (six clips) | 2 | 1 | 2 | 1 |
| both over the same wall, at four pairs of speeds | 4 | 3 | 6 | 5 |
| somebody turning round and round, or flicking to and fro | 2 | 0 | 2 | 0 |
| the switch pressed 9 times a second; while the light is shaken | 1; 3 | 0; 0 | 1; 3 | 0; 0 |
| two players on one screen, both shaken, one shaken, both switches | 0 | 0 | | |

On a phone, whose rooms are brighter, swinging your own view with **nobody's light on** already makes 4 of those 6. By day: High at most 4; on
a phone somebody else's light at most 4, and swinging your view makes 13 to 19 with the light and without it: windows and dark furniture pass by.

A model of the same wall, as High draws it, tries more speeds than the clips (the unit test runs a part of them): yours swung one to five times a second,
somebody else's one to five, 150 pairs. At most 6; up to 12 before your own was held back beside another shaken one. **What isn't held back:** a light
that somebody holds still on a wall. Swing your view over it three times a second, and the wall changes 13 times, as it does with a lit window or a lamp.

## What a match pays that has none

**The shaders are the old ones.** The same match loaded with nobody's light and with this code's light switched off altogether (`?rail=off`): of the shaders
both loads built (169 on a map with lamps, 171 on one without) every one is the same text to the letter, and none holds a line of the light's. The lamps'
table is as big as it was (460 numbers; 7,400 with a light), the lamps as many (9; 13), and a map without lamps gets neither. A unit test compares the
lamps' own shader text with Babylon's the same way. With your light on, 66 of 191 shaders have the light's half, 62 of 202 on a map without lamps.

## When somebody gets one in the middle of a match

Only by joining the match or by changing their loadout; a gun picked up is drawn with the picks of whoever picks it up, and those are known from the
start. **Proposal, built:** as long as nobody has one the map's lamps stay as they are. Whoever turns up with one later gets the flat pieces until the next
map, where the lamps carry it. Their three small shaders are made in the background the moment the match says somebody has one.

Somebody turns up with one in the middle of a match, 60 frames from that moment, software drawing:

| | before | with the flat pieces (built) | had the lamps taken it |
|---|---|---|---|
| High: shaders made | | **0** | 8 |
| High: the worst frame | 960 ms | **642 ms** | 4,164 ms |
| High: the middle one | 431 ms | 453 ms | 468 ms |
| Low on a phone's settings: shaders, worst, middle | 166 ms, 91 ms | **0**, **129 ms**, 95 ms | (no lamps there) |

It lights from the third frame on. What it costs in looks: people in the beam aren't lit until the next map.

## What it costs

One frame of the night room, the light on the desk and the far wall, everything drawn, in milliseconds. Software drawing: compare along a row, the size says
nothing about a real machine. Each number is the quietest of three or six rounds (a round is the middle of 15 frames): whatever else ran on this machine only
ever added, in the worst round a third.

| | nobody has one | yours, off | yours, on |
|---|---|---|---|
| High, a map with lamps | 575 | 588 (+2 %) | 607 (+5 %) |
| High, a map without lamps | 554 | 583 (+5 %) | 592 (+7 %) |
| High, turned up in the middle of the match (flat pieces) | 554 | 563 (+2 %) | 558 (+1 %) |
| Medium | 314 | 316 (+1 %) | 334 (+7 %) |
| Low on a phone | 90 | 94 (+4 %) | 96 (+6 %) |

| | all off | two on | four on |
|---|---|---|---|
| High, four people in one room | 634 | 683 (+8 %) | 727 (+15 %) |

- **"Yours, off"** is what the lamps' shaders cost for being able to carry a light. A match in which nobody brings one doesn't pay it.
- **Shared screens,** measured on the prototype with the same shader: two players, each with a light, 18 % more than without; four players 16 %.
- **Draw calls:** none more on High with your light on (179 and 179), ten more with four people's (191 and 201: lenses); on a phone three more (62 and 65).
- **The game's own work:** 0.1 ms a frame on High and 0.5 ms on a phone's settings while the gun is still. While it moves the rays cost most: one light's
  about 300 rays take 0.8 to 1.3 ms on four shipped maps' real walls, on this machine's processor, and leave 70 to 100 KB for the browser to clear away
  (the prototype's numbers). One moving light: every second frame. Four on High: two lights' rays in each frame, some 2 ms.

## What it doesn't do, and what that means

- **A person throws no shadow.** On High and Medium people in the beam are lit, but it goes on behind them. With the flat pieces a person in the beam isn't
  lit either: they stand dark before the lit wall.
- **Thin things throw none:** what is narrower than the rays are apart, about 24 cm at 3 m (a post, a table's leg).
- **It goes by the shapes a bot's sight goes by.** Under a desk that counts as a box the light stops at the box.
- **On phones it is plainer:** its edges are sharp where High's are soft, the round one spreads up to a hand further, and a doorway far behind a window can
  keep a strip of light at its foot.
- **Only the nearest two or four lights are drawn.** The others show their lens.
- **Bots don't notice it** (`packages/shared/test/railLightBots.test.ts`: the same match tick for tick with and without, and no file of theirs speaks of it).
  A player with the light on gives themself away to people, not to bots.
- **It is a real change to play at night:** it shows people in dark rooms, and it shows where its carrier is, round corners and through windows, before they
  are seen.

## Before it goes out: a real phone and a real graphics card

`phone/` holds this light's part of the private test page: the night house as a map (`night-house.json`), the places (`places.json`), what is played (`rows.json`)
and the script that sets the scenes (`lights.js`): your light off and on, three people with theirs off and on, today's cone, four players on one screen with
theirs off and on. Each row has been tried here, on a phone's settings and on High (`try-lights.mjs.txt`). Market Town's places for the mixed forest lie beside them.

## Files

The light's sum and its tests: `packages/client/src/game/railLightPlan.ts`, `packages/client/test/railLightPlan.test.ts`; what draws it:
`railLight.ts`, `railSources.ts`, `packages/client/test/railLight.test.ts`. `?rail=sheet` draws the flat pieces everywhere, `?rail=off` nothing, `?rail=cone`
today's cone.
Here: `shadow-jumps.mjs` (the table above, runs by itself), `house.mjs` (the test house as a map file), and as text, because they ran from a scratch
folder: `shots.mjs.txt` (pictures, clips, leak test, times), `scenes-*.mjs.txt` (what stands where in each).
