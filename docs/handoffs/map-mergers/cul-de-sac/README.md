# The Cul-de-sac

Atomic Court and Maple Court in one: one asphalt circle, six homes, no road in or out. 6 against 6, Team Deathmatch, Capture the Flag, Deathmatch. Both maps stay as they are; this draft is on no list.

## How to play it

**It needs a build of `main` from 30 December or later. The released v0.13.0 refuses it:** the file is format 82 (v0.13.0 reads up to 80), and ten of its pieces are newer than that release.

You need [The_Cul-de-sac.cmap.json](The_Cul-de-sac.cmap.json) on your computer.

1. On the main menu, **MAPMAKER**.
2. **FILE**, then **Import file…**, and pick the file. The top bar now says The Cul-de-sac.
3. **FILE**, then **Save**. The first time, a window "Save your map" asks for a name: **SAVE**.
4. The small **▾** beside **PLAY TEST**: set Bots to **11 bots**.
5. **▶ PLAY TEST** (or F5). It opens in Team Deathmatch.
6. To leave: **Esc**, then **BACK TO MAPMAKER**.
7. For Capture the Flag or Deathmatch: main menu, **Custom Match**; the map is at the bottom of the map list under **YOUR MAPS**; pick it, then **CTF** or **DM**, then **START MATCH**.
8. Another day: **MAPMAKER**, **FILE**, **Open…**, then **THE CUL-DE-SAC**.

