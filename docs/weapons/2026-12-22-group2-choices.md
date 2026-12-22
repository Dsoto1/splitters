# Group 2 (Barrier Foam, Rewind Mine, EMP): what is really the owner's to choose

For the lead (lane B weapons session, 22 December 2026). Read only: nothing built. From [G2-DESIGN](2026-12-20-group2-design.md)'s 14 questions, GPT's three rows (MASTER,
"Group 2 gameplay") and main f2d779bb1. GPT and G2-DESIGN agree on every starting value. Already decided by the owner: the order, pickups first, shot mines pop, the Rewind
Mine takes anyone who steps on it.

## Five choices

**1. Barrier Foam: does your own side shoot through it?**
- **Recommended: no.** It is cover, like the sandbags: it stops everybody's shots, and everybody's shots break it.
- If yes: a one-way wall you fire from in safety, much stronger, and shown clearly enough that an enemy sees why they can't hit back. It also costs a new rule in every kind of shot and in what
  bots can see; the recommended way uses the sandbags' code as it is.

**2. Rewind Mine: does health come back too, or only the place?**
- **Recommended: place and health, not ammo.** Then it is a trap (whoever just healed loses it) and a way out for the one who laid it.
- What that brings: an enemy you hurt a second ago gets that health back if they step on your mine. If that sounds wrong, choose place only: simpler to build, weaker, never
  helps an enemy's health.

**3. Rewind Mine and the flag: what if you took it less than 3 s ago?** (New: neither G2-DESIGN nor GPT's row settles it.)
- The gap: lay your mine by the enemy's flag, sprint in, take the flag, step on the mine. You are back where you were 3 s ago, up to about 23 m away, flag in hand.
- **Recommended: you keep the flag only if you already had it 3 s ago.** Else it drops where you stepped on the mine. A carrier on the run is pulled back with it, as proposed.
- If the flag always comes along: a trick some will love, and the best way to steal a flag. If it never does: every rewind of a carrier is a free stop for the defenders.

**4. EMP: does it hit your own side's things?**
- **Recommended: vehicles, turrets and mines yes, your teammates' screens no.** Where you fire it then matters.
- The cost: somebody can stop their own team's tank on purpose, 4 s at a time. If enemies only: no griefing, easier to use, and nothing to think about before firing.

**5. EMP: what goes dark for the player it hits, for 3 s?**
- **Recommended, changed from G2-DESIGN: map, hit markers and ammo count; the sights stay.** G2-DESIGN and GPT's row also darken sights. But many guns have none of their own to fall back on: the Laser
  Rifle, Flak Cannon, Sawed-Off and others, and since 28 November the scoped guns' new models. Those players couldn't aim at all; the ones with iron sights would hardly notice.
- If sights too: strongest against snipers, but uneven between guns; it needs a fallback mark for every gun without iron sights, and one more flicker check.

## Not worth a question: starting values, changed after playing
| Kind | Value |
|---|---|
| Barrier Foam | 2 m wide, 1 m high (the sandbags: 1.9 by 1 m), 120 health (the sandbags: 300). 4 charges, one back every 8 s. 2 standing per player; a third removes your oldest |
| Rewind Mine | 3 s back, 1.5 m, armed after 1 s, and not for its layer before that. 2 down; a third removes your oldest |
| EMP | Charged in 0.6 s, 3 to 6 m. 5 damage. Vehicles 4 s, turrets 6 s. Mines are switched off and arm again, they don't go off |

The limit of 2 barriers matters more than it looks: sandbags and planted shields share one limit of 16 for the whole match, so without it one player's foam would remove other
players' cover.

## Engineering, not the owner's
- Fire burning foam twice as fast waits for lane A's zone damage; the foam can ship without it.
- The rewind needs its own 3 s memory of places and health: today's shot history is 18 ticks (0.3 s) and stays as it is. A place that is gone or shut: the newest one that is still good, else no move.
- A repeated EMP: the time starts again, it doesn't add up (to be tested, GPT's check). Everything comes back at once when it ends.
- Bots walk into placed cover today, sandbags included. A way round it is its own piece of work.
