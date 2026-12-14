# Core-feel pass: gun tuning (2026-12-12)

The review's G3 and G4 and decision 6a (docs/core-feel/2026-12-11-review.md), as the owner approved them. Branch
`wip/core-feel-gun-tuning`. **Not on main and not on a check branch: the owner tries it first** (how, at the end).

Only weapon numbers changed (`content/weapons/` and the tables generated from them). No sim code changed: the recoil
model's list of kicks, one value a round, could already say "taper".

## What a player should notice

- **SMGs at about 25 m.** Holding the trigger on someone 25 m away now kills in a little over a second with the
  Submachine Gun (about 18 of its 32 rounds) instead of emptying the magazine. You still have to pull down: with no
  pull at all the SMG's own climb carries the spray over the target, as it did. Up close nothing changed. From 30 m
  out a spray still doesn't work, and at 25 m the Assault Rifle is still more than twice as quick.
- **Assault Rifle and Jungle Carbine.** The first three rounds kick as before. After that each round kicks a little
  less, so over a long spray the muzzle rises less than half as far, and the pull you need gets lighter the longer
  you hold instead of staying the same. A spray held with only a light pull stays on a target much further out.
- **APC9 and Woodland SMG.** They have recoil now. Before, the muzzle came back to rest between rounds and there was
  nothing to pull down. The APC9 rises gently and evenly. The Woodland SMG's first rounds each kick harder than the
  last, then it holds its height.
- **Squad Rifle.** Five body hits to kill, not four.
- **M1 Garand.** Clearly slower: a quarter of a second between shots, was a sixth. Still three body hits.
- **Laser Blaster.** Weaker with distance: five hits within 15 m as before, seven at 25 m, seventeen from 45 m.

## How it was measured

Everything was measured by running the shared simulation headlessly. Nobody played it; what "feels" right is for the
owner to judge in the range.

- **Kill times** come from the gun report's lab (`packages/server/src/tools/gun-report.ts`), run 100 fights a cell
  where the report itself runs 6 (six fights jump about too much to tune with: the review read the SMG's 25 m cell
  as 2.0 to 2.7 s; over 100 fights the middle one is 3.4 s). A still target with 100 health and no armour, hit in the
  body; seconds from the first round to the kill, rounds fired in brackets. A fight runs on through a reload, so a
  figure past a magazine's worth includes the reload.
  - **Ideal:** every round lands where it was aimed.
  - **Real spread:** from the hip, standing, trigger held on the chest, recoil pulled down in full (the report's
    way). The figure is the middle fight of the 100.
  - **Aimed:** the same with the sights up.
- **Climb** is how far a held trigger has lifted the aim when nobody pulls down, in mrad (1 mrad is 2.5 cm at 25 m; a
  chest at 25 m is about 24 mrad tall).
- The tuning scripts were scratch copies of the lab and are not in the repo. What the numbers were tuned to do is held
  by `packages/shared/test/gunTuning.test.ts`, and `docs/gunplay-audit.json` was regenerated with the real tool.

## 1. SMG spread (G3)

| File | Field | Before | After |
|---|---|---|---|
| `content/weapons/families.json` | `families.smg.accuracy.perShot` (how much the cone grows a round) | 0.0065 | **0.005** |
| `content/weapons/families.json` | `families.smg.accuracy.max` (the widest cone) | 0.09 | **0.05** |

The cone is 6 mrad for the first six rounds, as before. From the seventh it grows 5 mrad a round (was 6.5) and stops at
50 (was 90), which it reaches on the fifteenth round (was the nineteenth).

**Guns changed:** the five SMGs with no spread numbers of their own: Submachine Gun, APC9, P90, Scorpion EVO, Woodland
SMG. **Not changed:** the Compact Carbine (its own `perShot` 0.005, `max` 0.07) and the Amarillo (0.004, 0.11); see
"Open points".

Seconds (rounds). Before → after where it moved.

**Submachine Gun** (32 rounds)

