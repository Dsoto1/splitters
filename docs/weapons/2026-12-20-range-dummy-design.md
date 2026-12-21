# Training Range target dummy: design prep (RANGE-DUMMY-D)

Lane B weapons session, 2026-12-20, on the lead's 21:12 UTC ask. Docs only. No code until lane B's feature turn and
the lead's go. Everything below was read on main 9b987c761 (map format v79).

The gap (docs/GUNPLAY_AUDIT.md, appendix "Still missing"; QUEUE, Waiting on the owner, "Gunplay gaps"): humanoid
strafing dummies that don't shoot back, and armoured targets. The trajectory view, the third open gap, is a
separate item and is not designed here.

## What exists

| Piece | Where | What it gives a dummy | What it lacks |
|---|---|---|---|
| **Practice Target** (`target` entity, v55; palette "Practice Target") | schema.ts TargetEntity; match.ts `noteTargetHit` → scenario.ts `targetHit` | A per-hit report to the shooter: the zone, the distance, what the round would do to a player there, and how many hits would down a fresh one. It knocks down and resets. It costs no actor. | A steel silhouette with 3 zones (head, body, legs), no arms. It never moves by itself, has no armour and no body. |
| **Movers** (`mover`, v20) | schema.ts MoverEntity | The Training Range's walking and sprinting boards (9 movers carrying `blocks`, pingpong at 3.9 and 7.8 m/s). They also carry non-solid `props`. | They carry blocks and props, not targets. They move on fixed straight legs with a wait: no strafing feel, acceleration or crouch. |
| **NPC Squad** (`encounter`, v5; palette "NPC Squad") | schema.ts EncounterEntity; sim/encounters.ts; match.ts `spawnNpc` | A real combatant body: hitboxes as drawn (`npcHitbox`), health, reinforcements (respawn), a `route` patrol (v23, loop or back and forth), and `health` and `size` multipliers. **`damage: 0` already exists:** the range's "Range troopers" (faction `range_bots`, easy, `damage: 0`, 500 reinforcements) do no damage. | They still aim and fire at you, with tracers, sounds and suppression. That is the "they fight" the audit means. `spawnNpc` always gives a weapon and a BotBrain, and `armor: 0`. No role is unarmed. |
| **Damage numbers** (Options, off by default) | combatReadouts.ts, combatReadoutPrefs.ts | On combatants: gold for a head hit, cyan where armour took part, bolder for the kill. On the range's boards: what the round would do to a body there. | Nothing is missing: a dummy that is a combatant gets this for free, armour included. |
| **Armour** | match.ts (Combatant.armor, the hit's `ar`); the armour pickup | A pool that takes two thirds of each hit (GUNPLAY_AUDIT's "Armoured = full armour 100"). | Only players get it, from the pickup. NPCs spawn with 0. |
| **NPC budget** | map/budgets.ts | `activeNpcs` 64, `npcSpawnsPerSecond` 32, `npcSpawnsPerMinute` 256, checked at spawn. MapMaker's budget check counts encounters' caps. | — |

## Two shapes

### A. A "Dummy" NPC role in the NPC Squad piece (recommended)

A new role in content/npcs.json: `dummy`, the next code (never reuse one: codes.lock.json).
- **Body:** the player's measured hitbox, not a role scale, so head and armour math match a player (`npcHitbox` gets a
  `dummy` case: the base male/female box at scale 1).
- **Stats:** the player's health (100). Speed 1 by default, so a strafing dummy moves at player speed.
- **No weapon:** a new role flag `unarmed: true`. `NpcRoleSpec.weapon` becomes optional for it, and `spawnNpc` gives
  an empty weapon map.
- **The brain never attacks:** a new profile flag (for example a `DUMMY` tag, or `unarmed` read by the brain). The
  brain keeps moving: it holds, walks its squad's route, and strafes left and right. It never aims at, chases or
  shoots anyone, and never takes cover (the range wants it in the open).
- **Behaviour choices:** the encounter's `order` picks what it does: `hold` stands still, and `patrol` with a `route`
  walks it. A new **`strafe`** behaviour is a side-to-side pattern around its point, with width and speed. That last
  one needs a new field (below).

Map data (the encounter gains optional fields; the roster gains a key):

```jsonc
{ "kind": "encounter", "faction": "range_bots", "roster": { "trooper": 0, "gunner": 0, "heavy": 0, "dummy": 3 },
  "order": "patrol", "route": "lane_a",            // or "hold", or the strafe below
  "armour": 100,                                    // NEW: 0-100, armour each one spawns with (absent: 0)
  "strafe": { "width": 4, "speed": 1 },             // NEW, optional: side to side around its spot, speed × player run
  "reinforcements": 500, "respawnSeconds": 2, "perPlayer": 0, "difficulty": "easy" }
```

- **Why the NPC route:** the hits are the real thing. You get the player hitbox and the zones arms included, real
  armour absorption, Damage numbers' cyan, flinch and death, ragdolls, and the kill feed. Movement is a body's: start
  and stop acceleration and steps, not a board's constant slide. Patrol, routes, respawn, budgets and MapMaker's
  squad inspector all exist.
- **Cost:** each dummy is an NPC. That means a collider, one snapshot entry, the brain's steering every tick and its
  decisions about 10 times a second (`botDecide`). An unarmed brain skips target choice, aim and fire, so it should
  cost less than a trooper. To measure: 8 dummies against 3 troopers on the Training Range with `simProfile`, and
  the snapshot size (net-report). On the range, a handful are well inside the 64 budget.

