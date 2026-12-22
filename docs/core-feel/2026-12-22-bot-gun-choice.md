# BOT-GUN-CHOICE: GPT's three questions (2026-12-22, lane B weapons; evidence only)

Main 20dff45d2 + BOT-MELEE-SEMI (corefeel2 d625dc166). Probes and data: `proto/bot-gun-choice` 932373411
(`packages/shared/scripts/slicker-holds.ts`, `packages/shared/test/taserCases.test.ts`,
`docs/core-feel/2026-12-22-bot-gun-choice/`). No bot code changed.

## 1. Oil Slicker: puddles lit per hold, with a damaging gun on hand

Bot-only matches: the 7 random-gun maps, first mode, seeds 1-3, 120 s each. A hold runs from taking it in hand to letting
go or dying. "On hand" is a loaded gun that does damage (the knife doesn't count): 413 of the 414 holds.

| Holds with a gun on hand | Holds | Seconds | Oil shots | Puddles | Puddles lit | Holds that lit one | Enemy damage | Kills | Self damage |
|---|---|---|---|---|---|---|---|---|---|
| All | 413 | 689 | 344 | 243 | 148 (**0.36 a hold**) | 49 (12%) | 4055 | 24 | 744 |
| Under 0.3 s (its draw takes 0.3 s) | **225** | 30 | 0 | 2 | 1 | 1 | 12 | 1 | 0 |
| 0.3 s or longer | 188 | 660 | 344 | 241 | 147 (0.78 a hold) | 48 (26%) | 4043 | 23 | 744 |
| That laid oil | 72 | 219 | 344 | 237 | 146 (**2.0 a hold**) | **47 (65%)** | 3236 | 19 | 569 |

- **Once a bot sprays, the play works:** two holds in three light a puddle, and 61% of all puddles burn. Half are lit
  after the gun has been put away, mostly by fire spreading.
- **Most holds never spray:** 341 of 413, taking 470 of the 689 s. Over half are gone before the gun is even up.
- **What it is worth** against the pistol, same bots, while carrying a Slicker and with an enemy within 30 m:
  oil and fire 8.1 damage a second in hand (3.6 without Erosion, whose crowded free-for-all gives 2450 of the 4055), the pistol 5.2 (2.5).
  The oil figure counts fires that go on after the gun is gone; counted only while they still carry it, 4.3 against 5.2 (2.7 against 2.5).
  So it is level with the pistol, not a wasted hold. It costs 744 self damage, 18% of what it deals.
- By map: Cinder Foundry 84 puddles lit in 78 holds and 1208 damage; Flatpack Depot 25 in 46 and only 80 damage over 363 s
  in hand; Mixed maps 7 holds in all.

**Seen on the way, not one of the questions:** short holds are not the Slicker's own. On Erosion (seed 1) holds under 0.3 s were
29 of 29 for the Bubble Blaster, 32 of 34 Goo Gun, 31 of 42 Freeze Ray, 33 of 46 Blast Rockets, 70 of 84 Slicker, but 58 of 426 pistol.
**Corrected by 2026-12-22-bot-short-holds.md:** most of these are spawns (a life starts with its last gun in hand and the bot takes the pistol), not a change of mind; the rest follow the distance.

## 2. Heart Taser: why it is carried and never held

- `weaponScore` can't pick it. Its desirability is 0 and its band is 0-0 m, so its score is -0.03 at 1 m, -0.24 at 8 m and -0.60
  from 25 m; the pistol's is 0.71-1.02 out to 25 m, and even the knife's stays above it at every distance.
- Nothing in the bot brain knows about healing with a weapon: the choice looks at the enemy and the distance, never at a teammate.
- In the matches: carried 186 bot-seconds, held 0. A teammate at 75% health or less was in sight within 25 m for 59 of them (11 with no enemy within 30 m).

## 3. Enemy only, hurt teammate only, both

One Normal bot, open yard, 12 s, seeds 1-8, enemy 14 m off, teammate 8 m off held at 40 health.

| It carries | Scene | Taser in hand | Taser rounds | Heals |
|---|---|---|---|---|
| Taser, pistol, knife (either in hand at the start) | enemy only / hurt teammate only / both | 0% / 0% / 0% | 0 / 0 / 0 | 0 / 0 / 0 |
| Taser, knife (either at the start) | the same three | 0% / 0% / 0% | 0 / 0 / 0 | 0 / 0 / 0 |
| Taser alone | enemy only | 100% | 120, all at the enemy | 0 |
| Taser alone | hurt teammate only | 100% | **0** | **0** |
| Taser alone | both | 100% | 121 at the enemy | 3 by chance (75 health) |

A hurt teammate changes nothing: started with the Taser in hand, the bot puts it away; with nothing else, it shoots the
enemy, which it can't hurt, and never aims at the teammate.

## Recommendation

1. **Oil Slicker: no score change.** It lights what it lays and does about a pistol's work. Ranking it lower would take
   away a play that works to save holds that are mostly over in a blink.
2. **Heart Taser: leave it unless bots should heal,** which is a new behaviour and the owner's call: a rule of its own (a hurt
   teammate in sight within 25 m, no enemy near), not a score. The chance is small: 59 bot-seconds in 21 matches.
3. The quick swapping of special guns was looked into since (2026-12-22-bot-short-holds.md): leave it.
Ring-outs, support items and Mixed's rolls are untouched, and BOT-INV-CAP stays parked. The Arena Disc wasn't counted here (it never came up in the 2026-12-21 sample).
