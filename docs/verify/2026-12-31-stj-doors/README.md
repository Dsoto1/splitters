# St. Jasper's: doors by hand, what was still open

Main 45382a9876 beside 364b9cc828 (before the campus doors). Read and measured only: no mend, no map edit.
What the campus session tried by hand in a page and in 31 matches (docs/handoffs/stj-doors-by-hand on
`claude/cool-allen-ckicpb`) is not repeated.

**Nobody is held at a door, every door can be reached and walked through, and a leaf stops shots where it is drawn.**
One thing to decide (finding 1), one small fault (finding 2); neither comes from the campus save. A third is not about doors.

## Findings

### 1. Two people who open the same door shut it again

A press turns the door round, whatever the presser saw. Two people walk up to a shut door, both read "Open", both press:

| The second press comes after | Two seconds later the door is |
|---|---|
| 0 s (the same tick) | shut, it never moved |
| 0.1 s | shut, it had come 10 to 20 % |
| 0.2 s | shut, 30 to 50 % |
| 0.33 s | shut, 40 to 80 % |

The same at each of the eight kinds of door there, from one side and from both. In the page, F and the controller's RB
pressed together: shut in 35 of 35 tries at seven doors.
Smallest case: the dormitory door at (48, 0, -28.25), one person 1.5 m before it and one 1.5 m behind it, both press Use.
Bots don't have it: their press only ever opens. *What I would do, not built:* a press within about 0.4 s of somebody
else's press on that door does nothing more. Your word first.

### 2. The arched chapel doors stop shots above their curve

The leaf is drawn with a round or pointed top; what stops the round is a straight box. With the door open, its upper outer
corner stands free in the room and a round stops in empty air there. On the pointed door the corner is about 0.9 m high
and up to 0.9 m wide, all of it over 2.2 m; on the four round ones smaller, from about 2.6 m. Shut, the arch of the doorway
covers it but for lines along the edge.
Smallest case: the chapel's pointed door at (100.25, 2.4, -60), open: a line from (99.92, 5.4, -59.5) to (99.92, 5.4, -57.5)
stops after 0.96 m with nothing drawn there. No one stands that high, so it matters only for shots from a gallery or upwards.

### 3. Not a door: bots wait under a gun they can't reach (Sandfall Colosseum)

A gun dropped on a ledge at (-27.99, 1.91, -24.18): bots stand under it for up to 20.8 s, one after another, seven times in
eight minutes. The match before the doors is the same to the last kill, so it is older.

## 1. All 96 doors in matches without a page

32 against 32 and 12 against 12; Capture the Flag, Team Deathmatch, King of the Hill; two seeds; 8 minutes each. Three
ways: main, main with every door by hand shut again each 30 s, and 364b9cc828. 36 matches. "Held": more than 5 s within
0.6 m of one place while trying to walk.

| 12 matches each | Main | Main, doors shut again | 364b9cc828 |
|---|---|---|---|
| Held within 1.3 m of a door | **0** | **0** | **0** |
| Held elsewhere, King of the Hill (bots on station at their hill) | 91 | 116 | 115 |
| Held elsewhere, the other two modes | 2 | 2 | 3 |
| Standing still, share of the time | 6.6 % | 7.2 % | 7.1 % |
| Died of a fall | 0 | 0 | 0 |
| Kills | 5,647 | 5,280 | 5,485 |
| Doors opened | 175 | 1,250 | 1,601 |

**Doors nobody passed: 28 of 96**, in 24 matches on main. Classrooms, cadets' rooms, offices, the kitchen's three store rooms and a few
house and side doors: rooms without an objective. Only three of the 28 places were passed at all in the 12 matches on
364b9cc828. All 96 are reached from all 41 starts, on both sides, and a bot sent to each alone, shut, walks through from either
side, and two and two from both sides at once: 288 of 288 (six of them after my own starting places were mended, three
stood in a wall).

## 2. Two people on one screen at one door

