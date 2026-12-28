# Stocks, charms, finishes and the compact scope: plan for saves and unlocks

28 December 2026. A plan; nothing is built. Read in the code of main fdd842334; the one number marked "counted" was run.

## In short

- New picks go in the same list as today's. Old hosts and today's hub already ignore entries they don't know.
- The only danger is the list's length: over 64 it is refused whole. So `op` stays at 64 or fewer, with today's picks first,
  and what doesn't fit travels in a second field beside it.
- **No hub or server file has to change for the first landing.** One hub change later, with the owner's word, makes the account
  keep more than 64 picks.
- Today's attachments and optics are not earned at all: once you have the gun, all are open. New pieces get the rule the guns have.

## A fault in today's game, worth its own small fix first

Counted: 48 guns have a choice of sight and 14 guns have slots (30 picks at three a gun), so **78 picks are possible today**.
With 65 or more, a host takes none of them, and the account answers "bad optic picks". It takes 65 changed guns, so it
is rare, but new slots bring it closer. Step 1 below mends it.

## 1. Saves

| | Today | Planned |
| --- | --- | --- |
| Name of an entry | `core.rifle` (sight), `core.rifle-mz` (muzzle) | also `core.rifle-st`, `-ch`, `-fi` (stock, charm, finish) |
| Sent to the host | `op`, 64 at most | `op`, 64 at most, today's kinds first; the rest in `op2`, also 64 at most |
| In the match | one list | one list: the shared reader joins the two, so `server.ts` stays as it is |
| Three per gun | counts every slot | stock, charm and finish are not counted |
| This browser | one list, cut at 64 on reading | one list, room for all |
| Account | `optics`, 64 at most | the same field, today's kinds first, then new ones while there is room |

What each side does with it:

- **Old host:** skips `op2` and the names it doesn't know. Today's picks work; stock, charm and finish don't show to anyone else.
- **Old host, compact scope picked:** it doesn't know that sight, so for others the gun has its own sight. Not the one picked before.
- **Old page in a new match:** draws what it knows, skips the rest.
- **Today's hub:** checks only the form of the entries, so it keeps the new ones too, up to 64 in all.
- **More than 64 on the account, before the hub change:** the rest stays in this browser. Signing in must not wipe it, so
  the page then keeps its own new picks where the account's list is full. This needs a test of its own.

**The hub change, later:** a second profile field beside `optics` in `packages/server/src/profiles.ts`. It deploys the hub, so it needs
the owner's word and backup. Raising the shared limit of 64 instead looks smaller, but it changes the hub's behaviour as
well, and old hosts would still refuse the long list. I advise against it.

## 2. Unlocks

Characters and guns are earned by level, by a challenge or milestone, in Story, or as a prize on a map. It is worked out from
the career each time, so nothing extra is saved. It limits only what you pick yourself; hosts don't check it.

**Simplest rule of the same kind:** one more kind of unlock, "gun piece", placed by hand on levels and on challenges
over totals the career already has. A piece is earned once and then fits every gun that takes it. No currency, no new counter.

Not as Story wins or prizes for now: a prize find is saved by its name, and older versions drop names they don't know.

A first ladder to argue with (the numbers are the owner's to set):

| Piece | How |
| --- | --- |
| Tile charm, sand finish | open from the start, so everyone sees the slots |
| Light stock | level 4 |
| Slate finish, die charm | levels 6 and 8 |
| Compact scope | level 10 |
| Heavy stock | 100 downed with rifles |
| Forest and lacquer finishes, bell and tower charms | challenges on kills and wins |
| Snow finish, lantern and idol charms | long milestones |

Today's attachments and sights stay open. Locking them now would take something away from players.

## 3. For lane A: what the Armory and Gunsmith must show

1. Three more slots: Stock, Charm, Finish. Only where the gun takes them (eight guns for stocks).
2. Finish as colour swatches. It takes the place of the "Camo, to come" row.
3. The count "3 attachments" without stock, charm and finish.
4. A locked piece greyed, with its sentence ("Reach level 4") and progress, as a locked gun has.
5. "Looks only" at stock, charm and finish: the stat bars don't move.
6. The compact scope in the list of sights; the machine pistol offers the light stock only.
7. A new piece on the results page and in the list of rewards, with a picture.
8. The pause menu's list for the gun in hand: the same slots.

## 4. In two halves

**First half: the pieces and the picks.** (1) The 64 fix. (2) The new slots, `op2`, drawing the pieces on your own gun and on others'. (3) The
Gunsmith rows. Pieces open to all for that time, or shown only behind a switch until the second half is in; I recommend the switch,
because taking back an open piece feels like a loss.

**Second half: earning and keeping.** The unlock kind with the ladder, locked rows, rewards page, and the hub field once the
owner says go.

The 64 fix can land alone, at once, whatever becomes of the rest.

## To decide

1. The ladder's numbers, and which pieces are open from the start (owner).
2. Switch or open during the first half. I recommend the switch.
3. The hub field: now or later. I recommend later; few players will pass 64.

## Not checked

- No old host or hub was run against a list with new names; the behaviour above is read from their code, except the 64 limit.
- How big the list of players gets with 24 people and full picks was not measured.
- Unlock pictures and the results page were not looked at.

## Step 2 is built: the rules (28 December)

[gun-items.patch](gun-items.patch), on top of `picks-64.patch`. Nothing in the game reads it yet.

```ts
import { GUN_ITEMS, gunItemState, openPicks } from '@tiletrigger/shared';

GUN_ITEMS                        // the 14 new items in order: { id, name, slot: 'sights' | 'stock' | 'charm' | 'finish', need }
gunItemState(id, { career })     // { open, need, count?, goal? }
//   'die', level 5              -> { open: false, need: 'Level 8' }
//   'heavystock', 40 so far     -> { open: false, need: '100 rifle downs', count: 40, goal: 100 }
//   'tile', or any of today's   -> { open: true, need: '' }
openPicks(picks, { career })     // your list without what is still locked; the list itself stays as it is
```

- A locked item in a saved list stays there, is not drawn or sent, and takes no other pick along. It counts again once earned.
- The numbers: forest 200 downs, bell 10 wins, lacquer 500 downs, tower 25 wins, snow 2,000 downs, lantern 100 wins, idol 300 matches.
- The rifle downs need the weapon table loaded, as the Armory and a match have it. Without it the count is 0.
- The items are not among the game's `UNLOCKS` yet, so no reward shows on the results page or in MapMaker's prize list before the switch.
- Tests: `packages/shared/test/gunItems.test.ts`, 20: today's sights and attachments open with an empty career; each new item one below and at its goal.
