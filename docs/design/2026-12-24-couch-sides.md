# COUCH-SIDES: the players of one screen on different sides (split-screen session, 24 December 2026)

A reading, no code. Read on main ff4c4b8e1 (Match Setup landed). The owner's answer 6a of 10 December: "On one team by
default; player 1 can split it up in setup" (docs/SPLIT_SCREEN.md).

## Found on the way: the first half of 6a doesn't hold today (COUCH-PARTED, a bug on main)

"On one team by default" is only kept under *Your team: Balanced*. Player 1 on the second team, by *Fixed*, by *Switch
sides* or by *Play on this team* on a team's card, has the others against them, and nothing says so. Measured with the
real host (`MatchHost`, Team Deathmatch, a throwaway test, not committed); each digit is a player's team, player 1 first:

| Your team | 4v4 with bots, two players | 4v4 with bots, four players | 4v4 without bots, two |
|---|---|---|---|
| Balanced | 00 | 0000 | 00 |
| Fixed, first team | 00 | 0000 | 00 |
| **Fixed, second team** | **10** | **1000** | 11 |
| **Random** (12 starts) | parted in 7 of 12 | parted in 10 of 12 | together in 12 of 12 |

Cause: `MatchHost.seatJoin` asks for a place `beside` player 1, but in `Match.takeOverBot` the setup's team rule
(`want`, from `factionFor`) is sorted before it; for anyone but the first person "fixed" means the emptiest team, which
in full teams is the first. Without bots `BotFiller.join` uses `beside` alone and is right. Where a side has no room the
rest go to the other one (1v1 with two, 2v2 with four): that is right and stays.

Mend: a place asked for `beside` goes before the team rule, one line in `takeOverBot`, with these rows as its test. A friend
by link never passes `beside`, so nothing changes for them. It can go alone, before COUCH-SIDES, in a gameplay round.

A second, smaller one: Match Setup counts one person whatever the screen holds (`people` and `peopleAndBots(1, …)` in
`frontEnd.ts`). With three on the screen a team's card says "3 bots + you".

## What the player sees

Match setup, the last block of the first tab, today "Split screen: 3 players on this screen · Change". In a team mode with
two or more on the screen it gets a line for each guest:

    Split screen     3 players on this screen · Change
      2  Player 2    [ Embers ] [ Tide ]
      3  Player 3    [ Embers ] [ Tide ]

- The number in the seat's colour, as in the match; the chips are the sides by name and colour, the chosen one lit. All
  start on player 1's side. Player 1's own side stays where it is chosen now (*Your team*, the cards).
- *Your team: Random*: the names aren't known yet, so the chips read "With Player 1" and "Against Player 1".
- A side without room for another person is greyed and says why ("2 players at most on Tide").
- The cards count people: "2 bots + you, Player 2" and "3 bots + Player 3".
- Co-op, Zombies and modes without teams: no such lines. Quick Play from the couch screen: together, as now.
- In the match nothing new: each view's badge, the strip and the pause menu's team switch already work with players of one
  screen on both sides (HUD-FOUR's "mixed" pictures).

**The choice is kept as "how many teams on from player 1's", not as a team's name.** So it holds when player 1 switches
sides, with Random, and over a change of map; on a map with fewer teams it wraps round. It lasts as long as the couch does
(back at the main menu it is gone) and is not saved with the setup.

## Files

| File | What | Whose |
|---|---|---|
| `client/src/couchSeats.ts` | each guest's side; `couchOthers()` hands it on | ours |
| `client/src/game/matchHost.ts` | `seats` and `seatJoin`: `beside` is that side instead of player 1's; the same after a change of map | shared; claim first |
| `shared/src/sim/match.ts` | COUCH-PARTED's line in `takeOverBot`, nothing more | shared; claim first |
| `client/src/frontend/frontEnd.ts` | `couchLine()`, `people`, the words of the counts | **lane A** |
| `client/src/frontend/design/setupTabs.ts`, `teams.ts`, their styles | the lines and chips; `who()` with several people | **lane A** |
| tests | `seats.test.ts`, one of the setup's own, a step in the flow that plays the couch from setup to match | ours |

No message between machines changes: the sides go from the page to its own match. No hub file, no map format.

## What lane A would have to agree to

1. The lines stand in the "Split screen" block, made of their own parts (`row`, `chips`), no new look.
2. `SetupParts` tells the page who is on which side, not only `you`; the cards' words and the smallest team size follow it.
3. Who builds it: lane A the two files in `design/`, or we do and they read it. Recommendation: we build on their parts and
   they read, as they have the next pages in hand.

The other way, without lane A: the choice on the couch screen (`couchScreen.ts`, ours), a "Side" line on each guest's card.
Not recommended: the sides, their names and the mode aren't chosen there yet, and the owner's words are "in setup".

## Cost and order

- COUCH-PARTED: small. One line, one test table, a gameplay round (it touches `match.ts`).
- COUCH-SIDES: small to medium. About 150 lines with tests, a menu round; the menu's picture baseline doesn't show it.
- To play before it is called done: two and four players, 1v1, 2v2 and 4v4, all three *Your team* choices, a change of map,
  three teams, one friend by link beside two on the screen, the setup at 1280 x 720 with a controller.

## Questions

- For the lead: COUCH-PARTED alone first? Recommended: yes, it is wrong on main now.
- For the owner: none. 6a covers both halves.
