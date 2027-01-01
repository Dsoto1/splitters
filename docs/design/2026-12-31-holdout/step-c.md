# Holdout, step (c): the names in the match, and what the menu needs

Branch `wip/holdout-b` 59852b6176. No screen offers Soldiers, Mixed or Turned yet: this page is for whoever writes the menu.

## The four

The mode's id is `core.zombies` for all four, on the wire, in careers and in saved setups. Two optional rules (`MatchRules`) tell them apart.

| Shown as | `enemies` | `fall` | `timeLimitSeconds` | Players, at most |
|---|---|---|---|---|
| **Zombies** | absent | absent | 0 | 16 |
| **Soldiers** | `'soldiers'` | absent | 0 | **8** (tried with 1, 4 and 8) |
| **Mixed** | `'mixed'` | absent | 0 | 16 (tried up to 8) |
| **Turned** | absent | `'turn'` | **240** (`TURNED_SECONDS`) | 16 (tried up to 12) |

- **Turned without a time limit never ends well for the living**: they can only win when the clock runs out. Played with 0: still going when the trial stopped at 4½ minutes.
- `rulesFromSetup` gives this mode no time limit and knows neither rule yet. Whoever adds the two choices to `MatchSetup` sets
  all three there, and sets the time back to 0 when Turned is switched off. With a limit, the other three simply stop when it runs out.
- `playerCap` goes by the mode alone, so it says 16 for Soldiers. It needs the setting to say 8.
- A map change by the host keeps all three rules while the mode stays the same (`hostRules.ts`).
- Old `core.horde` setups go on becoming Zombies until Soldiers is offered; then they can become Soldiers.

## What goes with what

Bots only, Sandgate, six bots, one match each. "Works" means it ran, ended as it should, and every turned player had claws and nothing else.

| Setting | Zombies' waves: Soldiers, Mixed | Turned |
|---|---|---|
| **Enemies together with "turn and join them"** | | Enemies is ignored: always zombies. Grey it out or hide it |
| Weapon sets (all six) | not tried | works; the turned keep claws |
| Spears only, Discs only | runs, but short: over in wave 1 or 2 | works |
| Random characters, friendly fire on, killstreaks off | works | works |
| Classes | no effect: already off in this mode | no effect |

I'd leave Spears only and Discs only out for Soldiers. Nothing else needs forbidding.

## What a map needs

Nothing new for any of them: no piece, no format number, no list in the map's file. Enemies rise from the map's spawners, start points or open floor, out of sight.

| | Tried on | So |
|---|---|---|
| Zombies | every map, as today | every map |
| Soldiers | Sandgate, Crossroads, Atomic Court with the final numbers; Canyon, Halcyon Station, Frost Basin, Bunker Cross and Mercy Ward only before them, when many soldiers got lost on Frost Basin and Canyon | runs anywhere; I'd offer the first three until the others have been tried again |
| Mixed | Sandgate, Crossroads, Atomic Court | the same |
| Turned | Sandgate, Crossroads, Atomic Court | the same |

## Words

| Where | Zombies | Soldiers | Mixed | Turned |
|---|---|---|---|---|
| One line | Hold out with your squad against endless waves of zombies. | Hold out against waves of armed soldiers. They shoot back. | Waves of zombies, with a few soldiers among them. | Whoever falls rises as a zombie and hunts the rest. Last four minutes to win. |
| How it ends | It ends when nobody is left standing. | the same | the same | The living win if anyone is still standing when time runs out. |
| Atlas, the goal | Hold out against the zombies | Hold out against the soldiers | Hold out against zombies and soldiers | Stay alive until time runs out |

The two settings: **Enemies** (Zombies, Soldiers, Mixed) and **When you fall** (Come back next wave; Turn and join them).

**Not to be promised:** a Turned win opens no character by the "5 or 25 wins" way, until the owner has answered. Its kills, time and match count as in Zombies.

## In the match, done

![Death card, two views, and the kill feed](names.jpg)

Top left the death card, top right two views; below, the card and the kill feed enlarged.
The two views were taken just before the card's words went from "with the Claws" to "with claws". The loading card's name was not looked at.

- Kill feed, kill cam and death card say Claws, for a turned player and for every zombie (in Zombies too, where they showed a knife).
- Score bar, scoreboard, loading card and both views in split screen say Turned.
- Names without a picture (Claws, Punch, Barrel) ran into the players' names in the feed; they stand clear now.
- Split screen: the second player's feed called every zombie "Enemy". Mended.
- **Still "Zombies"**: the wave line over the match with Soldiers and Mixed ("Zombies · wave 3"), and `MODE_LABELS`. One line each, to go with the mode's new name.