### B. A humanoid Practice Target on a mover

The `target` entity gains `style: 'dummy'` (a mannequin drawn standing) and `armour`, and a mover may carry `targets`.

- **What it reuses:** the target's report (zone, distance, "would do", hits to down). It costs no actor and no brain.
- **What it can't do:**
  - It is a steel target that knocks back, not a body: no flinch, no fall, no ragdoll.
  - Its zones are 3 (no arms) unless the target gets the full player hitbox.
  - It moves on straight mover legs only: no strafe feel.
  - Armour would be arithmetic in the report, not the armour pool.
- **What it needs:** schema fields on two entities (target, mover), mover code to carry a target and keep its
  shot shape in step, and a drawn mannequin. That is about the same schema work as A, for a less faithful result.

**Recommendation: A.** The gap is specifically about a *humanoid* that moves like a player and wears armour. B is
steel with a shape. B's per-hit report is the one thing A lacks, and Damage numbers (on in the range) covers most
of it. A could add the "hits to down" line later for dummies only.

## Map format

**Yes, A needs a map format number.**
- Changes: a roster key `dummy`, and the encounter's `armour` and `strafe`.
- The schema history gives every addition its version (v23 route, v55 target).
- Older maps load unchanged (all optional). A map saved with a dummy must be refused by an older build, not
  silently stripped of the dummy (HANDOFF's format table: "refused, unknown fields stripped by the schema").
- On every notes branch HANDOFF's format table lists v80 as free today. The implementer claims the next free number
  there before starting. It is not claimed by this design.

## What it would need from lane A (named, not designed)

Lane A owns the prop/terrain catalog and MapMaker's integration, so these are theirs or need their sign-off:
1. **Palette entry:** "Target Dummy" as a preset of the NPC Squad piece (roster `dummy: 1`, `range_bots`-style
   faction, `damage` n/a, respawn 2 s). Or the existing NPC Squad piece with Dummy in its roster list. Lane A picks
   which.
2. **Inspector fields:** Armour (0–100), the Strafe width and speed (shown when the order is Strafe), and Dummy in the
   roster. MapMaker's validate-map and budget check count dummies as NPCs.
3. **The format number's migration:** MapMaker's save and load, the editor's operations.ts (`case 'encounter'`), and
   the map tests that pin the version.
4. **The Training Range map edit:** placing dummies is done in MapMaker (CLAUDE.md, Maps: no build scripts). The map
   is in lane B's maps list today; whoever owns the range's next edit does it after the piece lands.

Lane B (weapons) would own: the role and content (npcs.json, codes), `spawnNpc` unarmed and armoured, `npcHitbox`'s
case, the brain's unarmed path and the strafe behaviour, the client's drawing (the mannequin without a gun; no
held-gun meshes), and the tests.

## Tests (failing first, when built)

- **Unit, sim:**
  - A `dummy` spawns with no weapon, the player's health and hitbox, and the encounter's `armour`.
  - It never fires over 30 s with a player in front of it at 10 m (shots counted).
  - Armour 100 takes two thirds of a rifle body hit (same numbers as a player with the pickup).
  - Head, body, arm and leg zones match a player's for the same shot.
  - With `strafe`, it stays within width/2 of its spot and moves at least N m in 5 s.
  - On a route, it walks it (the patrol tests' shape).
- **Unit, schema:** an encounter with `dummy`, `armour` and `strafe` loads and saves. A v79 map loads unchanged.
  The budget check counts dummies.
- **Unit, brain:** the unarmed brain never enters attack and never takes cover. Its `botDecide` cost is at most a
  trooper's over a fixed seed (a ceiling, not a timing).
- **E2E (one flow, the range's):** a dummy is drawn with no gun. Shooting it shows Damage numbers' cyan with armour
  on. It falls and respawns. Nothing fires at the player.
- **Flicker:** nothing new flashes. A dummy's death uses the existing NPC death, so no flicker moment is needed.

## Open owner questions (with recommendations)

1. **Shape: a dummy body (A) or a humanoid steel target (B)?** Recommend A, for the reasons above.
2. **Look:** the retired Dummy mannequin (the trooper mannequin, "Dummy", retired from Character Select 2026-11-24 and
   still in MapMaker's figure looks), or a plain range mannequin? Recommend the retired Dummy, the owner's own
   earlier name for it, drawn without a gun.
3. **Armour:** one setting (0–100 pool) or the player's armour tiers if the owner wants a "light/heavy" pick?
   Recommend a 0–100 number, shown as "Armour: none / light 50 / full 100" in the inspector.
4. **Strafe behaviour:** side-to-side only, or also crouch and jump (as a player dodges)? Recommend side-to-side with
   random pauses and direction changes first; crouch/jump later if the owner asks.
5. **Where it appears:** Training Range only, or any map (MapMaker piece for scenarios)? Recommend any map, like the
   Practice Target. It is a MapMaker piece, so it is for any map, but official maps use it only on the ranges.
6. **Do dummies count for anything:** kills, challenges, unlock progress? Recommend no, like the Practice Target, to
   avoid farming. How NPC kills count toward unlocks today was not checked here; the build checks it and keeps
   dummies out.
