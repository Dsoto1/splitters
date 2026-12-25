# RAIL-LIGHT: a flashlight that lights (prototype for the owner, 24 and 25 Dec 2026)

Branch `proto/rail-light`. **Nothing here lands before the owner has seen it.** Asked for: "Test a real spotlight that
follows the weapon. Give it a bright centre, soft edges and distance falloff across walls, floors, furniture and
characters. Keep aim clear and limit visible haze to dust, fog or smoke."

Pictures and times are from software drawing in a test browser: good for comparing two pictures or two times with each
other, no word on a real phone's or a real graphics card's frame rate. The house in them is a neutral one made for this
(`house.mjs`); the shipped maps are dark by themselves. St. Jasper's is not in it.

## What it does

Today a weapon's Rail Light is a pale see-through cone, 6 m long, that lights nothing and that you don't see on your own
gun. In the prototype the light falls on what the gun points at, from your own gun as well as from others':

- **From the street** (`1-from-the-street.jpg`, `sweep-street.mp4`) you see it cross a room through the open window before
  the one who carries it steps into view. **From inside** (`2-from-inside.jpg`, `sweep-inside.mp4`) it comes in through the
  window and travels along the wall before they pass outside.
- **Your own light** in first person (`3-your-own-light.jpg`) and with the camera over your shoulder
  (`3b-over-your-shoulder.jpg`), and on other people (`4-seen-on-others.jpg`): in clear air there is no beam, only what it
  lights and a small bright lens on somebody else's gun. Being pointed at doesn't haze your view any more, as today's cone
  does.
- **By day** (`5-by-day.jpg`) it is half as strong and shows little outdoors. **In fog and smoke** (`6-in-fog.jpg`) a pale
  cone shows as well.
- **On shipped maps** (`8-shipped-maps.jpg`): plain on Blackout's dark walls, hardly to be seen in Mercy Ward's lamplight.
- A wall, a floor, a shut solid door and furniture stop it; an open window or door lets it through, with straight sides.
- It turns itself down before a wall close by (from 8 m on, to 40 % at 1 m), so that a wall in your face doesn't blind you.

## How it stops at a wall without shadows

The owner asked to start with the light's shadows off. A light without them shines through walls, so 132 rays go out from
the gun over the beam against the match's own walls, doors and furniture (what blocks a bot's sight: not glass, not bars),
each brings back how far it got and which way the thing it met faces, and about 100 to 190 more find the edges between
what they meet. The lamps' shader reads the result from a table it reads anyway: no shadow pass, no texture and no drawn
thing more. The rays keep their directions in the world as the gun turns.

This is the third form. In the first one the rays turned with the gun, and a doorway's shadow jumped: up to 6.7 m2 of the
next room changed in one frame. The second one's edges still slipped for a few frames where a window's frame meets the
floor. Now, with `shadow-jumps.mjs` (a doorway, a window and furniture, sixty frames of each move; how much of what the
light falls on changes from one frame to the next, on average):

| | first form | now | the exact answer |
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
| Medium | the same | 2 |
| Low on a computer | the same | 2 |
| Low on a phone, where the map's lamps are off | flat pieces laid on what the rays met that brighten it in its own colours, one draw a light; the lamps stay off | 2 |

A shared screen has at most four in all, its own players' first, then the nearest. A light that gets or loses its place
comes up or goes out over a quarter of a second. A light's rays go out every second frame while its gun moves and every
sixth while it is still, two lights' in one frame at most (one on Low and Medium); with more lit they take turns, and each
still looks where its gun looks in every frame.

## The leak test

The same view drawn twice, with the light and without, in the night house on High. For 20,736 points of each picture an
exact ray from the gun says whether the light can reach what is seen there. Where it can't, the picture must not change
("brighter": by more than 2 of 255); where it can, inside the beam, it must.

| | points it can't reach | brighter | by at most | points it reaches | left dark |
|---|---|---|---|---|---|
| shut solid door, seen from the next room | 20,174 | 4 | 8 of 255: one thin line where its two wings meet | | |
| inner wall, from the next room | 20,736 | **0** | | | |
| floor, from the storey above | 20,614 | **0** | | | |
| front door, from the hall | 20,302 | **0** | | | |
| open window, from inside | 15,809 | 16 | 3 of 255, along the patch's soft edge | 2,030 | 0 |
| open window, from the street, the light inside | 17,240 | 10 | 5 of 255, along the edge | 89 | 0 |
| your own light through a doorway | 18,485 | 2 | 18 of 255, at the door frame's foot | 758 | 0 |
| your own light on furniture | 17,889 | 187 | 32 of 255, at the edges of the chair and the desk: the match takes both for whole boxes, a little larger than what one sees | 1,252 | 0 |

The same on a phone at Low: through the shut door, the inner wall, the floor and the front door nothing (0 of 20,000 each).

**Where it is still wrong:** two openings one behind the other, such as a window with an open doorway in the wall behind it.
When one ray goes through both, the rays between it and the next find only one of the two edges, and a part of the patch stays
dark. In the clip from inside that takes a corner off the patch for a third of a second, near its beginning, 8 m from the
light. Over the whole clip 3.5 % of the patch is dark by mistake and 0.6 % lit by mistake.
On phones a far doorway can keep a strip of light in its opening, a hand wide at one side and up to half a metre high at the
floor; from close beside it that covers a tenth of the picture.

