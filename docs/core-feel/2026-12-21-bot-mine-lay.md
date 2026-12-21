# BOT-MINE-LAY and BOT-GUN-CHOICE: measurements (2026-12-21)

Lane B weapons session. Lead's order 18:23 UTC: measurement only, for GPT's review. No fix branch and no check.

**The result.** A simple rule for bots laying Proximity Mines adds kills by mine. With it, 6 bot-scorecard limits break. Without it, every limit holds. The whole cost comes from one existing rule: a bot stops in front of any armed Proximity Mine (its own side's included) and waits until the mine is gone. With that stop lifted, every limit holds again with the lay rule on. Any lay rule therefore waits on how bots deal with a mine in their way.

## Method

- Code: `proto/bot-mine-lay` (never merges), cut from main 180c00e28:
  - 8680999fa: the prototype in brain.ts, `considerMine` beside `considerInverter`, switched on by `BOT_MINE_LAY=1`.
  - df0283c88: the `BOT_MINE_NOHAZ=1` toggle and the gun-choice counter.
- The lay rule:
  - A bot carrying Proximity Mines lays one when the same enemy has been closing on it for under a second, at 8–16 m.
  - It must not be mounted and must be within 1.2 m of the enemy's height.
  - Chance 0.35 + tactical × 0.5.
  - It needs an escape step: 3 m clear at knee height, straight back or ±45°.
  - The mine goes 4.5 m toward the enemy, and only if the blast reach misses the bot itself, no teammate is within the splash radius and none of its own mines lies within 3 m.
- Matches: bot-only, Normal bots, each map's team sizes and weapon set. riot_junction, runway_nine and iron_tide (Military set, where mines spawn) in tdm, ctf and koth (iron_tide has no koth). Seeds 1 and 2, 180 s each: 16 matches per arm.
- Runs went one at a time in sequence (core-feel's OOM).
- Tools:
  - `packages/server/src/tools/mine-lay.ts` (proto) counts the lays.
  - `bot-report.ts` (main's tool) gives the scorecard and judges it against `bot-limits.json` (15 measures).
- Rows: `2026-12-21-bot-mine-lay/` (with.json, without.json, both scorecard comparisons, gun-choice.json).

## Mines laid (mine-lay.ts, 16 matches each)

| | With the lay rule | Without |
|---|---|---|
| Mines laid | 273 | 0 |
| Kills by mine (kill events, `core.mine`) | 36 (2.2% of 1614 deaths) | 0 |
| Enemies hurt | 87 | 0 |
| Wasted: never hurt an enemy | 204 (75%) | — |
| …of which still down when the match ended | 78 | — |
| Self-blasts (the layer hurt) | 6 | — |
| Team-blasts (a teammate hurt) | 0 | — |
| Layer alive 5 s after laying | 227 (83%) | — |
| Layer dead within 5 s | 37 (14%) | — |
| Bots carrying mines (mean) | 6.2 | 7.8 |
| All deaths | 1614 | 1981 (−19%) |

## Bot scorecard: limits (bot-report --judge, 15 measures)

- **Without the rule: every limit held.**
- **With the rule: 6 limits broken:**
  - Frozen: 4.94% (limit 2.00%), all modes together.
  - CTF:
    - Idle out of a fight: 19.73% (limit 8.00%).
    - 10 s+ idle spells a match: 24.5 (limit 2.5).
    - Captures a match: 0.33 (limit 0.45).
  - KOTH idle out of a fight: 20.23% (limit 8.00%).
  - TDM idle out of a fight: 15.08% (limit 10.00%).

Time out of a fight, per map (idle out of a fight %, then 10 s+ idle spells a match, then kills a minute; without → with):

| Map (mode) | Idle out of a fight % | 10 s+ idle spells | Kills/min |
|---|---|---|---|
| riot_junction (tdm) | 6.3 → 12.7 | 2.0 → 18.0 | 42.2 → 34.5 |
| runway_nine (tdm) | 6.4 → 15.7 | 0.0 → 9.5 | 32.8 → 27.3 |
| iron_tide (tdm) | 10.5 → 17.7 | 4.0 → 18.0 | 9.0 → 10.2 |
| riot_junction (ctf) | 2.4 → 22.2 | 0.5 → 37.5 | 56.7 → 40.0 |
| runway_nine (ctf) | 2.0 → 12.6 | 0.0 → 12.0 | 41.5 → 38.0 |
| iron_tide (ctf) | 4.0 → 22.1 | 1.0 → 24.0 | 26.8 → 20.0 |
| riot_junction (koth) | 3.1 → 13.4 | 0.0 → 28.0 | 73.8 → 67.0 |
| runway_nine (koth) | 4.6 → 30.9 | 1.0 → 39.5 | 47.3 → 32.0 |
| All | 4.9 → 18.1 | 1.1 → 23.3 | 41.3 → 33.6 |

Between fights: 10.6 → 12.3 s. Engagement distance: 16.1 → 17.9 m.

## The cause: the hazard stop

- bot-report gives the idle reason. "hazard" rose from about 0.1% of alive time to 6–31% per match. Without the rule it is near zero.
- The idle spells of 10 s+ are almost all hazard; the longest lasted 81 s.
- The mechanism, in main's code:
  - `Match.armedMines()` (sim/match.ts) puts every armed Proximity Mine, of either side, into every bot's `hazards` as a box of its trigger reach (lane B's lead, 2026-12-17).
  - In `BotBrain` (bots/brain.ts), `hazardAhead` then clears the bot's move (`moveYaw = null`, doing `hazard`).
  - Only a Gravity Inverter is ever popped (`m.lifts`). A Proximity Mine in the way just stops the bot until the mine goes.
  - Three quarters of the laid mines never go off, so lanes stay blocked, often until the match ends.
- **The variant isolates it.** `BOT_MINE_NOHAZ=1` keeps the lay rule and leaves Proximity Mines out of the bots' hazards. Same maps and seeds:
  - Every limit held: idle out of a fight 4.9 → 5.2%, frozen 0.8 → 0.9%, 10 s+ idle spells 1.1 → 1.0 a match, kills 41.3 → 42.0 a minute.
  - Kills by mine rose to 98 of 1996, because bots now walk onto enemy mines.
  - That variant is not a proposal. It shows the lay rule itself doesn't idle bots; the wait in front of a mine does.

## Recommendation (for GPT's review)

Not landing the lay rule as built. In order:

1. **First, how bots deal with a Proximity Mine in their way**, a change in the bot brain and sim views only (the weapon data untouched):
   - **A teammate's mine:** walk round its reach, or wait at most a few seconds and then pass. A teammate's mine doesn't go off for its own side, and team-blasts were 0.
   - **An enemy's mine:** shoot it from outside its 4 m blast if it can be shot. The Inverter's pop plan (`popPlan`) already does this for Inverters, and the shootable-mines work made Proximity Mines shootable. Otherwise route round it.
   - The failing test first: a bot with a teammate's armed mine on its path reaches its goal within N seconds.
   - Measured with the whole scorecard on main. Human-laid mines already cause the same stop today, just rarely.
2. **Then the lay rule, re-measured on top**, with every limit held. Lays could also be capped per side (for example 2 standing) so mines don't pile up: 78 were still down at the end of the 16 matches.

Alternatives:

- **B. The lay rule now, with a bot-mine expiry** (bot-laid mines go after about 20 s). This touches the weapon's rules for bots only, which would be a gameplay call (owner). It limits the blockage but doesn't fix the stop for human-laid mines.
- **C. Bots don't lay Proximity Mines** (as now). Nothing breaks. Bots keep carrying mines they never use: 7.8 bots on average carry them in these matches. Humans' mines still stop bots in their tracks.
- **D. Lay only in objective spots** (a flag room or the hill's edge), and only by a defender. Fewer, better-placed mines, but it still needs step 1 for the bots that meet them.

## BOT-GUN-CHOICE: no-damage weapons in a bot's hands

- **Question:** how often does a bot hold a weapon with no damage of its own while a damaging one with rounds is in its inventory?
- **Method:**
  - `gun-choice.ts` (proto) samples every 0.5 s for each living bot: the held weapon, and every weapon carried.
  - A weapon counts as no-damage when it has no hit, impact or splash damage and no hurting zone. That covers the Oil Slicker, Arena Disc, Heart Taser, Medkit, Medi-Beam, Grapple and Builder.
  - "Near" means an enemy alive within 30 m.
  - Maps: the 7 whose weapon set hands out a random gun at every life (Chaos: cinder_foundry, erosion, flatpack_depot, pantry_raid; Mixed bag: grand_marquee, neon_galleria, primeval_park). Standard and Military maps hand out none of these weapons.
  - Each map's first mode, seeds 1–3, 120 s each.

| Map (mode) | Weapon | Carried (bot-s) | Held (bot-s) | Held with a damaging gun on hand | …enemy within 30 m | Share of alive bot time | Held / carried |
|---|---|---|---|---|---|---|---|
| flatpack_depot (tdm) | Oil Slicker | 1190 | 371 | 371 | 220.5 | 5.4% | 31% |
| cinder_foundry (dm) | Oil Slicker | 607 | 193 | 193 | 192 | 3.7% | 32% |
| pantry_raid (tdm) | Oil Slicker | 601.5 | 99 | 99 | 59 | 2.4% | 16% |
| erosion (dm) | Oil Slicker | 445 | 65.5 | 65.5 | 65.5 | 1.7% | 15% |
| grand_marquee (tdm) | Oil Slicker | 42.5 | 20 | 20 | 16 | 0.4% | 47% |
| neon_galleria (tdm) | Oil Slicker | 28 | 17.5 | 17.5 | 11.5 | 0.3% | 62% |
| primeval_park (coop) | Oil Slicker | 120 | 2 | 2 | 0 | 0.0% | 2% |
| flatpack_depot, cinder_foundry, pantry_raid | Heart Taser | 142.5, 14, 10.5 | 0 | 0 | 0 | 0% | 0% |

- **The Oil Slicker is the only no-damage weapon bots hold.** Whenever they hold it, a damaging gun is on hand (the set's knife and pistol at least). On the Chaos maps it is in their hands 1.7–5.4% of alive time, mostly with an enemy within 30 m.
- The Heart Taser is carried but never held. The Arena Disc, Medkit, Medi-Beam, Grapple and Builder never came up in these sets.
- The Oil Slicker's puddles are its point; its second trigger, the igniter, sets them alight (docs/core-feel/2026-12-21-bot-guns.md). So holding it is not always wrong. What these numbers can't show is whether the bot then lights the oil or just lays puddles.
- **Recommendation for GPT:**
  - The size is small (≤5.4% of alive time, on Chaos maps only).
  - If it is worth a change: weaponScore ranks the Oil Slicker by its oil-plus-fire value. Below the bot's damaging gun when an enemy is in reach and no puddle of its own is near the enemy; above it only to lay oil in front of a chaser.
  - Measure ignitions per Oil Slicker hold first (this counter can be extended) before any change.
