# One of each character: rounds, late joins, changes of host

Measured on main 364b9cc828 (one of each landed), 31 December 2026. The control is 573d828936, from before it. Reading and
measuring only: nothing is mended here.

**No character was ever on two living players at one tick, except in one co-op case that no shipped map can reach (fault 4).**
Beside that, four things go wrong around a change of host, a return and the health panel. The first one matters most.

## Faults

| # | What happens | Smallest case | How often | New? |
| --- | --- | --- | --- | --- |
| 1 | After a change of host, bots keep a size, speed and health that belong to another character, for the rest of the match | One bot: `restoreLook(bot, 'core.knight')` leaves size 1 and health 100; the knight's own are 1.18 and 115 | St. Jasper's, Team Deathmatch: 2 of 12, 11 of 32, 27 of 64. After everybody had been down and back: the same 2, 11 and 27 | No, 573d828936 has it too (31 of 64) |
| 2 | A change of host changes bodies in the middle of a life | a) Random characters or Roulette on, 24 people, change the host. b) Somebody joins as a living bot's character and waits; the host changes: they have the character at once, and the bot stands there as another | a) 16 of 24 with Random characters; 15 of 23 in Lunar Roulette Team Elimination. b) That person and that bot | a) No, the same on 573d828936. b) Yes |
| 3 | Who comes back within the hold with another character chosen keeps the old one, after their next death too | Join as A, lose the link, choose B in the menu, come back: A | Every time; seen in the browser as well | No, the same on 573d828936 |
| 4 | Two of one character in co-op | The map has a written bot with character A. Two people play, one of them as A, so the bot isn't there. The other leaves: the bot comes in as A beside the living person | Until that person's next spawn. No shipped map with co-op has a written bot; a player's own map can | No, the same on 573d828936 |
| 5 | The health panel of a late joiner shows the character they picked, not the one they play | Join as a living bot's character; look at the bottom left (picture 3) | From the join to the first spawn that says a new character | Yes: before it a late joiner had their pick at once |

Where each comes from, by reading:

1. `Match.restoreLook` sets the look and not the size. `relookOnSpawn` returns early when the look stays the same, so no later
   spawn puts it right. The size is sent to everyone, so these bots are drawn and hit at the wrong size alike.
2. The record for the next host holds the pick (`ownLook ?? look`), not the body worn, and a dealt character is dealt
   again. For b) the new match is still in `waiting` while it is filled, where a pick is given at once. Carrying the body
   worn would need one more field in the record, so a) is a question of the message format.
3. `BotFiller.reclaim` takes the key and the name; the look in the guest's `hello` isn't read there. There is no message for
   changing character during a match, so leaving and returning is the only way to do it.
4. `mayWear` always says yes to a co-op map's written bot.
5. The panel's picture follows spawn events. The first body comes with the roster, which doesn't touch it.

One more thing seen on the way, about names and not characters: after a change of host a map's written bots are ordinary
bots, so when a place is filled again the first written entry comes a second time. A match then had two bots called One, as
two different characters. On 573d828936 it was two of the same.

## 1. Rounds

60 whole bot matches of 6 minutes, seeds 7 and 11, read after every tick. In each, somebody joined as a living bot's
character every 20 s and left 50 s later, and the match was restarted once. **0 doubled ticks in all 60.**

| Mode and map | Round changes at 12 / 32 / 64 (two matches each) | Side changes |
| --- | --- | --- |
| Team Elimination, Eagle Spires | 7 / 6 / 5 | none in this mode |
| Team Elimination, St. Jasper's | 7 / 6 / 7 | none |
| Team Elimination, Lunar and Roulette, Eagle Spires | 8 / 5 / 5 | none |
| Last Man Standing, Mercy Ward | 7 / 7 / 6 | none |
| Last Man Standing, Lunar and Roulette, St. Jasper's | 6 / 7 / 6 | none |
| Bomb, Diamond Park | 6 / 6 / 6 | 4 / 4 / 4 |
| Bomb, Random characters, Runway Nine | 7 / 6 / 7 | 4 / 4 / 4 |
| Hostage, Runway Nine | 6 / 9 / 8 | none |

A restart that takes the match back to round 1 is counted among the round changes.

Roulette (no rounds; 13 to 54 match ends in two matches), a new character at each death: 338 / 1,441 / 3,730 spawns with Lunar on Riot Junction, 439 / 1,871 / 4,042 with
rerolls and Swap on kill on Pump Tower. Bodies changed in mid-life only with Swap on kill, which is meant to.

Then 600 short matches on a small yard, 8, 12 and 24 people, in ten kinds of match. Each took 220 random steps out of kills,
a whole side down, joins, leaves, lost links, returns, watching, playing again, restarts, ends, rerolls, a new bot set and
changes of host. 0 doubled readings, and no change in mid-life but at a change of host (fault 2). The same walk on
573d828936 finds doubles at once.