## Flicker and Reduce flashing (`9-reduce-flashing.jpg`)

The game's own flicker check over clips with every frame drawn: both sweeps; your own light and somebody else's shaken four
times a second, as fast as a hand can, across a room; and the worst there is, both shaken over a white wall that fills the
view 2.6 m off. **All pass, with Reduce flashing off and on:** no change that counts, the biggest from one frame to the next
0.06 of full brightness over a quarter of the screen.

The check also reports the guideline's stricter reading, which it doesn't judge (a quarter of any ten-degree field, at most six
changes a second). There everything stays at 0 or 1 but the white wall:

| changes a second, white wall | Reduce flashing off | on |
|---|---|---|
| your own light shaken over it | 0 | 3 |
| somebody else's beside you | **15** | 1 |

So with the setting off, a player who shakes their light at a white wall beside you can make it flash more than the stricter
reading allows. With it on (as it is for every new player) lights are 60 % as strong, follow the gun more slowly, and go down
while a gun keeps turning faster than 2.5 radians a second.

## What it costs

One frame of the same scene, everything drawn, in milliseconds (software drawing, the middle of 21; compare the columns, the
size says nothing about a real machine). One, two or four people with a light stand in the room in view; every place is
taken in each row (four lights on High, two on Medium and on phones), the others shine elsewhere on the map.

| | no light | today's cone | the light | more than none |
|---|---|---|---|---|
| High, one in view | 602 | 648 | 682 | 13 % |
| High, two | 610 | 707 | 705 | 16 % |
| High, four | 629 | 663 | 743 | 18 % |
| Medium, one | 333 | 338 | 383 | 15 % |
| Medium, two | 344 | 352 | 408 | 19 % |
| Medium, four (two of them shine) | 364 | 387 | 416 | 14 % |
| Low on a phone, one | 99 | | 105 | 7 % |
| Low on a phone, two | 106 | | 116 | 10 % |
| Low on a phone, four (two of them shine) | 119 | | 133 | 12 % |
| High, two players on one screen, each with a light | 754 | | 887 | 18 % |
| High, four players on one screen, each with a light | 960 | | 1,114 | 16 % |

- **Draw calls:** one more with one in view, four more with four (High: 193 and 194, 200 and 204); on a phone two or three more
  (69 to 72); on a shared screen two to four more of 389 and 822.
- **The game's own work:** 0.2 to 0.8 ms a frame while the guns are still (0.8 to 1.1 on a phone's settings, on this machine's
  processor). While they move the rays cost most: one light's 280 to 320 rays take 0.8 to 1.3 ms on four shipped maps' real
  walls and leave 70 to 100 KB for the browser to clear away. One moving light: every second frame. Four on High: two lights'
  rays in each frame, some 2 ms.
- **21 of the 90 maps have no lamp of their own.** There the light needs the lamps' shader on Medium and High, and brings its
  cost to that map even while nobody's light is on. Not measured yet.

## What it doesn't do, and what that means

- **A person throws no shadow.** On High and Medium people in the beam are lit, but it goes on behind them. On a phone a
  person in the beam isn't lit either: they stand dark before the lit wall.
- **Thin things throw none:** what is narrower than the rays are apart, about 24 cm at 3 m (a post, a table's leg). A table
  top's shadow comes in within two or three frames when you are about 3 m from it. Finer rays (16 a side in place of 12)
  would show a little more for half as many rays again, about 420 in place of 280 a light.
- **It goes by the shapes a bot's sight goes by.** Under a desk that counts as a box the light stops at the box.
- **On phones it is plainer:** furniture that is pale already comes up brighter than on High, the light's round edge spreads
  up to a hand further (by at most 16 of 255), and a small bright speck can stand at the corner of a window's light.
- **Only the nearest two or four lights are drawn.** Others show nothing at all yet, not even their lens; that would come
  with adoption.
- **Bots don't notice it.** Their sight is as it was, as you asked; so are every weapon number, the C4's light and the
  lamps' own fading. A player with the light on
  gives themself away to people, not to bots.
- **It is a real change to play at night:** it shows people in dark rooms, and it shows where its carrier is, round
  corners and through windows, before they are seen.

## If you want it

1. Your look at it on a real phone and a real graphics card: brightness, width (52 degrees across now), colour, and how
   strong it should be by day. They are a few numbers, and `?railtune=` changes them in the address of a test page.
2. Your word on whether bots should react to a light, and whether it can be switched off with a key (today it is always on).
3. Then, in a branch of its own: the lens for lights without a place, its parts made ready while the map loads (now the
   sheet, the lens and the cone in smoke are built when first seen), its moments in the flicker check's own runs, WebGPU
   (there it takes the phones' way for now), and the usual full check.

To compare for yourself on this branch's build: `?rail=cone` is today's cone, `?rail=off` no light, `?rail=sheet` the phones'
way everywhere.

## Files

`shadow-jumps.mjs` (the table above, runs by itself), `house.mjs` (the test house as a map file), and as text, because they
ran from a scratch folder: `shots.mjs.txt` (pictures, clips, leak test, times), `scenes-*.mjs.txt` (what stands where in
each). The light's sum and its tests: `packages/client/src/game/railLightPlan.ts`, `packages/client/test/railLightPlan.test.ts`.
