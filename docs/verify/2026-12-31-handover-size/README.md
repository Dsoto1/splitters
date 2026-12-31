# One of each character: four faults around a change of host, joining and coming back

Four faults of [the one-of-each measurement](https://github.com/Dsoto1/splitters/blob/wip/one-each-check/docs/verify/2026-12-31-one-of-each/README.md)
(numbers 1, 5, 3 and 2b there), mended on main dd81eb67e6.

## 1. A bot has its own character's size, speed and full health

`Match.restoreLook` put the look back and left the body of the character drawn for the bot as it was added. A spawn that keeps
the look sets no body, so it stayed wrong for the rest of the match. It now sets the body with the look. That runs before the
record's health, armour and place are put back, so those come through as they were.

Team Deathmatch on St. Jasper's, one change of host, bots with another character's size or full health:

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

The profile card under the scoreboard has the face and the name of the character played as well (it named the pick), also when it is made
after the picture has come.

Tests (`ownPortrait.test.ts`, all 4 fail without the mend): the card; the stand-in at once and the pick from the spawn that gives it; two on one
screen with one pick; a picture that comes late does not cover a newer one.

![The panels](panels.jpg)

In the picture of one screen the second player's pick was changed in play by the test, with the list of players sent as for a join.

## 3. Coming back to a held place with another pick

The guest's hello carries the pick, and nothing read it for a held place. It counts from the start of the next life now, by the
same order as any pick; the body they left is theirs until then. In the browser: the guest closed the page, chose a character
a bot played, came back as who they were and waited for that one.

A dedicated server has a call of its own (`packages/server/src/server.ts`, the `reclaim` line) that is not changed: there the old pick stays.

## 4. A change of host changes nobody in the middle of a life

The record's `look` held a person's pick, so the next host dressed them in it at once and the bot living as it came back as
another. `look` holds the character they play now, and the pick comes with each person's own hello (for the one who carries the match on, from
their own page). No new field and no new number. Where the match deals the characters (Random characters, Roulette) `look` stays
the pick, and everybody is dealt anew as before.

A page from before this change that takes a match over from one with it doesn't read the hello for a held place: a person who
was waiting then keeps the character they were playing.

In the browser: the guest waited for a bot's character, the host left, the guest carried the match on. Nobody changed body; the guest
still waited after a death of their own, and had the character at the first spawn after the bot had been down.

Somebody whose link was already gone at the change, and who comes back to the new host later, brings their pick with their hello too: into the place
still held, or as a new player once it is not, with the pick they had or with another.

Tests (`oneOfEach.test.ts`, faults 3 and 4 here): six new ones, and one that was there now expects the pick from the hello and not from the
record. All seven fail without the two mends.

## The 600 short matches again

Ten kinds of match, 60 seeds each, with joins, leaves, lost links, returns (half of them with a new pick), restarts and changes of host.

| | Before | Now |
| --- | --- | --- |
| Two of one character at once | 0 | 0 |
| Changed in mid-life at a change of host, players keeping their own characters: people | 129 | 0 |
| The same: bots | 29 | 0 |
| Pick lost over a change of host | not read | 0 of 509 |
| New pick not kept on coming back | not read | 0 of about 2,200 |

(The reader counted two bots more, each one of a pair with the same name, taken for each other. Both kept their bodies. "Before" was read
with the same seeds from 5 on for some kinds, and returns without new picks, so it is a like size and not the same walk.)

## Seen and left alone

A bot that keeps its character over a change of host still has the temper (how bold, how far it roams) of the character drawn for it as it
was added: `addBot` makes its brain from that one, and `restoreLook` doesn't make it again. Older than this.