## 2. Joining, leaving, returning

- **Who gives way, and when.** The bot, at its next spawn; the person has the character at their own first spawn after that.
  Nobody changes in front of anybody.
- **How long it takes.** Bots fighting, somebody joining as a living bot's character every 15 s, at most five waiting:

| | Joined | Theirs at once | Waited | Median wait | Slowest tenth from |
| --- | --- | --- | --- | --- | --- |
| Team Deathmatch, St. Jasper's, 24 | 78 | 72 | 6 | 148 s | 212 s |
| Team Elimination, Eagle Spires, 12 | 102 | 82 | 20 (1 still waiting at the end) | 63 s | 98 s |
| Deathmatch, Riot Junction, 12 | 78 | 78 | 0 | | |

  "At once" is mostly the bot with that character being the one that makes room.
- **Two people with one pick.** The first keeps it, the later one stays a stand-in. Seen in the browser with the host's own
  character, after a death too.
- **In play** a person can't change character (fault 3 is the nearest thing to it).
- **A guest gone and back** has their place and body again. If the hold runs out first, they come in as anybody new does.
- **A change of host:** 0 doubles, at 64 people too. Faults 1 and 2.
- **A second or third seat sitting down between matches:** 0 doubles. The lower seat keeps a shared pick, the other gets a
  stand-in; a bot's character is theirs from the next match on. A seat's place after a change of host goes to a bot, as the code means it to.
- Random characters switched off and on, and Bot characters changed, in play: 0 doubles.

In the browser (a hub, the host's page and a guest's page on one machine), both pages drew the same characters at every step,
and the list of players agreed. The guest is told why once their page has loaded.

![Host and guest](online.jpg)

## 3. Casts that repeat

- Written bots: three maps have them, `jungle_steps` (12), `step_temple` (12) and `vinefall_sanctum` (24). None repeats a
  character, outfits counted with their base.
- Story: the campaign's file names no characters, and no shipped map with co-op has written bots. The soldiers and creatures
  a map places don't count under the rule, and were not listed.
- A narrow choice of bots: `shingle_point` allows only the 9 characters of the army type. At Match Setup's own size of 24, in
  all three modes, all nine come twice or three times. That is the documented exception, but on an official map.

## 4. Team Elimination with Lunar and no cast

Eagle Spires, which has no written bots: 0 doubled readings at 12, 32 and 64, two seeds each. The same match of 2 minutes at
64 on 573d828936 has 16,911 and 19,306.

## 5. A guest's ten pistol shots at the fire bowl

The page was a trial merge of `wip/low-barrel-fire` 96816c2016 onto 364b9cc828 (no conflict, not pushed). The guest stood at
(-4, -1), 7 m from the bowl.

| Aimed at | Rounds | What the host told the guest | Marks on the guest's page | Marks on the host's page |
| --- | --- | --- | --- | --- |
| The flame | 10 | 10 on the wall behind | 10 on the wall | 10 on the wall |
| The bowl | 10 | 10 on the bowl | 10 on the bowl | 10 on the bowl |

## Tick cost at 64

Team Deathmatch on St. Jasper's, bots only, 2 minutes, nothing else running, each seed twice on both in turn (mean ms a tick):

| Seed | 573d828936 | 364b9cc828 | |
| --- | --- | --- | --- |
| 3 | 3.04, 2.90 | 2.98, 3.02 | +1.0 % |
| 5 | 2.86, 2.94 | 2.95, 2.91 | +1.0 % |
| 13 | 2.76, 2.72 | 2.77, 2.80 | +1.6 % |
| 7 | 2.82, 2.81 | 2.91, 2.94 | +4.0 % |
| 9 | 2.91, 2.84 | 3.04, 3.01 | +5.3 % |
| 11 | 2.89, 2.83 | 2.93, 2.98 | +3.3 % |

About 0.08 ms more on average (2.7 %); two runs of one version differ by up to 4.7 %. The slowest hundredth of the ticks is
the same (7.5 ms before, 7.6 ms after). The new code runs when somebody spawns, joins or is dealt a card, not in every tick.
On seeds 9 and 11 the matches themselves differ (other bodies, other fights), so those rows compare two different matches.

Lunar Roulette Team Elimination on Eagle Spires, seed 7: 2.26 before, 2.33 after (+3.3 %). On seed 11 the old version played two
rounds and the new one a single round in that time, so it says nothing.

## Not covered

- More than one guest in a browser, and a change of host in a browser. Changes of host were run through the host's own
  record and the next host's own restore, without pages.
- 96 people and more.
