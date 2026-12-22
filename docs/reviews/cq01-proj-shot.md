# CQ01-PROJ-SHOT, Option A: independent gameplay and QA review

- **Status: Complete** · 2026-12-22 23:05 UTC · topic `cq01-proj-shot`
- **Asked for in:** [MASTER.md at `613d8862a`](https://github.com/Dsoto1/splitters/blob/613d8862a35779304dfc18c263ceecbc11f0cf63/docs/audits/gpt/MASTER.md), "Parallel Claude reviews" and "CQ01 actions and projectile fire".
- **Kind of work:** source reading and analysis of existing match data. No code changed; no game, test, build, CI, capture or bot match run. Lane B's weapons session owns the implementation and every run.
- **Labels:** *Observed* = read at the pinned commit or computed from existing data. *By code* = follows from the source but not seen running. *Proposed* = my recommendation.

## Verdict

Option A is sound: one full `shot` event per primary discharge. I found no doubled animation, sound or flash by code, which agrees with lane B's listener study. The build needs the five scope additions under "Risks" 1 to 5, and the "before" scorecard must be played fresh.

## Reviewed revisions

| What | Revision |
|---|---|
| main (all source links below) | [`1b88e1e70`](https://github.com/Dsoto1/splitters/commit/1b88e1e70dba56852541ff31c53ba831f4a0d104) |
| Lane B's notes | [`7880c5159`](https://github.com/Dsoto1/splitters/commit/7880c5159f761b6bd3bfa37405944f943fcea777) |
| CQ01-P1-ACTIONS, `wip/fix-p1-actions` | [`ecbf78cf0`](https://github.com/Dsoto1/splitters/commit/ecbf78cf0c1feafc0c9edc6299cd4d1c1c04b07f) |
| BOT-MINE-NAV, `wip/bot-mine-nav-cand` | [`ce9937f82`](https://github.com/Dsoto1/splitters/commit/ce9937f822de0eacac87de1ff0e5f85ca480a566) |
| SPAWN-DOUBLE, `wip/fix-spawn-double` | [`5debe69fa`](https://github.com/Dsoto1/splitters/commit/5debe69fa6d6b1399c52506a482eee69af2469f5) |
| DIAGONAL-STOP, `wip/fix-diagonal-stop` | [`def7bb005`](https://github.com/Dsoto1/splitters/commit/def7bb0058ad89b2fe5787b6ca57e61be4bca832) |
| Match rows analysed (`proto/scorecard-4032b904c`) | [`c1b6415cc`](https://github.com/Dsoto1/splitters/commit/c1b6415ccc941331f467c268cd74b35fee1f0676) |

Lane B's studies: [listeners](https://github.com/Dsoto1/splitters/blob/7880c5159f761b6bd3bfa37405944f943fcea777/docs/core-feel/2026-12-22-proj-shot-listeners.md), [projectile findings](https://github.com/Dsoto1/splitters/blob/7880c5159f761b6bd3bfa37405944f943fcea777/docs/core-feel/2026-12-22-cq01-projectile.md), [scorecard](https://github.com/Dsoto1/splitters/blob/7880c5159f761b6bd3bfa37405944f943fcea777/docs/core-feel/2026-12-22-scorecard.md), [mines](https://github.com/Dsoto1/splitters/blob/7880c5159f761b6bd3bfa37405944f943fcea777/docs/core-feel/2026-12-22-bot-mine-nav.md).

My first pass read main `8db5f91c5`. Since then LANE-A-NEXT-3 landed. The client, match, bot and measuring files this review relies on are unchanged, apart from two client networking files that don't affect it.

## Risks, in priority order

1. **Arena Disc would be missed (observed).** `fireNow` returns through `throwDisc` before the pellet loop ([match.ts:4844](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/src/sim/match.ts#L4844-L4847); the existing second-trigger event is at [match.ts:4850](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/src/sim/match.ts#L4850)). An event placed only after the loop covers 25 of 26 guns.
   - *Proposed:* emit on both exits, once per discharge even when a disc power throws several.
   - Keep it out of `launch()` and `spawnProjectile()`, which grenades, cluster pieces and airstrike bombs also use.

2. **The scorecard barely tests the reveal, and some guns not at all (observed).**
   - Phantom is placed on 1 of 90 maps, `test_coverage`, which the suite skips. The 368 matches say nothing about Phantom.
   - Bushes that hide players are on 32 of the suite's 75 maps (148 of 368 matches).
   - Arena Disc, Harpoon Bolter and Heart Taser have no kills in the rows. Six more guns have six or fewer.
   - *Proposed:* focused tests for concealment, and a separate weapon-exposure set.

3. **The no-flash fault is wider than reported (by code).** Crossbow, Scorpio Carbine, Harpoon Bolter and Heart Taser set `muzzle.effect: none`, so `muzzleEffectFor` returns null ([fxMap.ts:57](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/game/fxMap.ts#L57-L64)).
   - `remoteFlash` then falls back to the star flash ([view.ts:3449](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/game/view.ts#L3449-L3500)).
   - The shooter's own view does the same in `kick` ([view.ts:4286](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/game/view.ts#L4286-L4287)).
   - The muzzle light fires on both paths too. *Proposed:* fix all of them together.

4. **More vehicles and NPCs are affected than the notes list (observed).**
   - `speeder_guns` is also on the Gunship and Skyfighter; `mount_rockets` is on the Hauler and the rocket turret.
   - Four NPC roles use a primary projectile gun (two Launchers, a Goo Gun and a Plasma Rifle). They would newly be heard and seen firing, which affects Story encounters.
   - *By code:* a seated shooter's flash is placed at the hand gun's muzzle, not the vehicle's cannon.

5. **Excluding the 26 guns by weapon ID won't fully fix accuracy (observed).**
   - Launched second triggers already count as misses: the Rifle's grenade, Freeze Ray, Spear and Oil Slicker (151 shots and no hits for Oil Slicker in the rows).
   - *Proposed:* exclude by the trigger that fired, in [botMeasures.ts:69](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/server/src/tools/botMeasures.ts#L69-L81) and every other reader.
   - `shot` also feeds weapon-use spread and rounds from vantage spots ([bot-report.ts:708](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/server/src/tools/bot-report.ts#L708-L711)), reaction and burst timings ([feel.ts:166](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/tools/bots/feel.ts#L166)) and contacts ([modes.ts:157](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/tools/bots/modes.ts#L157)).
   - Any fix under `packages/server` falls under the hub rule and needs the owner's go to land.

6. **Your own bullet holes can flicker online (by code).** The listener study says a launcher's own rounds have nothing to settle. But an event carrying `q` can claim another gun's unanswered shot within 30 ticks ([ownRounds.ts:119](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/game/ownRounds.ts#L119)).
   - Example: fire the Nailgun, swap to the Pistol and fire, at roughly 150 ms of delay or more. The hole vanishes, then is redrawn.
   - *Proposed:* skip this settling for launcher primaries.

7. **Tank cannon loudness (observed).** It has no category, so bots would hear it at 45 m, against 72 m for a hand rocket launcher. Its blast is already heard at 60 m. *Proposed:* report it, don't tune it in this change.

8. **RECOIL-SWAP (observed).** The body's kick is sized by the gun in hand, inside lane A's [characterAnimator.ts:1613](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/client/src/game/characterAnimator.ts#L1613-L1617). Lane B can suppress a kick on the wrong gun in its own code; anything more needs lane A.

9. **Crowded fights (observed).** The bots' noise list keeps the latest 48 entries ([match.ts:3727](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/packages/shared/src/sim/match.ts#L3727)). Four Nailguns make 48 a second and push out older sounds.

**P1-ACTIONS dependency (observed).** At `ecbf78cf0`, `kick` still leaves out a launcher's own round on purpose, and `avatarAction` now skips a body nobody can see. PROJ-SHOT should extend that condition and leave the grapple out.

## Per-weapon expectations

For every row, *proposed*:
- One `shot` with empty `to` and `hit`, with `q` for people and no `alt`.
- One firing motion per event for player one, player two and observers in range.
- One sound for others, and none added for local shooters.
- Bots hear it. It ends bush cover for 2 s and Phantom for 1 s.
- No accuracy shot counted. Recoil stays at 1×.

"Kills / matches" is from the 368 rows on `4032b904c`. Ranges are 45 m times the gun's loudness, before attachments. Rates come from the weapon files at 60 ticks a second.

| Weapon | Projectiles per event | Events/s | Bots hear (m) | Flash for others | Kills / matches |
|---|---|---|---|---|---|
| Launcher | 1 | 1.1 | 72 | yes | 62 / 29 |
| Rockets | 1 | 1.7 | 72 | yes | 260 / 89 |
| Blast Rockets | 1 | 1.3 | 72 | yes | 58 / 22 |
| HEAT RPG | 1 | 1.3 | 72 | yes | 43 / 23 |
| Guided | 1 | 0.8 | 72 | yes | 14 / 7 |
| Disc Launcher | 1 | 1.2 | 72 | yes | 10 / 9 |
| Swarm | 4 | 0.9 | 72 | yes, once | 248 / 22 |
| Bamboo Rockets | 4 | 1.7 | 72 | yes, once | 2 / 2 |
| Flak | 7 | 1.2 | 59 | yes, once | 13 / 9 |
| Frost Bore | 6 | 1.3 | 59 | yes, once | 1 / 1 |
| Crossbow | 1 | 1.5 | 59 | **none** | 75 / 14 |
| Scorpio Carbine | 1 | 2.7 | 59 | **none** | 12 / 7 |
| Harpoon Bolter | 1 | 2 | 59 | **none** | 0 / 0 |
| Plasma (main) | 1 | 8.6 | 45 | yes, rapid | 2,327 / 77 |
| Blaster X-42 | 1 | 10 | 45 | yes, rapid | 137 / 39 |
| Arena Disc | 1, or several with a disc power | 3 | 45 | yes | 0 / 0 |
| Nailgun | 1 | 12 | 41 | yes, rapid | 146 / 26 |
| Flechette Launcher | 3 | 5 | 41 | yes, once | 74 / 17 |
| Stormvolt | 1 per bolt, 3 per pull | 15 in a burst, about 8 average | 36 | yes, rapid | 57 / 7 |
| Goo Gun | 1 | 5 | 36 | yes | 6 / 4 |
| Oil Slicker (main) | 1 | 6 | 36 | yes | 47 / 17 |
| Hornet | 1 | 5 | 36 | yes | 2 / 2 |
| Bubble Blaster | 1 | 2.7 | 36 | yes | 3 / 2 |
| Flare Gun | 1 | 1.5 | 36 | yes | 5 / 3 |
| Singularity | 1 | 0.7 | 36 | yes | 17 / 6 |
| Heart Taser | 1 | 2 | 36 | **none** | 0 / 0 |

**Second triggers keep exactly one `alt` event:** Plasma, Oil Slicker, Rifle, Freeze Ray and Spear.

**Mounted guns get one event each, heard at 45 m:** Tank cannon (0.75/s), `speeder_guns` (8.6/s), `mount_rockets` (1.3/s).

## Is the 368-match baseline valid?

I compared match fingerprints with lane B's method: a hash of each row without its timing fields.

| Set | Status | Evidence |
|---|---|---|
| `4032b904c` | **Invalid** | 364 of 368 rows differ from main `d9a44c17c` |
| `d9a44c17c` | **Valid for today's main** | `ce9937f82` matches it 368 of 368, and main differs from `ce9937f82` in shared source, maps, content, server and bot tools only by the mine rules. No full set was played on `1b88e1e70` itself. |
| After BOT-MINE-NAV lands | **Expected to stay valid** | Same 368 of 368. Confirm that the landed game code is `ce9937f82`'s. |
| After SPAWN-DOUBLE and DIAGONAL-STOP | **Not proven: play it again** | They change where players start (`match.ts`, `spawns.ts`) and how they move (`physics.ts`). |
| After AS-B4-DEAL | **Invalid: play it again** | It changes how `bot-report` deals bots to teams. Built, waiting on the hub go; its own claim says every team number changes. |

*Proposed:* play a fresh baseline after the prerequisites land. Lane B already plans one. Play it again whenever any of these change before the candidate:
- shared match, bot, navigation, physics or mode code
- maps, weapon or pickup content
- the measuring tools, seeds, duration, player counts or weapon sets

Never let AS-B4-DEAL, DED-FILL-CHURN (also in `match.ts`) or any other match change land between the two arms. Use the same measuring tools for both.

## Before-and-after protocol (proposed)

**Fixed inputs.** M is main after the prerequisites land and the lead records 4/4. The candidate is M plus Option A only. Both use `--suite=all`, seeds 1 and 2, 180 s, the same shard split, and the same measuring tools including the accuracy fix. Record both SHAs.

| Arm | Build | What it must show |
|---|---|---|
| B0 | M | The baseline. Repeat about 8 matches, which must be identical. |
| T | Candidate, with hearing and reveal ignored for the new events (a measuring switch, never landed) | **368 of 368 identical** to B0 once shot-count fields are removed. Any difference is an unintended gameplay effect. |
| A | The full candidate | The real gameplay change. |
| H and R | Hearing only, reveal only | Only if A shows a regression, on the affected matches. |

**Extra check on arm A.** Count primary projectile discharges per match, vehicles and NPCs included. Every match with none must be identical to B0. In the old rows 203 of 368 had at least one hand-projectile kill, so expect many matches to change.

**Sample size.** Once a match diverges, sharing a seed no longer reduces noise. From the old rows, two seeds can resolve differences of about:

| Measure | Mean | 95% margin, 2 seeds | 95% margin, 8 seeds |
|---|---|---|---|
| CTF captures a match | 1.36 | ±0.32 | ±0.16 |
| KOTH kills a minute | 42.5 | ±1.1 | ±0.54 |
| TDM kills a minute | 24.8 | ±0.64 | ±0.32 |

These are margins on the difference between two independent arms, estimated from the spread between seeds 1 and 2 on the same map and mode.

- Add seeds 3 to 8 for CTF, KOTH and TDM on both arms.
- Add a separate Sci-fi and Chaos set to exercise more of the guns. Don't merge it into the 368.

**Decision rule:**
- **Regression:** any of the 20 limits fails, or an adverse change is over 10% with a 95% interval that excludes zero.
- **Inconclusive:** the interval still allows a 10% loss, so add seeds.
- **Expected, but report the size:** more investigating, launcher users found sooner, launcher kill share shifting.

**Telemetry or gameplay:**

| Telemetry only | Real gameplay |
|---|---|
| Rounds and hit % by weapon, use spread, rounds from vantage spots, `feel.ts` timings, contacts | Kills, deaths, captures, hill time, idle, stuck, spawn deaths, cover, time between fights |

None of the 20 limits reads shot counts, so a limit that moves reflects gameplay.

**Mines stay separate.** Report BOT-MINE-NAV on its own. Both arms contain its rules. The 368 matches contain no laid mines, so they are no evidence about mines either way.

## Acceptance checks (proposed)

1. **Events:** all 26 guns, five second triggers and three mounted guns, in open air and at the floor. Include Arena Disc with a disc power, Stormvolt's three bolts, and none for grenades, cluster pieces or airstrikes.
2. **Animation:** one motion per event in solo, both seats and both views, and for a remote observer.
3. **Sound:** one for remote listeners, none extra for either local seat.
4. **Flash:** none from the four no-flash guns on any path, light included. Look at each vehicle from outside and from its seat.
5. **Swapping:** no kick on a gun that didn't fire. Play the Nailgun-to-Pistol case at 150 and 250 ms.
6. **Concealment:** Phantom and bush, one gun per loudness class. Hidden before the shot, revealed after, hidden again at 1 s (Phantom) and 2 s (bush). A cloaked Shade stays hidden, as with any gun.
7. **Hearing:** a bot just inside and just outside each range, behind a wall, and with a teammate firing.
8. **Accuracy:** awards, career and both bot tools show no added misses. Report the old second-trigger bias separately.
9. **Reduce flashing:** a nearby onlooker facing the Nailgun, Blaster, Plasma and Stormvolt, solo and split. The existing `muzzle` moment fires the player's own machine gun ([run.mjs:21891](https://github.com/Dsoto1/splitters/blob/1b88e1e70dba56852541ff31c53ba831f4a0d104/e2e/run.mjs#L21891-L21898)), not another player's projectile gun.
10. **NPCs and load:** one Story encounter with launcher NPCs, and tick time in a crowded rapid-fire match.

## Uncertainties

- Vehicle flash placement, own-view flashes and the bullet-hole flicker are read from code, not seen.
- Noise margins come from the `4032b904c` rows. They describe spread, not today's averages; recompute them on the fresh baseline.
- Kill counts understate how often a gun is fired, because projectile discharges aren't counted today.
- I did not measure how much hearing and reveal will change bot results. That is what arm A is for.

## Outstanding decisions

- **Owner:** none new for Option A, which is approved. AS-B4-DEAL, and any accuracy fix in `packages/server`, need the usual hub go before landing.
- **Lane B:** whether AS-B4-DEAL lands before the pair or after it, but not between; and whether to adopt arm T and the extra seeds.
- **Lane A, only if needed:** a RECOIL-SWAP change inside `characterAnimator.ts`.

**Kept as decided:** recoil at 1×; camera and crosshair changes held; order CQ01-P1-ACTIONS, BOT-MINE-NAV, SPAWN-DOUBLE, the lead's 4/4 after landing, then this. Lane B's last recorded check was 3/4 (22:45 UTC), so this feature doesn't start yet.

## Handoff for the master list

> **`cq01-proj-shot` · Review complete · plan only.** Option A is sound; no doubles found by code.
>
> **Strongest finding:** Arena Disc leaves `fireNow` before the pellet loop, so the event needs both exits.
>
> **Add to scope:** the no-flash fallback in the shooter's own view; Gunship, Skyfighter, Hauler and rocket turret; four NPC roles; accuracy excluded by trigger, not weapon; no own-round settling for launcher primaries.
>
> **Baseline:** `4032b904c` is invalid (364 of 368 differ). `d9a44c17c` holds for today's main and is expected to hold through BOT-MINE-NAV. Play a fresh one after SPAWN-DOUBLE and DIAGONAL-STOP. AS-B4-DEAL also resets it.
>
> **Proof:** a telemetry-only arm must match the baseline 368 of 368, and matches with no projectile fire must be identical in the full arm. Phantom never appears in the suite, so it needs focused tests.
>
> **Limits:** vehicle flash placement, own-view flashes and the bullet-hole flicker are read from code, not seen.
>
> **Next, B weapons:** once released, write the failing event test with Arena Disc and the mounted guns first.