![In play, from a team's start](play.jpg)

Steps 1 to 6 and 8, and step 7 with Capture the Flag, were clicked through by a script with this very file in the build GitHub published for `main` 9c511d8efe. No page errors. Not tried: Deathmatch by step 7, a full match in the browser (this machine draws too slowly), the public site, a controller, split screen.

## Pictures

![Nine views](pictures.jpg)

![A dark and a light fighter indoors, High and Low](fighters.jpg)

- **Light:** fixed at 09:15, clear sky, sun behind the player on White's porch. The board's gold is warmer.
- **Indoors:** both fighters stand out in the kitchen and upstairs. The light one upstairs, against the pale wall, has the least contrast.
- **On Low** the kitchen's far wall and floor go nearly white; the checker still shows.
- **Truck:** our flatbed with a painted box; the cab stays army sand.
- **Kitchen:** the pool shows only at the edge of the back door.

## Ways, measured on this file

| Way | Length | Sprinting |
|---|---|---|
| Garage, circle, garage | 95 m | 12.1 s |
| Start to the middle, Embers / Tide | 48 / 46 m | 6.2 / 5.9 s |
| Gardens by the tree house | 132 m | 16.9 s |
| Gardens by White | 132 m | 16.9 s |
| Start to the tree house's ladder, Embers / Tide | 59 / 61 m | 7.6 / 7.8 s |
| Through any of the four open homes | 18 m | 2.3 s |

No start sees an enemy start. The longest open line a body wide is 58 m. Bots don't climb to the tree house's pickup.

## Bots, 6 against 6, four minutes each, every match shown

| Mode | First hit of the match | Other |
|---|---|---|
| Team Deathmatch, seeds 1 to 3, then sides swapped | 9.9, 8.9, 7.7; 7.7, 10.1, 8.3 s | kills Embers : Tide 249 : 243 |
| Capture the Flag, seeds 1 to 6, then swapped | **4.7**, 9.3, 6.6, **5.5**, 10.3, 6.0; 10.1, 7.9, 9.3, 9.9, 10.6, 6.9 s | captures 32 : 24; both flags away 2 to 7 % of the time |
| Deathmatch, 12 bots, seeds 1 to 10, 36 s each | 3.8, 3.8, 3.6, 3.7, 3.7, **1.5**, 4.2, **2.9**, 3.5, 3.2 s | three other sets of starts were worse |

- **Still early:** two of twelve Capture the Flag matches meet before 6 s, two of ten Deathmatches before 3 s.
- **For the Capture the Flag pass:** when both flags are taken at once, each carrier waits at home and the rest guard. An earlier build stood like that 93 % of a match (seed 3), and one trial with other flag places 91 %. The flags' places here make it rare; the cause is the bots' play. No bot was changed.
- These matches ran in the simulation on this branch's code, not on 9c511d8efe.

## Cost, in the nine views and with fighters

| | Draws | Triangles |
|---|---|---|
| High | 71 to 115 | 270,000 to 486,000 (most: Teal upstairs with two fighters) |
| Low, five views | 43 to 78 | 97,000 to 225,000 |
| Maple Court, High, the limit | 224 | 580,000 |

MapMaker says "budget ok" and shows three warnings: one start a team lies within 20 m of its flag, so Capture the Flag leaves it out (twice), and 42 small places where two surfaces lie in one plane.

# The plan, as accepted

Kept as it was. The build has since been turned a quarter, so the plan's north is the map's west; the numbers that count now are above.

**The walls, hedges, doors and stairs stood as a rough draft, so the numbers below were measured in the game and not guessed.**

![The board beside the plan](plan.jpg)

![The rough draft in the game, from above, from the south lawn and from the pool](greybox.jpg)

The pictures show the draft: the light is not set (too dark), the colours are first tries.

## The homes

| Home | Look | Landmark | Inside |
|---|---|---|---|
| Teal, north-west | two storeys, pale teal boards, porch across the front | the pool behind it | open, two floors: front door and kitchen door below, stairs inside, a back balcony with its own stair |
| Coral, north-east | two storeys, coral boards, porch | red pickup and open workshop beside it | open, two floors, Teal's plan mirrored |
| Yellow, north | two storeys, short porch | the tree house behind it | ground floor open, front to back; upstairs shut |
| White, south | two storeys, long white porch with geraniums (the board's view) | the porch | ground floor open, front to back; upstairs shut |
| Sage, south-west | low bungalow | brick beds in front | shut, blinds drawn |
| Butter, south-east | low bungalow | hydrangeas | shut, blinds drawn |

The teal garage and Coral's workshop can be walked through and are each team's straight way to the circle. The grey garage and the garden shed are shut; they fill the gaps north. What closes the circle: homes, garages and clipped hedges between them, a 2.3 m board fence round the gardens, woods and hills behind it.

## Ways

| Way | Length | Sprinting |
|---|---|---|
| Straight over: garage, circle, garage | 78 m | 9.9 s |
| North gardens: pool, tree house, swings | 122 m | 15.7 s |
| South gardens: beds, tool shed, barbecue | 129 m | 16.5 s |
| Through a home, front lawn to back lawn | 19 m | 2.4 s |
| Embers' and Tide's start to the tree house's ladder | 58 m and 61 m | 7.4 s and 7.8 s |
| Embers' and Tide's start to their home's upstairs windows | 42 m and 43 m | 5.4 s and 5.5 s |

Two gates beside Yellow and two beside White join the circle to the gardens. Bots find a way along every one of these. The tree house needs its ladder.

- **Starts:** six a team, in the west and east gardens behind hedges. No start sees an enemy start.
- **Cover on the circle:** the truck in the middle, two small cars, six brick planters at the kerb. Between them it is open from every porch and from both upstairs fronts.
- **Longest open lines:** 74 m (pool to the gate beside White) and 68 m, both across the circle. Of all pairs of standing places, 0.65 % see each other over more than 45 m; on Atomic Court it is 4.1 %, on Maple Court 3.7 %. (Counted with thin slits; the two lines are ones a body's width wide.)

## Bots, 6 against 6, four minutes each

| Mode | First hit of the match | First hit of a life (middle) | Kills from the west : east side |
|---|---|---|---|
| Team Deathmatch, 3 seeds and the same with sides swapped | 6.5 to 11.7 s | 10.0 to 12.9 s | 240 : 263 |
| Capture the Flag, the same | 5.3 to 6.8 s | 7.3 to 11.3 s | 271 : 266 |
| Deathmatch, 12 bots, 3 seeds | 0.7 to 1.8 s | 8.4 to 10.1 s | |

Two things to mend while building: Capture the Flag meets a little early (under 6 s in 4 of 6), and in two of its six matches the bots stayed 58 and 65 % of the time in the two bases. Deathmatch's first start puts several players into the same garden, because it also uses the team starts, 3.8 m apart; it needs more starts spread out.

## What comes from where

- **Atomic Court:** the homes facing each other with windows upstairs over the fight, the garages, the truck as the middle's cover, 6 against 6 and its size.
- **Maple Court:** the turning circle, the pool behind the blue house, the tree house with its ladder, porches and back gardens, Capture the Flag.
- **Neither:** the road. Atomic's street and Maple's side road both go.

Both maps keep their files and ids; nothing in them changes. Their Kenney and Quaternius furniture is not taken over; our own kits stand in.

## Cost so far, High, from every start and the middle

| | Draws, middle / most | Triangles, middle / most |
|---|---|---|
| The draft, unfurnished | 99 / 110 | 296,000 / 360,000 |
| Atomic Court | 149 / 184 | 347,000 / 530,000 |
| Maple Court | 182 / 224 | 426,000 / 580,000 |

The limit is Maple Court's. That leaves about 80 draws and 130,000 triangles at the middle for furniture, lamps and trees.

## Gaps in the palette

- **Box truck:** none. Built here from our flatbed truck and two painted blocks; it reads as the board's truck, but the cab stays army green.
- **Cars of the board's age:** our family car, pickup and beetle stand in.
- **Yellow flowered wallpaper, gingham curtains, geranium and hydrangea pots:** none; nearest are the damask wallpaper with a tint, plain blocks, and small plants in brick beds.

None of these stopped the build.
