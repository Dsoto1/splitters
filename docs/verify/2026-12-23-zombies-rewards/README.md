# The five characters earned in Zombies, looked at in a real page, 2026-12-23

The campus session, for lane B's lead: `wip/fix-rewards-reach` 870193170, built as it is and opened in a browser (software drawing), its
own hub beside it on this machine. Nothing in the game was changed. The rule: Chilly Flakes at 250 and Inspector Bigotes at 1,000 enemies
downed in Zombies; Cpl. Tinwhistle, Blix Orrin and Dog Tag Doyle at 3, 10 and 25 finished Zombies matches; what was done before counts, and
whoever met the old condition keeps the character.

![The five tiles just below and at each step; the card after a real match; the same account after a reload](sheet.jpg)

## In short

- **All five can be earned now, and picked and played.** One step below, the tile is dark with a lock, its sentence and its count, and the
  character can't be picked. At the step it stands open, can be picked, and is still chosen after a reload.
- **A real match played to its end opens the character at once,** the card after the match names them, and they are worn in the next match.
- **Signed in, nothing is lost and nothing won twice:** after a reload, on a second device, signed out and in again, with the page reloaded
  as the match ends, and with the hub out of reach.
- **No sentence on any menu page speaks of Horde or of winning Zombies.**
- **One fault seen, not this branch's:** the box "Downed by" lies over the card's numbers when the match ends with you being downed, as every
  Zombies match does. Mended by the lead in `wip/fix-after-match` 0891fb02e.

## A guest, one below and at each step

| Character | One below | At the step |
|---|---|---|
| Chilly Flakes | "Down 250 in Zombies (249/250)", locked | open, picked, still chosen after a reload |
| Inspector Bigotes | "Down 1,000 in Zombies (999/1000)", locked | the same |
| Cpl. Tinwhistle | "Finish 3 Zombies matches (2/3)", locked | the same |
| Blix Orrin | "Finish 10 Zombies matches (9/10)", locked | the same |
| Dog Tag Doyle | "Finish 25 Zombies matches (24/25)", locked | the same |

- A double click on a locked tile doesn't pick the character either; the page says the sentence instead.
- Dog Tag Doyle's six outfits: at 24 none can be picked, at 25 each of them can.
- Old conditions keep the character: 5 and 25 Zombies matches won; 3 Horde matches; 5 and 25 Horde matches won.

## Real matches

| Match | Career after it | What the page showed |
|---|---|---|
| Played to its end, 2 finished before | 3 finished, enemies downed unchanged | card: "New character: Cpl. Tinwhistle"; open right away, picked, worn in the next match |
| The same with the vote for the next map on | the same | first the board and the vote, then the card for the last four seconds; the vote covers its lower part (known, mended in the lead's next round) |
| Signed in, 2 finished and 249 downed before, two downed by my shots | 3 finished, 251 downed | card: Cpl. Tinwhistle and Chilly Flakes |
| Left after 36 s | unchanged | nothing |
| Over after 27 s | unchanged (a match counts from 30 s on) | nothing |

## Signed in

- A guest with 2 matches and 249 downed signs in: the career moves onto the account and leaves the browser. After one real match over both
  steps the hub has 3 matches and 251 downed, once.
- The same five tiles after a reload, on a second device, and after signing out and in again. Signed out, the browser is a guest with
  nothing.
- **The page reloaded in the first frame after a match ended:** four matches of 37 to 39 s, each counted once; half a minute later nothing
  waits in the browser and nothing was counted twice. With one of them, the tenth, Blix Orrin stood open after the reload.
- **The hub out of reach as a match ends:** the match waits in the browser and is counted once when the hub is back, also after one more
  reload. The one before it was waiting too, counted already but without the hub's answer: it wasn't counted again.
- The hub on this machine is the branch's own, with a test sign-in made for it; it refuses a forged one.

## What each page says

Every menu page was read (Story, Play, Split screen, Online, Characters, Armory, Profile, Options; 440 to 1,920 pieces of text each), and
all 289 unlocks in the table: none speaks of Horde or asks for winning Zombies. The word is left in the hidden mode's own
texts and in the name of a set of bots, "Zombie horde", which isn't shown either.

## Small things seen, none of them wrong

- On three tiles the sentence is cut before the count ("Down 250 in Zombies…", "Down 1,000 in Zombies…", "Finish 25 Zombies matche…"; at
  1280 x 720). The panel below shows all of it. Other long sentences on main are cut the same way.
- The step is written "1,000" and the count beside it "(999/1000)".
- A career that already has the counts when the update comes has the characters open at once, but no card ever names them: the card compares
  before and after a match, and they are in both (read in the code).
- The hub refuses a single match of more than 50,000 shots, and every shotgun pellet is a shot: about 6,000 shells of the 8-pellet shotgun,
  some 900 downed. Far away, but Zombies matches have no end but falling.
- "Waves survived" is wider than its box on the card (the lead has it).

How: the scripts are in [`scripts/`](scripts/); `hub.sh` starts the branch's own server from a built checkout, `key.mjs` makes a new
test key each time (none is kept here).