![The officer's door and the gym's, each: shut, open, one stands in the swing, a second later](1-two-people.jpg)

*Upper two rows: the officer's front door, Aldergrove Hall, upstairs, first person outside and second inside. Lower two:
the gym's navy doors, one on each side.*

Seven doors, one of each style and the pointed one. Each seat has the right prompt with its own key (F, RB), both change
together, either one shuts what the other opened. Both at once: finding 1. In the swing: nobody is pushed or caught, the
leaf goes past or through whoever stands there, as doors are built (all 96 doors without a page, 2,295 places beside them:
nobody moved). No page errors.

## 3. Shots at both faces

Every leaf of all 96 doors as the page draws it on High, against what stops a round in the match; 850 lines a leaf, both faces,
shut, half open, open. In the table: lines that meet the leaf, and the most the two differ in depth.

| Style (doors) | Shut | Half open | Open | Differ by at most | Lines that disagree |
|---|---|---|---|---|---|
| Dorm (71) | 48,975 | 47,012 | 45,034 | 1.8 cm | 0 |
| Entrance (7) | 10,304 | 9,016 | 7,970 | 2.8 cm | 0 |
| Gym (3) | 4,416 | 3,818 | 3,634 | 3.0 cm | 0 |
| Utility (3) | 2,070 | 1,932 | 1,633 | 1.5 cm | 0 |
| Oak (7) | 4,800 | 4,667 | 4,508 | 1.5 cm | 161 open, not the leaf: its drawn post stands a few cm out of the wall and stops nothing |
| Chapel (5) | 6,413 | 5,728 | 5,546 | 3.0 cm | 155, 269, 384: finding 2 |

## 4. Cost

**A tick with 64 bots**, Team Deathmatch, four seeds, 2.5 minutes each, alone on the machine, everything twice (A/A):

| ms | Mean, first / second run | 95 % under | 99 % under | The doors' own part |
|---|---|---|---|---|
| 364b9cc828 | 4.12 / 4.04 | 6.5 / 6.5 | 8.4 / 8.3 | 0.06 |
| Main, all doors open | 4.26 / 4.30 | 6.9 / 6.8 | 8.7 / 8.6 | 0.07 |
| Main, all doors shut | 4.35 / 4.42 | 7.5 / 7.7 | 9.4 / 9.7 | 0.19 |

The doors' own part is what is sure: 0.01 ms more with the doors open, 0.13 ms with all 96 shut (bots look for a shut door
on their way). The rest of the difference is other fights: one version's seeds differ by up to 1 ms. A tick has 16.7 ms.

**Draws:** being counted.

## 5. The nine other maps

One match each of 8 minutes at the map's own size, the same again with every door by hand shut each 30 s, and once on 364b9cc828.
**Nobody is stuck at a door, no objective is out of reach**; every door is reached from the starts, on both sides.

| Map | Match | Flags brought home: main / doors shut again / before | Kills |
|---|---|---|---|
| Dustwater | CTF, 16 | 10 / 9 / 10 | 222 / 236 / 233 |
| Flatpack Depot | CTF, 20 | 5 / 6 / 4 | 309 / 331 / 303 |
| Grand Marquee | CTF, 16 | 8 / 8 / 8 | 273 / 273 / 234 |
| Maple Court | CTF, 16 | 8 / 5 / 7 | 218 / 189 / 202 |
| Sandfall Colosseum | CTF, 24 | 24 / 27 / 24 | 466 / 491 / 466 |
| Serene City | CTF, 24 | 16 / 16 / 16 | 423 / 418 / 450 |
| Glasswork Office | TDM, 16 | | 230 / 245 / 236 |
| Hollowmere Manor | TDM, 14 | | 241 / 241 / 246 |
| Dead Reel | Co-op, 4 (its only mode) | | 43 / 43 / 44 |

One bot stood 8.5 s at Grand Marquee's east stalls door, which was open: it was fighting from behind the frame, leaning in and
out. One match a map shows a door that holds people, not a small change in balance.
