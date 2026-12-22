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

**3. Rewind Mine and the flag: what if you took it less than 3 s ago?** **APPROVED by the owner, 22 December 2026, 20:46 UTC.** (New: neither G2-DESIGN nor GPT's row settles it.)
- The gap: lay your mine by the enemy's flag, sprint in, take the flag, step on the mine. You are back where you were 3 s ago, up to about 23 m away, flag in hand.
- **Recommended: you keep the flag only if you already had it 3 s ago.** Else it drops where you stepped on the mine. A carrier on the run is pulled back with it, as proposed.
- **The rule as approved** ([MASTER, "Group 2 gameplay"](https://github.com/Dsoto1/splitters/blob/a54c7de2d1/docs/audits/gpt/MASTER.md)): "A carrier keeps the flag only if they also held that same flag 3 s ago. A flag picked up less than 3 s ago drops where the mine triggered. Never restore a flag the player has dropped." [Cases](#cases-for-choice-3-the-flag).
- If the flag always comes along: a trick some will love, and the best way to steal a flag. If it never does: every rewind of a carrier is a free stop for the defenders.

**4. EMP: does it hit your own side's things?**
- **Recommended: vehicles, turrets and mines yes, your teammates' screens no.** Where you fire it then matters.
- The cost: somebody can stop their own team's tank on purpose, 4 s at a time. If enemies only: no griefing, easier to use, and nothing to think about before firing.

**5. EMP: what goes dark for the player it hits, for 3 s?** **APPROVED by the owner, 22 December 2026, 20:46 UTC.**
- **Recommended, changed from G2-DESIGN: map, hit markers and ammo count; the sights stay.** G2-DESIGN and GPT's row also darken sights. But many guns have none of their own to fall back on: the Laser
  Rifle, Flak Cannon, Sawed-Off and others, and since 28 November the scoped guns' new models. Those players couldn't aim at all; the ones with iron sights would hardly notice.
- **The rule as approved** ([MASTER, "Group 2 gameplay"](https://github.com/Dsoto1/splitters/blob/a54c7de2d1/docs/audits/gpt/MASTER.md)): "For 3 s, hide only the affected enemy's minimap, hit markers and ammo count. Keep sights and scopes usable." [Cases](#cases-for-choice-5-the-emps-display).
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

# Cases to test, written before anything is built (22 December 2026)

On paper only, against main d9a44c17c. Nothing is built: that waits for choices 1, 2 and 4, the core gameplay order and the feature conditions. **Approved** means the case follows from the
owner's words; **proposed** means it's my reading, for the lead and GPT to agree or change.

**Settled with lane B's lead, 20:59 UTC:** F2 (exactly 3 s stays), F5 (one unbroken hold), F6 (the teammate's own hold), and damage numbers stay on under an EMP. **With GPT:** F12 and the big map; the lead
agrees with both proposals.

## Cases for choice 3: the flag

How time is counted. A second is 60 ticks, so 3 s is 180. In a tick, players move first, then mines act, then the flags are taken, returned and scored (`Match` step: `stepProjectiles`, later
`mode.step`). So the memory of 3 s ago is written at the end of each tick, after the flags. A flag taken in tick K is "held 3 s ago" for a mine that triggers in tick K + 180, and not in K + 179.

| # | Case | Expected | Basis |
|---|---|---|---|
| F1 | Taken 179 ticks before the mine triggers | It drops where the mine triggered; the player goes back without it | Approved |
| F2 | Taken exactly 180 ticks before | The player goes back with it | Approved ("held 3 s ago") |
| F3 | Taken 181 ticks before, or long ago | The player goes back with it | Approved |
| F4 | Held 3 s ago, lost since, not carrying now | The player goes back without it. The flag stays where it is: lying, home or with somebody else | Approved ("never restore") |
| F5 | Held 3 s ago, lost, taken again 1 s ago | It drops. The two approved sentences pull apart here (they held it 3 s ago, and picked it up less than 3 s ago); the second decides, so what counts is one unbroken hold | Proposed |
| F6 | Passed to a teammate. There is no key for it: the carrier loses it and a teammate touches it | The teammate's own hold counts, from their own touch. The first carrier's time is never handed on | Approved ("they also held") |
| F7 | The first carrier steps on a mine while the teammate carries it | Only the first carrier moves; the teammate keeps the flag | Approved |
| F8 | Scored in between, then the mine | The point stays, the flag stays home, the player goes back without it | Approved |
| F9 | The mine at the scoring base, carrier for 3 s or more, stepped on before the touch that would score | Back with the flag, no point. The mine acts before scoring in the same tick | Proposed |
| F10 | The carrier's place 3 s ago is their own base and their own flag is home by now | It scores at once in the same tick, by today's rule | Proposed |
| F11 | The mine at the enemy flag's stand: taken and triggered at once | The flag drops there, lying (not home), with its usual return timer. A defender's touch sends it home, an attacker's takes it | Approved |
| F12 | As F11, but the player stood still for 3 s, so their old place is within the 1.3 m touch | Today's touch rule hands them the flag again in the same tick, and the drop means nothing. The player who was rewound shouldn't take that flag again before they have been out of its touch once | Proposed |
| F13 | Dropped over the void or in lava | Home at once, as any drop today | Today's rule |
| F14 | No valid place to go back to, so no move | The flag stays with the carrier: nobody gained any ground | Proposed |
| F15 | Died and came back within the 3 s | The memory begins again with each life: nobody goes back into a life that ended | Proposed |
| F16 | Two mines within 3 s | The second counts from the memory as it is; a rewind doesn't lengthen a hold | Proposed |
| F17 | Overtime's tie-break (time with the flag) | Time already counted stays | Proposed |
| F18 | Forts, which runs the same flags inside it | The same cases F1, F2 and F11 once more there | Proposed |
| F19 | The host leaves and another player's machine takes over | The checkpoint keeps scores and carry times, not flag places. The 3 s memory starts empty; with no memory there is no move (F14) | Proposed |

Each case with the slots both ways round, so the players' order never decides one.

## Cases for choice 5: the EMP's display

The match decides who is affected and until when, and tells only that player, as it does for the Counter-UAV today (`jm` in the player's own state). The screen only hides and shows.

| # | Case | Expected | Basis |
|---|---|---|---|
| E1 | An enemy is hit | Their minimap, hit markers and ammo count go; crosshair, health, armour, messages and score stay | Approved |
| E2 | A teammate, or the one who fired | Nothing on their screen changes | Approved ("only the affected enemy") |
| E3 | A gun without backup sights (Laser Rifle, Flak Cannon, Sawed-Off) and a scoped gun, aimed | Optic, scope and reticle exactly as without the EMP | Approved |
| E4 | A second EMP after 1 s | 3 s from the second: 4 s in all, not 6. No display comes back in between, not for one frame | Engineering (above) |
| E5 | Two EMPs in the same tick | 3 s | Engineering |
| E6 | The end: ticks 179, 180 and 181 | Hidden, then all three back in the same frame, never one by one | Approved |
| E7 | What comes back | The ammo count of now, after shots, a reload or a change of gun in between; no old hit marker; the minimap as the player had set it (off stays off, as in four-player split) | Proposed |
| E8 | Death during it | It ends with the life; the new life starts with all three | Proposed |
| E9 | The match or round ends | Ended | Proposed |
| E10 | Leaving, and joining another match or map | Nothing left over on the page or in the slot; whoever gets that slot next is not affected | Proposed |
| E11 | Split screen, one seat hit | Only that seat's part of the screen; the other seats unchanged | Approved ("only the affected") |
| E12 | A Counter-UAV at the same time | Each runs its own time; the EMP ending doesn't end the static, nor the other way round | Proposed |
| E13 | In a vehicle or on a turret | Its gun's rounds or heat use the same readout, so they go too | Proposed |
| E14 | An empty magazine meanwhile | Reloading, by itself or by key, works as always | Proposed |
| E15 | A bot is hit | Bots read no display, so nothing changes for them. To be said plainly on the weapon's page | Proposed |
| E16 | Reduce flashing on | The displays just go and return: no flicker, no static, no flash. A moment in the flicker check | CLAUDE.md |
| E17 | Someone watching the affected player | The watcher's own display stays whole | Proposed |

**Two things the approved words leave open** (for the lead and GPT first):
- **The big map (M)** draws the same dots as the minimap. If it stays, one key undoes the rule. Recommended: it goes too.
- **Damage numbers** tell you that you hit just as a hit marker does. The owner's word is "only" the three, so they stay unless the owner says otherwise. The kill mark is drawn by the hit marker
  itself, so it goes with it; the hit's sound stays.