| Distance | Ideal | Real spread | Aimed |
|---|---|---|---|
| 10 m | 0.40 (7) | 0.40 (7), same | 0.40 (7), same |
| 25 m | 0.83 (13) | 3.37 (33) → **1.17 (18)** | 1.37 (21) → **0.97 (15)** |
| 50 m | 1.37 (20) | 6.83 (67) → 5.10 (59) | 6.77 (66) → 3.90 (41) |

At 25 m the kill came inside the magazine in 39 of 100 fights before and in all 100 after; half of the fights now end
between 1.03 and 1.43 s (16 to 22 rounds). 20 m is as it was (0.62 s, 10 rounds). 30 m still takes a reload from the
hip (3.72 s → 3.52 s); aimed it is 3.58 → 2.05 s (31 rounds). The Assault Rifle is 0.50 (6) at 10 m, 0.52 (6) at 25
and 30 m and 0.75 (8) at 50 m, the same with real spread: the SMG wins at 10 m and loses by more than double from 25 m.
Against an armoured target the SMG's 25 m kill still needs a reload (the report: 6.8 → 3.9 s; ideal is 26 rounds).

**APC9** (30 rounds)

| Distance | Ideal | Real spread | Aimed |
|---|---|---|---|
| 10 m | 0.50 (7) | 0.50 (7), same | 0.50 (7), same |
| 25 m | 0.95 (12) | 2.20 (27) → **1.37 (17)** | 1.28 (16) → **1.12 (14)** |
| 50 m | 1.52 (18) | 7.58 (63) → 4.63 (42) | 5.00 (46) → 4.30 (38) |

Inside the magazine at 25 m: 64 → 98 of 100 fights.

**P90** (50 rounds)

| Distance | Ideal | Real spread | Aimed |
|---|---|---|---|
| 10 m | 0.47 (8) | 0.47 (8), same | 0.47 (8), same |
| 25 m | 0.97 (15) | 4.87 (51) → **1.63 (25)** | 2.30 (35) → **1.30 (20)** |
| 50 m | 1.50 (22) | no kill in 8 s → 7.33 (88) | no kill in 8 s → 5.40 (59) |

Inside the magazine at 25 m: 47 → 100 of 100 fights.

**Scorpion EVO** (30 rounds)

| Distance | Ideal | Real spread | Aimed |
|---|---|---|---|
| 10 m | 0.47 (8) | 0.47 (8), same | 0.47 (8), same |
| 25 m | 0.90 (14) | 3.30 (32) → **1.43 (22)** | 1.77 (27) → **1.17 (18)** |
| 50 m | 1.43 (21) | 6.70 (65) → 6.50 (62) | 6.57 (63) → 4.03 (43) |

Inside the magazine at 25 m: 26 → 94 of 100 fights.

**Woodland SMG** (25 rounds)

| Distance | Ideal | Real spread | Aimed |
|---|---|---|---|
| 10 m | 0.47 (5) | 0.47 (5), same | 0.47 (5), same |
| 25 m | 0.97 (9) | 0.97 (9), same | 0.97 (9), same |
| 30 m | 1.33 (12) | 4.37 (26) → **2.03 (18)** | 2.03 (18) → **1.45 (13)** |
| 50 m | 1.50 (13) | 5.00 (31) → 4.77 (29) | 4.77 (29) → 4.65 (28) |

It hits harder and fires slower, so 25 m never needed the spray; its change shows at 30 m (inside the magazine: 31 →
81 of 100 fights).

**With less than a full pull-down** (Submachine Gun, 25 m, from the hip; 40 to 60 fights a cell):

