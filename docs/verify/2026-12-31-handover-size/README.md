# After a change of host: bots' bodies. As you join: whose face the panel shows

Two faults of [the one-of-each measurement](https://github.com/Dsoto1/splitters/blob/wip/one-each-check/docs/verify/2026-12-31-one-of-each/README.md)
(numbers 1 and 5 there), mended on main dd81eb67e6.

## 1. A bot has its own character's size, speed and full health

`Match.restoreLook` put the look back and left the body of the character drawn for the bot as it was added. A spawn that keeps
the look sets no body, so it stayed wrong for the rest of the match. It now sets the body with the look. That runs before the
record's health, armour and place are put back, so those come through as they were.

Team Deathmatch on St. John's, one change of host, bots with another character's size or full health:

| People | Before (364b9cc828) | Now | Now, after everybody has spawned again |
| --- | --- | --- | --- |
| 12 | 2 | 0 | 0 |
| 32 | 11 | 0 | 0 |
| 64 | 27 | 0 | 0 |

Also 0 of 24 with written bots (`jungle_steps`) and 0 of 24 in Lunar Roulette Team Elimination.

Tests (`handoverState.test.ts`, 4 of the 5 fail without the mend): twelve bots, large, small and ordinary, at the change and a
life later; whole, wounded, over 100 health and down, with armour and place; a large one that crouched under a low roof keeps its place
and walks out from under it; body sizes off; Roulette's tiny roll stays tiny.

In the browser (a hub, the host's page, a guest's page; the host leaves by the menu and the guest carries on with 13 in
play): all 13 had the size, speed and full health of before, at the change and after everybody had spawned again. The new
host's page drew all 13 at the match's size, and its own player's predicted size was the match's.

## 2. The health panel shows the character you play

The portrait followed spawns only, and the character somebody has as they join comes with the roster alone. The roster sets it
too now, for the profile card as well. Further seats on one screen already did so.

Tests (`ownPortrait.test.ts`, all 3 fail without the mend): the stand-in at once and the pick from the spawn that gives it; two on one
screen with one pick; a picture that comes late does not cover a newer one.

![The panels](panels.jpg)

In the picture of one screen the second player's pick was changed in play by the test, with the list of players sent as for a join.

## Seen and left alone

A bot that keeps its character over a change of host still has the temper (how bold, how far it roams) of the character drawn for it as it
was added: `addBot` makes its brain from that one, and `restoreLook` doesn't make it again. Older than this.
