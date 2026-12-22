# CQ01-PROJ-SHOT: who listens to `shot`, and what one more event a discharge would do (2026-12-22, lane B weapons)

Read only; nothing built. Code read on main 20dff45d2 (4269f4c93 differs from it by one line under `packages/`).
Probes: `proto/veh-pred`, `docs/core-feel/2026-12-22-proj-shot/`. "Run" = I ran it; "read" = from the code only.

**The event meant:** `{ e:'shot', s, w, from, to: [], hit: [], q }`, once a discharge after the pellet loop (match.ts 4845).
The same shape already goes out for every Repulsion Cannon blast (match.ts 4809).

## The answer

**No doubles found. But it is not only a motion cue: it switches on things that are missing today.** For the main trigger of all 26 hand
weapons that launch a projectile, today:
- **other players hear no firing sound and see no muzzle flash** (nothing but the `shot` event makes either);
- **bots don't hear it**, and firing **doesn't give away** someone in Phantom or in a bush.

One event turns all of that on together. The motion, sound and flash look like plain gaps; **bots' hearing and the reveal change
how matches play**, so that part is the owner's call.

## In the match (packages/shared)

| Listener | Line | One more event | How known |
|---|---|---|---|
| Bots' hearing (`noises`) | match.ts 3703 | **New: gameplay.** 0 heard today, one a discharge with it. Range by the gun's class: explosives 72 m, Crossbow, bows, Flak and Frost Bore 59, Plasma, Blaster X-42 and Arena Disc 45, Nailgun and Flechette 41, specials 36 | run, 26 guns |
| Giving away Phantom and a bush (`lastShot`) | 3704; read at 2989, 4995 | **New: gameplay.** Never set today by these guns; with it, set as for any other gun | run |
| Bots under fire (`shotAt`) | 3706-3712 | Nothing: needs a `to` | read |
| Awards' accuracy | awards.ts 69; match.ts 2893 | Nothing: projectile guns are left out, and `to` is empty | run |
| Classes, objectives, modes | classes.ts 319, match.ts 9917 | Nothing: other events only | read |

## On the page (packages/client)

| Listener | Line | One more event | How known |
|---|---|---|---|
| Firing sound, others' | sessionAudio.ts 647-648 | **New, right:** one sound, each gun's own. Not doubled | run, all 26 |
| Firing sound, your own and a second seat's | 641-650 | Nothing: `local()` skips them; already played by prediction | run (own), read (seat) |
| Fly-by, impact and hit sounds | 653-690 | Nothing: `to` and `hit` are empty. `land` and `explode` keep making theirs | run |
| Muzzle flash, others' | session.ts 3656, view.ts 3448 | **New, right for 22 guns. Wrong for 4:** Crossbow, Scorpio Carbine, Harpoon Bolter and Heart Taser are set to "no flash", but `remoteFlash` falls back to the plain star and its light | read; the four checked by run |
| Muzzle flash, a second seat's | 3656 (`!seated`) | Nothing: already flashed by prediction | read |
| Firing motion, others' and player 2's | 3652 | **New, right:** once each, within the usual distance | read |
| Firing motion, **player 1's own** | 3649 (`mine`) | **Nothing: still missing.** Their own event is skipped; R1's rule (view.ts 4216) leaves projectile main triggers out on purpose. It must be widened in the same change | read |
| Own-round record (bullet holes) | ownRounds.ts 119 | Nothing: no rounds to settle | read |
| Tracers, blood, flinch, push, hit marker, damage direction | session.ts 3593-3650, seatPlayer.ts 568 | Nothing: they go by `to` and `hit` | read |
| Armour break; career accuracy | armorBreak.ts 24; careerTally.ts 65 | Nothing: no `ar`; projectile guns left out | read |
| Dual-wield flash turns | pairView.ts 156 | Nothing: no `off` | read |
| Late snapshots after a stall | snapshotMerge.ts 22 | Right **with `q`:** kept, shown to nobody. Without `q` it is dropped, as the second trigger's is; no visible difference | read |
| Death recap, performance recorder | deathRecap.ts, perfRecorder.ts | Nothing: neither reads `shot`. The game has no match replay | read |

## Remote pages, old and new

| Case | What happens |
|---|---|
| Guest on an **older page**, new host | The same as the page column above: the event isn't new, only sent more often, and an empty `to` is what a Repulsion blast already sends. They would get the sound, flash and motion, **and the four wrong flashes until they update** |
| New page, **older host** | No event: as today |
| Protocol number | No change needed. A different number is refused at the door (matchHost.ts 925), so raising it would lock older pages out for nothing |
| Size | 77-91 bytes of JSON a discharge to each player. The fastest gun, the Nailgun (12 a second), is about 1 KB a second for each one firing |
| Dedicated servers | They run the same shared match, so they send it once updated |

## Our own measuring tools

| Tool | Line | One more event |
|---|---|---|
| Bot accuracy by weapon | botMeasures.ts 69 | **Misleading:** launchers appear with shots and 0 hits. Leave them out |
| Bot feel (accuracy by distance) | tools/bots/feel.ts 179 | **Misleading:** the same |
| Rounds from a vantage spot | bot-report.ts 708 | Goes up: right, but not comparable with older reports |
| Bench accuracy by skill | bench.ts 220 | Nothing: counts `hit` entries |
| Mode contacts; Group 1 shots | modes.ts 157; group1.ts 41 | Right: launcher fire is counted for the first time |
| Net lab; the friendly-fire flow | netLab.ts 666; e2e/run.mjs 15226 | Nothing: no `to`; hitscan only |

## If it is built

Same path, so decided with it: the Tank's cannon, the Speeder's blasters and the mounted rockets fire through the same code and would get
the sound, bots' hearing and a shooting motion on a seated player. I didn't check how those look.

1. **The scope is the choice:**
   - **A. One full `shot` event (recommended).** Launchers behave like every other gun, as their own second triggers already do. It changes bots and
     Phantom, so: the owner's yes, and a bot scorecard before and after.
   - **B. The same event, with bots' hearing and the reveal left out in the match.** Motion, sound and flash only; no gameplay change. A good first step if A has to wait.
   - **C. A new event for the motion alone.** Smallest effect, but launchers stay silent and older pages ignore it.
2. In the same change, for A or B: player 1's own motion (R1's rule), "no flash" honoured for the four guns, and the two accuracy tools.
3. Failing tests first: one event a discharge for all 26 (pellet guns too), one sound for others and none for the shooter, no flash on the four.
4. Reduce flashing: these flashes are new for onlookers, the fast ones at 8-12 shots a second (Nailgun, Blaster X-42, Plasma), so they need a moment in the
   flicker check. None was measured here.

Not tested: a real browser with two players. The sound was run in the page's own sound code with a stand-in speaker, the match rows in the real match.
