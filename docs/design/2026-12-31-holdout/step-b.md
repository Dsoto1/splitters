# Holdout, step (b): the fallen turn

Branch `wip/holdout-b` 4a94d25f6b, on `wip/holdout-a2` 68b2f82b95. No screen offers it. To try it on a build of the branch:
`?offline=sandgate&gamemode=core.zombies&fall=turn&bots=7` (`&seats=2` for two views).

## The rules as built

4 minutes. Nobody starts turned; ordinary zombies come from second 8. Whoever falls rises 3 s later in a zombie's body: 100 health, a
little faster, claws only. The turned win when nobody stands, the living if anybody does when the clock runs out. Whoever comes in during
the first 30 s is living, later turned. Leaving saves nobody. Nobody rises in a room the living hold shut, or in sight of them.

**One constant, `TURNED_CROWD`**: 2 keeps the turned side at twice the headcount, zombies making up the rest. 0: about one zombie a player
until the first has turned (somebody has to fell the first), none after. Both have tests.

## Bots only

Sandgate, Crossroads, Atomic Court, seeds 1 and 2: six matches a row.

| | bots | living won | still standing at the end | first fall (s) | first fallen waits for company (s) |
|---|---|---|---|---|---|
| **2** | 4 | 4 of 6 | 0–2 | 54–149 | 4, 9, 11, 30, 72, 118 |
| | 8 | 6 of 6 | 1–5 | 28–153 | 3, 10, 27, 37, 40, 83 |
| | 12 | 6 of 6 | 2–12 | 33–70, once nobody | 5, 10, 11, 34, 144 |
| **0** | 4 | 6 of 6 | 2–4 | 27–172, twice nobody | 141; three times nobody came |
| | 8 | 6 of 6 | 6–8 | 30–166, once nobody | 2, 73; three times nobody came |
| | 12 | 6 of 6 | 8–11 | 35–202 | 2; five times nobody came |

- **With 0 the first fallen is mostly alone to the end** (11 of 15 matches in which anybody fell). With 2 they wait 27 s in the middle case
  and never to the end, but over a minute in 4 of 17.
- With 2 the living still win 16 of 18. Bots; people hide and hunt better, so nothing is tuned on it.

## The tick

At most 33 bodies up with 12 bots (cap 64). Choosing where a zombie rises looked from every player at every place: up to 27 ms in one tick
with 12 spread out, all match long. It now draws places one by one until one is out of sight. Sandgate, 12 bots: slowest 1 % of ticks 26 to
27 ms before, 3 to 5 ms after; ticks over 16 ms 216 before in the one match counted, 6 to 12 after. The waves use the same code.
(This machine, not a phone or a real host.)

## Pictures

All on Sandgate, on open sand where a player can stand; the figures were put there by the script.

![Alone](turned-alone.jpg)

Your claws, High and Low. **Telling them apart: a turned player has the red marker every enemy player has, an ordinary zombie none.** Their
bodies are the same. At 12 m the marker is small.

![Two views](turned-two.jpg)

Two views draw the game's shared, plainer arms, with a thicker fist: the claws lie further out on it, and are shorter to see in seat 1.

![The moment of turning](turned-moment.jpg)

These six are about 4 s of play apart (slow machine), so they prove nothing about a flash. Measured apart from them with the flicker
check's own parts, every frame at 30 a second for 5.7 s from the fall through the rise, High, on the sand only:

| views | Reduce flashing | changes a second | flashes | red | white-out | passes |
|---|---|---|---|---|---|---|
| 1 | on | 1 | 0 | none | none | yes |
| 1 | off | 2 | 1 | none | none | yes |
| 2 | on | 1 | 0 | none | none | yes |
| 2 | off | 0 | 0 | none | none | yes |

It adds no effect of its own, so no moment was added to the `flashing` flows.

## Found on the way

- Seconds stood were paid as objective plays: 1,290 XP for one lost life. Now a whole minute is worth a wave survived.
- In two views the second player kept their old hands and knife after turning. The same fault was in Random characters today; mended for both.
- Wave zombies held a knife on every screen. Own commit (a85dec5398), so it can be dropped.
- Groaner and shambler have broken first-person hands, so nobody turns into them.

## Not done

- No real phone, graphics card, or people over a connection; a change of host is tested in code only. Medium not looked at.
- The kill feed and death card still show the knife. The score bar and scoreboard still say Zombies (step c).
- **The match setup must send `timeLimitSeconds: 240` with `fall: 'turn'`** (`TURNED_SECONDS`). Without a limit the living can't win.
- **Careers, before the owner's third question:** a Turned win counts as a Zombies win. Zombies wins still open the "Down 250 / 1,000"
  characters (kept for people who had them the old way), so 4-minute wins would open them without the kills. Must be settled before it is offered.