| Pull-down each tick | Before | After |
|---|---|---|
| all of the recoil (the report's way) | 3.37 (33) | 1.17 (18) |
| half of what is left (about a Normal bot) | 3.37 (33) | 1.30 (20) |
| a quarter | 3.37 (33) | 1.17 (18) |
| a tenth | 3.43 (34) | 1.63 (25) |
| none | 3.70 (38) | 3.70 (38) |

The SMG's own climb (61 mrad after 10 rounds, 303 over the magazine) was not part of this work. With no pull at all it
lifts a spray over the target from 20 m out, before and after.

**Tried and dropped:**

- The review's start, `max` 0.05 and `perShot` 0.004: 1.0 s and 15 to 16 rounds at 25 m. The fast edge of the 1.0 to
  1.4 s aim, a quarter of the fights within a round of ideal, and the eleventh round's cone falls under five times
  the steady one, which the benchmark test holds as the SMG's character.
- `perShot` 0.0045 (with `max` 0.05): 1.17 s and 18 rounds, the same as 0.005 within the noise. 0.005 was kept
  because it is the smallest growth whose eleventh round's cone (31 mrad) stays over five times the steady one
  (30), which the benchmark test holds as the SMG's character; 0.0045 gives 28.5.
- `max` 0.025 to 0.04: 0.83 to 1.03 s at 25 m (at or near the ideal) and kills inside the magazine at 30 m in 1.3 to
  2.1 s. That crowds the Assault Rifle's distance.
- `max` 0.06 and 0.07 with `perShot` 0.005: 1.30 s with 92 of 100 inside the magazine, and 1.50 s with 83.

## 2. Climb (G4)

| File | Field | Before | After |
|---|---|---|---|
| `content/weapons/families.json` | `families.rifle.kick.pitch` (kick a round, rad; the last repeats) | `[0.01, 0.0085]` | `[0.01, 0.0085, 0.0085, 0.007, 0.006, 0.005, 0.0045, 0.004, 0.0035, 0.003]` |
| `content/weapons/squad_rifle.json` | `kick.pitch` | (the family's) | `[0.01, 0.0085]` (the old family pattern, kept as its own) |
| `content/weapons/apc9.json` | `kick.pitch` | (the family's) | `[0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.0025, 0.0025, 0.002, 0.002, 0.0015, 0.0015, 0.001]` |
| `content/weapons/apc9.json` | `kick.delay` (ticks before the aim starts to settle) | 3 (the family's) | 4 |
| `content/weapons/woodland_smg.json` | `kick.delay` | 3 (the family's) | 5 |

**The model could already do it.** A kick's `pitch` is a list with one value a round, the last one repeating. The
rifle's list was two values long, so every round after the first kicked 8.5 mrad for ever. A longer list that steps
down is a taper. **No shared sim code was changed**, so client prediction and the server are untouched.

**Climb with nobody pulling down, mrad** (before → after; read right after the round, as the report reads it):

| Gun | After 10 rounds | After 30 rounds | Over a magazine |
|---|---|---|---|
| Assault Rifle (30) | 86 → **60** | 257 → **120** | 257 → **120** |
| Jungle Carbine (20) | 86 → **60** | – | 171 → **90** |
| APC9 (30) | 3 → **27** | 3 → **48** | 3 → **48** |
| Woodland SMG (25) | 9 → **42** | – | 9 → **48** |
| Squad Rifle (20), unchanged | 42 | – | 54 |
| Burst Rifle, unchanged | 27 a burst | | |
| Submachine Gun (32), unchanged | 61 | 281 | 303 |

- **Assault Rifle.** Rounds kick 10, 8.5, 8.5, 7, 6, 5, 4.5, 4, 3.5 and then 3 mrad each. The first three are the old
  ones, so a tap and the Burst Rifle's burst are exactly as they were. It tapers; it does not go flat: 60 by round 10
  and 120 by round 30 leaves 3 mrad a round to the end of the magazine. The Jungle Carbine shares the pattern.
- **Squad Rifle.** It fires slowly enough to settle a little between rounds, so it already levelled off. On the new
  taper its recoil would sink back down while firing (21 mrad at round 10), so it keeps the old pattern as its own and
  its climb is exactly what it was.
- **APC9.** It fires every 5 ticks and the family's recoil starts settling after 3, so each round was gone before the
  next. Holding the recoil one tick longer and giving it a gentle pattern makes a climb a sixth of the Submachine
  Gun's.
- **Woodland SMG.** The same cause (a round every 7 ticks). With `delay` 5 there is one settling tick between rounds,
  and its own pattern (9, 11, 13, 15) builds as it was written, then holds near 48. **To look at in the range:** that
  settling tick drops the aim just before each round, and the round kicks it back up (15 mrad each way once it
  holds, so the view sits 48 up and the round leaves at 33). The Squad Rifle has always done the same with 8 mrad.
  If it reads as shake in the hands, the fallback is the dropped `delay` 6 pattern below.

**Kill times.** With the recoil pulled down in full the Assault Rifle and the Jungle Carbine did not move:

| Distance | Ideal | Real spread | Aimed |
|---|---|---|---|
| 10 m | 0.50 (6) | 0.50 (6) | 0.50 (6) |
| 25 m | 0.52 (6) | 0.52 (6) | 0.52 (6) |
| 50 m | 0.75 (8) | 0.75 (8) | 0.75 (8) |

What the taper changes is how much there is to pull, and how far out a light pull holds (Assault Rifle, from the hip,
60 fights a cell):

| Pull-down each tick | 25 m | 50 m | 75 m |
|---|---|---|---|
| all, half or a quarter of the recoil | 0.52 (6), same | 0.75 (8), same | 1.08 (11), same |
| a tenth | 0.52 (6), same | 0.45 (5), same | 2.48 (25) → **1.18 (12)** |
| a twentieth | 0.32 (4), same | 4.95 (32) → **1.25 (13)** | no kill in 8 s in 9 fights of 10 → in 5 of 10 |
| none | 4.92 (32), same | no kill in 8 s, same | no kill in 8 s, same |

(A light pull can beat the ideal figure because the rounds walk up into the head.) **The review's "4.9 s uncountered"
does not move.** A spray nobody pulls down is the same for its first four rounds, and at 25 m those decide it: aimed
at the middle of the chest, the fourth already passes over the head and the rest of the magazine follows. It is an
edge case: at 20 m, or aimed a hand lower, the same four rounds kill (0.3 s), before and after. Making it better
would mean softer first rounds, which changes taps and the Burst Rifle.

The APC9's and the Woodland SMG's tables are in part 1. Their new recoil is small, but it has to be pulled. **With no
pull at all they kill about as they did before this branch**, because the recoil spends what the tighter cone gives:
APC9 at 25 m 2.2 s before, 2.3 s after (1.3 to 1.4 s with any pull); Woodland SMG at 30 m 4.4 s before, 4.5 s after
(2.0 s pulled).

**Tried and dropped:**

- A taper that also softened the third round (`10, 8.5, 7.5, 6.5 …`): it changes the Burst Rifle's burst.
- The Squad Rifle on the family's taper: its recoil sinks while firing (above).
- APC9 with `delay` 4 and the family's pattern: 281 mrad over the magazine, the Submachine Gun's climb on the gun
  described as the steadier one.
- Woodland SMG: `delay` 4 (still no recoil); `delay` 6 with its pattern (363 mrad over the magazine, nothing settles);
  `delay` 6 with a new tapering pattern (43 mrad at round 10, 73 over the magazine, but it drifts sideways and would
  need a new sideways pattern too). `delay` 5 does it with one number.

## 3. The three newer guns (decision 6a)

| File | Field | Before | After |
|---|---|---|---|
| `content/weapons/squad_rifle.json` | `damage` | 26 | **24** |
| `content/weapons/m1_garand.json` | `fireIntervalTicks` (ticks between shots, 60 a second) | 10 (0.17 s) | **15 (0.25 s)** |
| `content/weapons/laser_blaster.json` | `falloff` | none (20 damage at every range) | `{ "start": 15, "end": 45, "min": 0.3, "curve": "linear" }`, the Pulse Pistol's |

Seconds (rounds), ideal. Real spread from the hip is the same in every cell but the ones marked.

| Gun | 10 m | 25 m | 50 m | 100 m |
|---|---|---|---|---|
| Squad Rifle, before | 0.35 (4) | 0.37 (4) | 0.52 (5) | 0.80 (7) |
| **Squad Rifle, after** | **0.47 (5)** | **0.48 (5)** | **0.63 (6)** | 0.80 (7); hip 0.92 (8) |
| Assault Rifle | 0.50 (6) | 0.52 (6) | 0.75 (8) | 1.00 (10); hip 1.10 (12) |
| M1 Garand, before | 0.33 (3) | 0.35 (3) | 0.37 (3) | 0.60 (4) |
| **M1 Garand, after** | **0.50 (3)** | **0.52 (3)** | **0.53 (3)** | **0.85 (4)** |
| Battle Rifle | 0.60 (4) | 0.62 (4) | 0.83 (5) | 1.10 (6) |
| Marksman Rifle, aimed | 0.60 (3) | 0.62 (3) | 0.63 (3) | 1.00 (4) |
| Laser Blaster, before | 0.53 (5) | 0.53 (5) | 0.53 (5) | out of reach (80 m) |
| **Laser Blaster, after** | 0.53 (5) | **0.80 (7)** | **2.13 (17)** | out of reach |
| Pulse Pistol | 0.60 (5) | 0.75 (6) | 1.95 (14) | out of reach (90 m) |

**Where they sit now:**

- **Squad Rifle.** Just ahead of the Assault Rifle instead of a third quicker: 0.03 s quicker up close, 0.12 s at
  50 m, 0.20 s at 100 m, with 20 rounds against 30. Its climb used to be a fifth of the Assault Rifle's; with the
  taper it is now a little over half (54 mrad against 90 over 20 rounds).
- **M1 Garand.** Level with the Assault Rifle up close (0.50 s) and quicker than the Battle Rifle and the Marksman
  Rifle at every distance: by 0.10 s at 10 and 25 m, and still by 0.10 to 0.30 s at 50 m. Eight rounds, one click a
  shot, reloads only when empty. The slower shots are also truer far out: its recoil over the eight rounds is 44 mrad
  (was 102). If it should sit level with the Marksman Rifle instead, `fireIntervalTicks` 18 would do that (three
  rounds in 0.60 s; not built).
- **Laser Blaster.** Within 15 m it is what it was (0.53 s, a touch quicker than the Pulse Pistol and it needs no
  ammunition). From 25 m it now sits just behind the Pulse Pistol instead of matching rifles at every range. Its
  reach stays 80 m.

**How "0.50 s" was read for the Garand.** The review says "Garand slower between shots (0.50 s)" beside kill times
(0.33 to 0.37 s against the others' 0.60). It was read as a 0.50 s body kill: three rounds, 0.25 s apart. Read as
0.50 s between shots it would kill in 1.0 s, slower than every benchmark gun. If that was meant, it is one number
(`fireIntervalTicks` 30).

## Bots

- Bots pull down a share of the recoil every tick (Easy 0.2, Normal 0.55, Hard 0.85), so they get the SMG gain: the
  report's bot fights at 25 m went 2.6 → 1.4 s (Submachine Gun), 2.9 → 1.5 (APC9), 4.9 → 1.6 (P90), 3.3 → 1.5
  (Scorpion EVO), and at 30 m 3.6 → 1.8 (Woodland SMG).
- **The bots' weapon bands were not changed.** They live in `packages/shared/src/bots/weaponBands.generated.ts`,
  which only `pnpm gun-report --bands` writes; docs/GUNPLAY_AUDIT.md says to do that on purpose, with
  `pnpm bot-report --check`. That file is still the November run (34 guns); guns not in it use their hand-set
  `botRange`. So regenerating `docs/gunplay-audit.json` moved no band. What the bands would be if someone wrote them
  from the new audit (near end to far end):

| Gun | From the old audit | From the new audit | What bots use today |
|---|---|---|---|
| Submachine Gun | 0–22.5 m | 0–22.5 m | band 0–22.5 m |
| APC9, P90, Scorpion EVO | 0–22.5 m | 0–22.5 m | `botRange` 0–18 m |
| Woodland SMG | 0–27.5 m | 0–27.5 m | `botRange` 2–20 m |
| Assault Rifle | 0–67.5 m | 0–67.5 m | band 0–67.5 m |
| Jungle Carbine | 0–67.5 m | 0–67.5 m | `botRange` 4–35 m |
| Squad Rifle | 0–137.5 m | 0–137.5 m | `botRange` 4–35 m |
| M1 Garand | 0–137.5 m | **0–150 m** | `botRange` 8–70 m |
| Laser Blaster | 0–87.5 m | **0–32.5 m** | `botRange` 2–28 m |

  The SMGs' far end stays at 22.5 m because a band ends where a kill takes over 0.9 s, and 25 m is now 1.4 s. The
  Laser Blaster's hand-set range (28 m) already matches where it is good now.

## Tests and the audit

- **New:** `packages/shared/test/gunTuning.test.ts` holds what each number was tuned to do (the SMG's cone and its
  25 m and 10 m fights against the Assault Rifle, the climbs after 10 and 30 rounds, that the match climbs as the
  pattern says, the three guns' figures beside the benchmark guns).
- **Updated because they state these guns' own numbers:** `benchmarks.test.ts` (the SMG's twentieth round was "more
  than 12 times the steady cone"; it is now "at its cap, more than 8 times"); `recoil.test.ts` (the rifle's
  twelve-round climb was "first kick plus eleven times the second"; it is now the pattern's first twelve, and less
  than that); `impactSpeed.test.ts` (the Laser Blaster joins the close-range guns whose reach, floor and range note
  are checked); `fixtures/weapons-resolved.json` (rewritten; only the eleven guns' fields above differ).
- **`docs/gunplay-audit.json`** was regenerated with `pnpm gun-report` (58 guns, 6 fights a cell). 32 guns' entries
  differ: the 11 this work touches, and 21 it does not, whose spread cells moved by chance alone. The tool's dice run
  on through the whole report, so changing one gun's rounds reshuffles the later guns' six fights (the Marksman
  Rifle's 25 m hip cell reads 0.62 s in one run and 0.92 s in the other on identical data). Ideal cells of untouched
  guns did not move, except the three pellet guns' (Sawed-Off, Auto Shotgun, Runebreaker), whose pellets are rolled
  there too. `docs/gunplay-ttk.svg` came out unchanged.

## Checked again by the lead

The session that asked for this work ran the same fights and climbs itself on main and on this branch, with the
test file's own fight (one magazine a fight, from the hip, recoil pulled down in full, 100 fights):

- **Climbs:** the same to the mrad as the table in part 2 (Assault Rifle 86 → 60 and 257 → 120, Jungle Carbine
  171 → 90 over its magazine, APC9 3 → 27 and 48, Woodland SMG 9 → 42 and 48; Squad Rifle and Submachine Gun
  unchanged).
- **Kills inside one magazine** (before → after): Submachine Gun at 25 m 30 → 98 of 100, APC9 51 → 98, P90
  27 → 100, Scorpion EVO 15 → 86, Woodland SMG at 30 m 28 → 81. The Submachine Gun's middle fight after: 1.30 s
  and 20 rounds. The shares differ from part 1's by the dice (other fights); the picture is the same, and the
  Submachine Gun's headline sits between 1.2 and 1.3 s from run to run.
- **Pictures:** the weapon page (`?mode=weapons`) for the Submachine Gun, Assault Rifle and APC9, the Woodland SMG,
  Jungle Carbine and Burst Rifle, and the three newer guns, before and after, looked at and sent to the owner.

## Open points

- **The Garand reading** (part 3).
- **Compact Carbine** (decision 19: answered 2026-12-13, 19a: `perShot` 0.004, `max` 0.04, built on this branch. Measured with `gunTuning.test.ts`'s fights, 40 at 40 m: 39 kill inside the magazine, median 1.48 s and 23 rounds; its old numbers 22 of 40, 1.68 s and 26; the family's 29 of 40, 1.55 s and 24. The figures below came from another measure and read quicker than this one.) Its own cone cap (0.07) is now wider than the
  family's (0.05), though it is "the SMG that reaches". It was left alone because it has
  its own numbers. Measured for whoever decides: taking the family's numbers makes its 40 m kill 1.55 s (24 rounds)
  instead of 2.3 s (35); `perShot` 0.004 and `max` 0.04 make it 1.22 s (19).
- **Guns whose climb still never levels off** (not in this work; the review's fix named the rifle): the 900 rpm SMGs
  past their fifth round (over a magazine: Submachine Gun 303 mrad, Scorpion EVO 281, Compact Carbine 391, P90 501),
  the Desert Carbine (361, now three times the Assault Rifle's), the Spin Gun (600 over 120 rounds), the Machine
  Pistol (144) and the Micro Uzi (192). No other automatic gun has the no-recoil problem the APC9 and the Woodland
  SMG had.
- **No pull-down at all** gains nothing from this branch at 25 m (parts 1 and 2). That is recoil, not spread.
- **The Laser Blaster's heat** (decision 18: answered 2026-12-13, 18a: heat 0.19 a shot, built on this branch, so the text is now true: nine shots at its full rate, a five-shot kill untouched, and a shot every 17 ticks (0.28 s) never overheats; every 16 ticks it nets 0.01 a shot and overheats after about 80). Before it, the text said "nine quick shots overheat it". Clicked as fast as it cycles it takes 36 shots
  (4.7 s) in the sim, so heat does not limit even the 17-shot kill at 45 m and beyond. The text and the heat numbers
  were not touched; if the heat was meant to bite, that is a separate change. (The arithmetic: a shot adds 0.11 and
  the gun cools 0.012 on each of the seven ticks between shots, so a shot at its full rate nets 0.026. Heat of 0.19
  a shot would make it nine shots, leave a five-shot kill alone and never overheat at a shot every 0.27 s. With
  the owner as decision 18, docs/QUEUE.md.)
- **`docs/ARSENAL.md`** was updated in six cells (APC9, M1 Garand, Squad Rifle, Laser Blaster, and the benchmark
  table's rifle kick and SMG spread) because it states these numbers.

## How to try it

There is no per-branch preview: CI builds only `main`, `check/**` branches and version tags, and this branch is on
neither.

**On your own machine** (Node 22 or newer, pnpm 10):

```bash
git fetch origin
git checkout wip/core-feel-gun-tuning
pnpm install
pnpm dev:client
```

- `http://localhost:5173/?range=practice` opens the Practice range, offline. Targets stand at 10, 25, 50, 75, 100,
  150 and 200 m and read out each hit; the silhouette at 20 m stays up for sprays; **P** opens the weapon picker.
  Try: the Submachine Gun on the 25 m target with a little pull-down; the Assault Rifle held without pulling (watch
  how far it climbs), then with a light pull at 50 and 75 m; the APC9 and the Woodland SMG held; the Garand's rhythm;
  the Laser Blaster at 10, 25 and 50 m (the read-out shows the damage).
- `http://localhost:5173/?mode=weapons&w=core.smg,core.rifle,core.apc9` shows up to three guns side by side: recoil
  path, spread cones and time to kill over distance. The live site shows the same page with the old numbers, for a
  before and after.
- A match against bots from the menu shows what bots do with the SMGs now.

**On the live box,** only if you want it there: it can install a check branch's green CI build
(`sudo tiletrigger-update --branch check/<name>`, and `--rollback` to go back). That needs this branch pushed to a
`check/` branch first, which was held back on purpose, and it changes the live site for everyone.
