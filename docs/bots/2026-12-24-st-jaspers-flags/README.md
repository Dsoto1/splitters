# St. Jasper's: where the flags stand (STJ-FLAGS, three trials)

Lane B's core-feel session, 24 December 2026. **Matches on copies; this session edits no map.** What is decided, the campus session puts on the map.

## Decided: Tide's flag goes into the gym

The owner, 24 December, 18:02 UTC: "if nothing changed, move it into the gym, it would make sense visibly and thematically, not just leaving it in a random spot. maybe also the other team could be on the ground floor instead of 3rd?" (This page had advised to keep today's places, since the gym plays as well as they do, not better. The look decides.)

- **The list that will be run (25 Dec) is Athletics' own, seven moves: the flag and six starts** (`GYM-LANDING.md` on `wip/stj-athletics`). Against the eight moves below, the start at (109.7, 52.5) stays where it is, and the one at (157, −4.4) stands at (163, −1) instead, by the gym's new street door.
- **Tide's flag stands in the painted centre circle of the gym's court,** under the scoreboard, **and seven of Tide's twelve starts move to the gym with it.** The two belong together: with moved starts the matches are as even as today (25 : 23; today 23 : 25), with today's starts Embers win 19 of 24.
- **`gym-starts.steps.json` is the step list for MapMaker** (eight moves). Run on main's map of 6a523e4c2 and on the finished campus, it moves the flag and the seven starts, and nothing else.
- **Two things in it are newer than the 25 : 23.** The matches had the flag at (132, 16), 4 m beside the circle; it now stands in the circle's middle, (128, 16). And a seventh start moves, the one at (109.7, 52.5), where every fifth arrival was hit within 5 s; another stands 3 m aside, so that it no longer looks at a tree trunk.
- **So it is played once more, on the finished gym, before it goes on the map.** The gym's rebuild (`wip/stj-athletics`) leaves the court as it is and opens a door from each locker room and one from the south lawn. That is what this layout lacked most: nearly all of Embers' ways led through one door.
- **What it costs:** starts belong to every mode. King of the Hill, which Tide wins three times in four already, gets harder for Embers still: with these seven starts Tide won seven of eight matches, by 57 of 120 points on average (with today's starts, on the same eight seeds: six of eight, by 21).

- **The start by the gym's new street door, (163, −1), is the best hidden of Tide's twelve; nothing to change** (looked at on 25 December for Athletics' landing page, on the finished gym: main's map of c986655dc with their lists 2 to 5). MapMaker's own exposure test, from all 9,361 places one can walk to: 7.7 % of them see somebody who has just come in there (Tide's other starts 8.5 to 20.9 %, nine of Embers' twelve 24 to 33 %). Embers' twelve shortest ways to the flag lie in its sight for 25 m on average (the others 18 to 98 m), 97 m away or more when it first comes into view, and never pass nearer than 40 m.
- **The one to watch in the matches on the finished building is (96, 14), straight in front of the west door:** all twelve of those ways lead over it, within a metre. In the second trial it was no worse than the others (3 to 12 % hit within 5 s).

![Tide's flag in the court's centre circle](gym-flag.jpg)

## Embers' flag: my advice is to leave it at the flagpole

- **On Harlan Pryce's ground floor it looks right, but it plays badly:** Tide won all twelve matches there, with three different sets of starts (["Third trial"](#third-trial-embers-flag-on-harlan-pryces-ground-floor)).
- **Today's place isn't a random one:** it is the foot of the parade flagpole, between the two cannons at the drill field.

![Embers' flag at the parade flagpole today](flagpole.jpg)

**Found on the way, and worth mending by itself: King of the Hill on St. Jasper's isn't even today (6 : 18).** The order of the hills decides it, not the starts (["King of the Hill: the hills' order decides"](#king-of-the-hill-the-hills-order-decides-a-finding-no-map-edit)).

# First trial: three places for the flags

## The layouts

"Centre court" is the gym's basketball court (the owner, 24 December).

| | Embers flag | Tide flag | Flag to flag on foot |
|---|---|---|---|
| **A**, today | (-123.6, -2.4) | (134, -7.9) | 258 m |
| **B**, centre court | as today | gym court (132, 16) | 262 to 269 m |
| **C**, centre court against Pryce | Pryce, third floor, middle of the hallway (-108, -76) | gym court (132, 16) | 299 to 301 m |

![The three layouts](plan.jpg)

## What the matches say

24 matches a layout, 72 in all: seeds 101 to 112, each once as it stands and once with whole sides swapped (flags and starts change colour together). 12 against 12, the game's own rules (first to 3, 15 minutes, overtime, tie-break), bots dealt per side. "Embers" is always the west side, "Tide" the east. ± is the 95 % range.

| | A, today | B, gym court | C, gym against Pryce |
|---|---|---|---|
| Matches won, Embers : Tide | 9 : 15 | **19 : 5** | **4 : 20** |
| Chance of so uneven a score between equal sides | 31 % | 0.7 % | 0.2 % |
| Captures a match, Embers | 1.4 ±0.4 | 2.0 ±0.4 | 1.0 ±0.4 |
| Captures a match, Tide | 1.5 ±0.5 | 0.8 ±0.4 | 2.3 ±0.3 |
| Embers' lead in captures | -0.2 ±0.7 | +1.1 ±0.5 | -1.2 ±0.5 |
| Draws / went to overtime / settled by the tie-break | 0 / 5 / 3 | 0 / 5 / 2 | 0 / 3 / 1 |
| Embers flag brought back by its side, a match | 3.7 ±0.8 | 3.9 ±0.8 | 6.3 ±1.4 |
| Tide flag brought back by its side, a match | 3.4 ±0.8 | 4.0 ±0.9 | 5.2 ±0.7 |
| Fallen flag to its return, Embers / Tide | 3.7 / 3.9 s | 3.5 / 3.4 s | 2.6 / 2.9 s |
| Takes that end in a capture, Embers / Tide | 20 / 20 % | 23 / 12 % | 11 / 17 % |

- **The advantage belongs to the places, not to the bots:** in B and C it is the same with the colours swapped (B +1.2 and +1.1 captures, C -1.0 and -1.5).
- Every return was by touch; no flag ever lay long enough to go home by itself.

## Ways and times

The mean way from a side's starts, in metres on the bots' floor. The times are worked out from the measured pace of carriers who ran home without a break (they run at 85 % of full speed).

| | Embers to own flag | Embers to Tide's flag | Tide to own flag | Tide to Embers' flag | Flag home, unbroken (measured, middle value) |
|---|---|---|---|---|---|
| A | 70 m, 10 s | 280 m, 42 s | 58 m, 9 s | 287 m, 43 s | 44 to 45 s |
| B | 70 m, 10 s | 286 m, 43 s | **82 m, 12 s** | 287 m, 43 s | 46 to 47 s |
| C | **134 m, 20 s** | 290 m, 43 s | **82 m, 12 s** | 316 m, 47 s | 51 to 55 s |

**The likely reason for the uneven scores:** the side whose flag moves away from its starts loses. In B only Tide's defenders come back farther from their flag; in C Embers' do so far more, because their starts lie round the drill field and the game keeps two of them, inside Pryce itself, shut (no one starts within 20 m of their own flag). This fits the numbers but isn't proven: it would take the same matches with moved starts, which this comparison was to leave alone. (The second trial below did that: moved starts bring the scores back to even.)

**Every body size reaches every flag.** All 24 starts have a way to every flag and back, for bots of ordinary height (small and standard use the same ways) and for large ones, which avoid low roofs. In the matches each size took each flag from its base (the least: 8 takes by large bots, on Embers' flag in A).

## Where carriers fall

![Where carriers fall](carriers.jpg)

In all three layouts nearly everyone runs through the gap by the tall flagpole, between DeVarne and Aldergrove. Moving the flags does not change that. In C, 85 of the 264 Tide carriers who fell did so inside Pryce, 61 of them in the east stairwell.

## Harlan Pryce's stairs (layout C)

| | Middle stair | East end | West end |
|---|---|---|---|
| Tide's climbs from the second to the third floor | 377 | 733 | 6 |
| Tide's deaths in the stairwell, below the third floor | 64 | 247 | 0 |
| All deaths in the stairwell, both sides | 173 | 515 | 0 |
| Time a defender stood on the third floor watching it | 2.0 % | 0.2 % | 0 % |

- **Three ways lead up,** one in the middle and one at each end. All three end in the hallway where the flag stands.
- **No camping by bots:** a defender stood watching a stair for 2 % of the time, never longer than 6.4 s at a stretch.
- **But the east stairwell is where most of the fighting on the stairs happens:** 1.6 deaths a minute, more than a third of all those in the building. It isn't shut: about three climbs succeed for every Tide death there. It lies nearest to the gym.
- **No new way in is needed;** the west stair is free and bots hardly use it, because it is the longest way round.

## What this doesn't say

- These are bots. They don't camp as people do, and people will hold a stair or a gym door longer.
- The gym's ways in are still to change (the street entrance and the doors to the pool are on the campus session's list); B and C are measured before that.
- The copy is the finished campus, built from the campus session's six step lists on `wip/campus-pieces` 3fd2a8999; it counts as docs/map-briefs/st_johns/CAPACITY.md says (2,769 solid blocks, 1,488 props without plants, 216 lights). `play.ts` is the script as it ran, with this machine's paths; it is no tool of the game.
- Fifteen matches with a flag on the open lawn were played before the owner's answer; they aren't used here.

# Second trial: the gym with Tide's starts nearer to it

The owner, 24 December: "Try gym with new starts." The flag stands on the court as in layout B; Tide's farthest starts move to the gym's two doors, everything else stays. Same copy, same rules, sides swapped, 12 against 12. Two strengths on the first trial's seeds; the better one, and today's layout beside it, again on twelve fresh seeds.

![Where Tide's starts move](moves.jpg)

| | Today | Gym, today's starts | Gym, three moved | **Gym, six moved** |
|---|---|---|---|---|
| Matches | 48 | 24 | 24 | 48 |
| Matches won, Embers : Tide | **23 : 25** | **19 : 5** | **15 : 9** | **25 : 23** |
| Chance of so uneven a score between equal sides | 89 % | 0.7 % | 31 % | 89 % |
| Captures a match, Embers | 1.4 ±0.3 | 2.0 ±0.4 | 1.9 ±0.5 | 1.5 ±0.3 |
| Captures a match, Tide | 1.5 ±0.3 | 0.8 ±0.4 | 1.4 ±0.4 | 1.6 ±0.2 |
| Embers' lead in captures | -0.1 ±0.5 | 1.1 ±0.6 | 0.5 ±0.8 | -0.1 ±0.5 |
| Draws / overtime / settled by the tie-break | 0 / 11 / 3 | 0 / 5 / 2 | 0 / 4 / 1 | 0 / 15 / 5 |
| Embers take Tide's flag from its place, in 10 minutes | 2.9 ±0.5 | 4.2 ±0.6 | 4.8 ±0.6 | 4.4 ±0.4 |
| Tide takes Embers' flag from its place | 3.8 ±0.4 | 3.4 ±0.5 | 3.7 ±0.4 | 3.5 ±0.4 |
| Of these, how many end in a capture, Embers / Tide | 36 % / 29 % | 32 % / 17 % | 29 % / 26 % | 25 % / 33 % |
| Flag brought back by its side, a match, Embers | 3.4 ±0.6 | 3.9 ±0.8 | 3.8 ±0.9 | 3.2 ±0.6 |
| Flag brought back by its side, a match, Tide | 2.5 ±0.6 | 4.0 ±0.9 | 4.5 ±1.2 | 4.6 ±0.6 |
| A fallen flag lies until it is back, Embers / Tide | 3.7 s (1 by the clock) / 4.0 s | 3.5 s / 3.4 s | 4.3 s / 3.6 s | 4.3 s / 4.1 s |
| A flag is away from its place each time, Embers / Tide | 31 s / 32 s | 29 s / 28 s | 31 s / 27 s | 32 s / 27 s |

A take counts here only when the flag is taken from its place, not each time a fallen one is picked up again (the first trial's table counted those too). ± is the 95 % range, worked out over the seeds (the two matches of a seed have the same bots, so they count together). On the fresh seeds alone, which had no part in choosing the layout: six moved 13 : 11, today 14 : 10.

**With six starts moved the gym is as even as today's flags.** This fits the reason the first trial gave: as Tide's mean way to its own flag shrinks from 82 m to 59 m (three moved) and 52 m (six moved; with today's flag it is 58 m), the scores level out step by step (19 : 5, 15 : 9, even). With six moved, Embers' takes from the court end in a capture less often than with today's starts (25 instead of 32 %), Tide's more often (33 instead of 17 %).

### The ways into the gym, and where it jams

Counted in the 24 matches on fresh seeds:

- **Embers come in by the west door, nearly always:** 1,286 of their 1,340 entries. Every one of the 132 Embers carriers who got out with the flag went out by it too. Tide uses the north-east door for about one entry in five.
- **So the west door is a bottleneck:** 1,006 of 12,909 deaths (8 %) happen in front of it or in the lobby behind it, about three a minute. It isn't shut: 3.6 Embers players get in for each one who falls in front of it.
- **The other crowded place is the same as today:** the gap by the tall flagpole, between DeVarne and Aldergrove (10 % of all deaths; today 11 %).

### Right after a start

Within 5 s of arriving at one of Tide's twelve starts, Capture the Flag:

| | Arrivals | Hit by somebody | Dead |
|---|---|---|---|
| Today | 2,339 | 6.1 ±1.0 % | 0.5 ±0.3 % |
| Gym, six moved: all twelve | 5,558 | 9.4 ±0.8 % | 1.0 ±0.3 % |
| of them at the six new places | 2,699 | 8.2 ±1.0 % | 0.9 ±0.4 % |
| at the start south-west of the gym (109.7, 52.5), which stays | 450 | **21.1 ±3.8 %** | **2.9 ±1.5 %** (today 3.8 % and none) |

Of the six, the place at the gym's north-west corner (108, -6) is the most exposed: 16 % hit, 2 % dead. The other five lie between 3 and 12 %. Arriving beside a teammate is as before (17 % hit, today 16 %).

![The first look from each moved start](looks.jpg)

Five of the six look out freely. (The dark shape at the foot of the second picture is the shadow of the gym's roof; it moves with the sun.) **From (154, -2) you look at a tree trunk 3 m ahead;** three metres to the east, at (157, -4.4), both trees stand at the edges of the view and the way to the court is the same (45.5 m). The matches were played with (154, -2).

### The other modes, which share these starts

Starts have no setting for a mode, so whatever moves for Capture the Flag moves everywhere. Sixteen matches a mode and layout (eight seeds, sides swapped), King of the Hill 24 (twelve seeds), 12 against 12; Deathmatch eight with 24 fighters.

| | Today's starts, Embers : Tide | Six moved | Change in Embers' lead on the same seeds |
|---|---|---|---|
| Team Deathmatch | 5 : 11 | 5 : 11 | -2 ±7 kills of 40 |
| Elimination | 7 : 9 | 4 : 12 | -0.8 ±1.9 rounds of 5 |
| **King of the Hill** | 6 : 18 | **2 : 22** | **-34 ±17 points of 120** |

- **Nobody is worse off right after a start in the other modes:** at Tide's starts 2.2 % are hit within 5 s in Team Deathmatch (today 2.8 %), 0.7 % in King of the Hill (0.6 %), 9.5 % in Deathmatch (9.9 %, everyone's starts); in Elimination all start at once and nobody is hit.
- **Team Deathmatch and Elimination:** no difference that sixteen matches could tell from chance. Both lean to Tide a little with today's starts already.
- **King of the Hill: Tide wins it already today, and the moved starts make that worse.** That mode's fault isn't the starts, though; it is the order of the hills, below.

### King of the Hill: the hills' order decides (a finding, no map edit)

The hill moves every minute: first the one on Tide's side (47, -14), then Embers' (-128, 10), then the middle one (-3, -49), then again from the first. The first to 120 points wins, which takes four to four and a half minutes, so the hill that comes first comes up twice. To see how much that weighs, the same matches were played with the middle hill first and Tide's last.

| | Today's hills, today's starts | Today's hills, six moved | Middle hill first, today's starts | Middle hill first, six moved |
|---|---|---|---|---|
| Matches | 24 | 24 | 16 | 16 |
| Won, Embers : Tide | **6 : 18** | **2 : 22** | **15 : 1** | **15 : 1** |
| Embers' lead in points | -23 ±17 | -56 ±10 | +41 ±18 | +36 ±11 |

Points a minute, Embers : Tide:

| | Tide's hill | Embers' hill | Middle hill |
|---|---|---|---|
| Today's hills, today's starts (8 matches recorded) | 3 : 40 | 51 : 0 | 13 : 34, as third |
| Today's hills, six moved (8) | 1 : 48 | 44 : 2 | 9 : 38, as third |
| Middle first, today's starts (16) | 3 : 50 | 49 : 1 | 26 : 13, as first |
| Middle first, six moved (16) | 1 : 49 | 49 : 1 | 21 : 16, as first |

- **Two of the three hills belong to a side:** its side makes 40 to 51 of the 60 points a minute can give there, the other side 0 to 3. So the side whose hill comes first has the upper hand.
- **Putting the middle hill first doesn't mend it, it turns it round:** then Embers' hill comes before Tide's, and Embers win 15 of 16.
- The middle hill goes to Embers right after the start, and to Tide after Embers' own hill, when Embers are still over there.
- With the middle hill first the moved starts make no difference that can be told from chance (-6 ±21 points).
- **What would mend it isn't played yet.** Two ways: hills that lie about as far from both sides, or an order that favours each side in turn (Tide's hill first in one match, Embers' in the next).

### What this doesn't say

- The gym's doors: the rebuild opens three more ways to the court, so every way measured here changes. The decided layout is played once more there (top of the page).
- These are bots. People will hold one door longer than bots do.
- `play2.ts` and `modes2.ts` are the scripts as they ran, with this machine's paths; they are no tools of the game.

# Third trial: Embers' flag on Harlan Pryce's ground floor

The owner, 24 December: "maybe also the other team could be on the ground floor instead of 3rd?" Embers' flag stands in the middle of the ground-floor hallway (-108, -76), Tide's in the gym. The place stands whichever way the office upstairs is decided. From the front path one sees it through the arch. Three doors lead to it: the front one, straight ahead past the stair, and one at each end of the hallway.

![Both flags, the moved starts and Harlan Pryce's ground floor](pryce-plan.jpg)

![Harlan Pryce from the path, from the entrance and in the hallway](pryce-flag.jpg)

A small trial, twelve matches of Capture the Flag: seeds 101 and 102, each also with sides swapped, same copy and rules as before. Embers' flag stood at Pryce in all of them; the starts differed.

| | At the flagpole, gym starts (second trial) | Pryce, both sides' starts moved | Pryce, two more of Embers' moved | Pryce, only Embers' starts moved |
|---|---|---|---|---|
| Starts moved, Embers / Tide | none / 6 | 6 / 7 | 8 / 7 | 8 / none |
| Matches | 48 | 4 | 4 | 4 |
| Matches won, Embers : Tide | 25 : 23 | **0 : 4** | **0 : 4** | **0 : 4** |
| Captures a match, Embers : Tide | 1.5 : 1.6 | 0.8 : 2.0 | 0.5 : 2.0 | 0.5 : 2.5 |
| Embers take Tide's flag from its place, in 10 minutes; of these end in a capture | 4.4; 25 % | 3.8; 14 % | 2.9; 11 % | 2.7; 12 % |
| Tide takes Embers' flag from its place; of these end in a capture | 3.5; 33 % | 4.5; 31 % | 4.4; 30 % | 6.0; 29 % |
| Mean way from the starts to the own flag, Embers / Tide | 70 / 52 m | 63 / 51 m | 53 / 51 m | 53 / 82 m |

- **Tide won every one, whichever starts moved.** Between equal sides twelve of twelve would come up once in two thousand times. Three of the twelve went into overtime, so the matches are not walkovers.
- **The likely reason is the walls.** At the flagpole Tide's runners come across open ground; at Pryce they are hidden until they stand in the hallway. They get the flag from its place 4.9 times in ten minutes instead of 3.5, and bring it home about as often as before (30 % of the runs, 33 % at the flagpole).
- **And Embers get less done at the other end:** they take Tide's flag 3.1 times in ten minutes instead of 4.4, and 12 % of these runs end in a capture instead of 25 %.
- **It isn't the distance.** Embers' defenders had a shorter way back than they have today, and it made no difference.
- **King of the Hill, a small sample (seeds 301 to 304, each also with sides swapped):** with both sides' starts moved, Embers' to Pryce and Tide's to the gym, Tide won seven of eight, by 42 of 120 points on average. With only Tide's moved it is seven of eight, by 57; with today's starts six of eight, by 21. Moving Embers' starts too doesn't make up for Tide's.

**Recommendation: leave Embers' flag at the flagpole.** If you want it at Harlan Pryce for the look, it needs something that gives Embers a view of the ways in, and then a trial of its own. Twelve matches are few, and these are bots; but twelve of twelve is not chance.

`play3.ts` and `modes3.ts` are this trial's scripts as they ran, with this machine's paths; they are no tools of the game.
`sight.mts` and `ways.mts` asked who sees which start; they take the checkout and the map file as arguments.
