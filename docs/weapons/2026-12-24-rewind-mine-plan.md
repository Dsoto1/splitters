# The Rewind Mine: build plan (weapons session, 24 December 2026)

A plan only: no code. It starts when lane B's lead has written the claim (after the gameplay round has landed and the lead's 4/4 look).
Rules: [the choices page](2026-12-22-group2-choices.md) (cases F1 to F19 and R1 to R22). Looks: docs/reviews/g2-presentation.md on
`claude/upbeat-wozniak-vx0rhp` c2719dca4. Code read on main 2dc75a991, and again on main 7d4212bc6 (25 December,
the last section: what has moved since, stuck things and the spear). Where that section and an older one differ, it holds.

**In one line:** a thrown floor mine; one second after it lands, whoever steps within 1.5 m goes back to where they were 3 s ago, with the health
they had there. It never hurts by itself. A shot breaks it.

## What the code gives, and what it doesn't
| Piece | Today | For the mine |
|---|---|---|
| Lands, sticks, arms, waits | `stepProjectiles`, spec `mine`; 90 s, then gone | As it is, with a spec field `rewind: { seconds: 3 }` beside `float` |
| Anyone sets it off, not in a vehicle or in ice | The Gravity Inverter's branch | The same, and not on a zipline (R20) |
| A shot breaks it | `shootable`, `popMine` | As it is: breaks and sends nobody back |
| Bots go round it, or shoot it | `minesFor`, but only mines with `float` (`plantedMines`, `armedMines`) | `plantedMines` takes it in, `armedMines` leaves it out: without `float` that list would hold it as a mine that hurts |
| 3 s of memory | None. The shot history is 18 ticks and stays as it is | A ring of its own (below) |
| Is there room for a body at a place? | None found in `match.ts` or `physics.ts` | A new test (below) |
| Two down, the third removes the oldest | **Not there for thrown mines.** G2-DESIGN says "as the Inverter", but I found no such limit for it; the foam's walls have one | New, for this mine only. The Inverter isn't touched |
| How long a flag has been carried | A total per team only (`carryTicks`) | The tick the carry began, on the flag |

## How it works
**The memory.** Written at the end of every tick for everyone alive: place, health, whether on foot. 180 ticks, so "3 s ago" is exact, as F1 and F2 need.
Numbers in flat arrays, about 4 kB a player, nothing allocated in play. It is emptied in
`Match.spawn(c)` itself, not at death (lane A): the living are spawned anew too, at a round's start, at a switch of side, when a bot is moved to the other side, at a restore and when the
out-of-play watch finds no way back. Going away and coming back (`setAway`, `comeBack`) keep the body and the life, so the memory goes on. After a change of host the lying mines are gone
and it starts empty (F19). 
**Only in matches that hold this mine** (weapon set, map, class, or a gun given), and there from the match's first tick (lead, 24 December): nobody pays for it elsewhere, and nobody
alive longer than 3 s has a short memory. One case is left: a mine handed out in the middle of a match that held none. The memory starts at that moment, and
whoever steps on it sooner than 3 s later goes back as far as it reaches, as in R19. Its cost is measured on the largest map with 48 bots.

**Going back.** The place of 3 s ago if it's free, else the oldest free place since, the one nearest to it (R13; lead, 24 December). The health is always that of 3 s ago.
A place is free when a body of that size, standing, touches no wall, shut door, cover, vehicle or other player, has ground under its feet, and is in play.
The out-of-play watch puts a living player back inside without a new life; the places outside are then skipped, being out of play. Looked at only when a mine goes off. Two players in one tick: both places are read before either moves (R12).

**All or nothing.** No free place: nothing changes, flag included (F14, R18), and the mine is used up with its own cue.
Else, in this order: a short-carried flag drops at the mine, the player moves, speed and fall are cleared, health is set (1 to today's most).

**The flag** (`modes/ctf.ts`, which Forts runs too). `take` notes the tick. The mode gets one optional question, `rewound(c, at)`: a carry of
180 ticks or more goes along, a shorter one drops at `at` and marks that player as barred from that flag until they have been out of
its reach once. Only `take` by that player looks at the mark. A capture, a return or a new round clears it, except F12e and F12f.

**Your own screen.** The host's place comes with the next snapshot, and a jump that big already snaps instead of sliding. A new event
`{ e: 'rewind', s, p, t: [[slot, from, to]], pop?, none? }` carries the trail, the cue and the tint. Older clients ignore events they don't know, as with
`float`; protocol 5 stays. Whether an older client copes with a new throwable code and look is tested, not assumed.

## The rules, each with its test
Tests in `packages/shared/test/rewindMine.test.ts` (rules) and `rewindMineFlag.test.ts` (flags), named by case. All fail first.

| Rule (owner) | Cases | Test |
|---|---|---|
| Place **and** health from 3 s ago | R1, R2, R3, R5 | Hurt since, healed since, unchanged; an enemy wounded 1 s ago gets it back |
| The mine never kills | R4 | 1 health then: alive with 1 |
| Ammunition unchanged | R6, R7 | Magazine, reserve, charges, a gun swapped, a reload under way |
| Anyone who steps on it, its layer too | R11, R12, R20 | Layer, teammate, enemy, bot; two at once in both slot orders; vehicle, ice, zipline: not set off |
| Armed after 1 s; not for its layer before | | Tick 59 and tick 60 after landing, standing on it |
| 1.5 m | | Just inside, just outside, a floor above and below |
| Whole or not at all | R18, F14 | Walled in for 3 s: place, health, ammunition, flag the same; the event says `none` |
| A blocked place: the oldest free one of the 3 s; health still from 3 s ago | R13 to R17, R21, R22 | One each: foam, sandbags, vehicle, shut door, another body, a floor gone, a lift away, a fire (allowed) |
| Keep the flag after 3 s of the same carry | F1, F2, F3, F5, F16 | 179, 180 and 181 ticks; lost and taken again; two mines |
| A shorter carry drops it at the mine | F1, F11, F13 | At the stand it lies there and isn't home; over the void it goes home |
| Never restore a lost flag | F4, F6, F7, F8 | Lost, passed on, scored since |
| Barred until out of reach once, only that player, no cooldown | F12, F12a to F12i | One each; a teammate in the same tick, both slot orders |
| A shot breaks it | | Broken before and after arming: nobody moves |
| Two down, the third removes the oldest | | Three thrown by one player; another player's stay |
| Memory only where the mine is | | A match without it writes none; with it (set, map, class, given), everyone's is full after 3 s from the first tick |
| The bomb goes back with its carrier, however long carried | M1 to M3 | Picked up 1 tick, 179 and 180 ticks before; lost since: not given back; a planted bomb and its timer unchanged |
| Planting or defusing stops | M4, M5 | Sent back sideways, to the same spot, and only up or down: progress gone each time; another player's defuse goes on |
| A failed rewind leaves bomb and progress | M6 | Walled in while planting, and while defusing: both go on to the end |
| A bot takes over the place | M7 | Mid-plant with no rewind: progress kept as today; then rewound: gone |
| Away and back is the same life | | Away 1 s in the middle of the 3 s, then the mine: back to the place of 3 s ago |
| Every spawn of a living player empties it | | A round's start, a switch of side, a bot moved over, no way back into play: nobody goes to the place before |
| Put back inside by the out-of-play watch | | The remembered places outside are skipped |
| Counted by the person, not the place in the match | | The two lying mines and the flag's bar: a bot takes over the slot, and somebody new joins in it |
| New life, new host | F15, F19, R19 | Killed and back within 3 s; a match restored from a checkpoint |
| Fort Wars' flags | F18 | F1, F2 and F11 once more there |

The other proposed cases (R8, R9, R10, F9, F10, F17) get one test each, as the page has them.

## What it looks and sounds like
Our own flat disc drawn in code: three marks, a hand that steps backwards, an iris that is open when armed; three afterimages on a rewind; a steady
tint on the player sent back, never a flash; the hand moves once a second at most. The flag carrier sees a "rewind-safe" ring, only in matches
that hold this mine. The F12 cue is seen by that player alone. Sounds: a reversed tick when armed, a fast reversed zip on the rewind, one of its own for "no place", and the
owner's accepted pickup sound (Mine A). All from Sonniss or made in-house, each in provenance; nothing of Kenney or Quaternius. Checked at quarter
screen, in grey, and in a new moment of the shortest `flashing` flow, with Reduce flashing on and off.

## Files, and who else is in them (claims read 16:07 UTC)
| File | For | Others |
|---|---|---|
| `sim/rewind.ts` (new) | Memory, free place | Nobody |
| `sim/match.ts` | The mine's branch, memory call, limit of two, bots' views of mines | OUT-OF-PLAY-LOW (`standsInPlay`, `stepOutOfBounds`; the lead's branch), PROJ-OWN-KICK (`launch`, `toss`): both land first |
| `sim/modes/ctf.ts`, `modes/types.ts` | Carry start, `rewound`, the bar | No claim seen |
| `sim/modes/bomb.ts`, `modes/breakthrough.ts` | `rewound`: the player's plant or defuse ends (step 3) | No claim seen |
| `sim/weapons.ts`, `protocol.ts` | `rewind`, `visual`, the event | No claim seen |
| `content/throwables.json`, `pickups.json`, `sounds.json`, `weapon-sets.json`, locks, provenance, generated tables | The item, code 15 | No claim seen; whoever lands second runs `pnpm content:rebuild` |
| `bots/brain.ts` | Only if going round it needs more than the views | My POST-SEES-NOTHING and LADDER-BEHIND land first |
| `client/game/view.ts`, `session.ts`, `sessionAudio.ts`, `hud.ts` | Disc, trail, tint, cues, ring | All four older claims here have ended (on main). Now: the Rail Light in `view.ts` and `session.ts`. **One writer of `session.ts` at a time: the lead says when** |
| `e2e/run.mjs` | An `arsenal` step, a `flashing` moment | PAD-ALT's claim has ended |

Lane A has read step 2 (below): the mine's trigger lives in its BT04-P code (`by`, `side`), and a death after a rewind follows today's credit (R10).
No map, no map format number, nothing in `packages/server` or `infra`.

## Steps
1. **The memory and the free place, with tests.** Nothing in the game uses them. Can land alone. Its tick time is the one thing to look at.
2. **The flag's carry start, `rewound` and the bar, with the F tests.** Called by nobody yet, so no match changes: 368 matches must come out identical. Can land alone.
3. **The mine itself:** throwable, event, limit, bots going round it, the R tests, disc, sounds, HUD, flicker moment, the pickup. One landing: without the look nobody could see it.
   It is in no weapon set and on no map at first, so matches stay identical until the owner's pickups go in.
4. **Bots that lay it:** later, on its own, with its own matches, as the Inverter had.

Before step 3 lands: whole tests, `arsenal`, `warmvariants`, the `flashing` flow, two and four seats, a guest on the hub page, the 368 matches, pictures to the lead.

## Settled by the lead, 24 December 16:14 UTC
- **R13:** the oldest free place. **Two down, the third removes the oldest:** a new rule of this mine's own; the Inverter stays as it is.
- **Steps 1 and 2** have no landing of their own: each brings its proof (368 identical matches after 2) and rides the gameplay round that is ready then.
- **Step 3** gets `session.ts` once MOUNT-FLASH is on main. (It is, since c986655dc.)

## Settled by the owner, 24 December 16:37 UTC: the bomb (MASTER, REWIND-BOMB)
On a successful rewind the carrier keeps the bomb, even one just picked up, and that player's planting or defusing stops. A planted bomb and its timer are left alone.
A bomb the player has lost is never given back. A failed rewind changes neither what they carry nor their progress. The flag's three seconds and F12 stay.

**It has to be stopped by the rewind itself.** `modes/bomb.ts` `runAction` ends a plant or defuse only when the player has moved more than `STEADY` *sideways*. Somebody sent back to
the same spot, or straight up or down, would go on. So the bomb mode answers `rewound(c)` too, and ends that player's action there. Holding still afterwards starts a new one from nothing.

**Breakthrough has the same gap** (`modes/breakthrough.ts`, its own `STEADY` and `action`): a charge being planted or defused ends there by the same call, with M4 to M6 tested once more.
In Hostage Rescue nothing is needed: hostages follow by distance, and stay behind when their leader is suddenly too far off, as after any long jump.

## Lane A has read step 2 (24 December, 17:19 UTC)
It agrees; its points are written in above: the person who comes back, the memory emptied in `spawn`, places out of play, and the two mines and the flag's bar
counted by the person (the combatant, as BT04-P's credit), never by the slot.

## Steps 1 and 2 in today's code (24 December, 22:55 UTC)
Read, not run: the gameplay round 1cb2bcc8d with DARTS-STRIKE d0f50a6a4 on it, the code this would start from. No code written.

### The order inside one tick settles most flag cases by itself
`Match.step` goes: everyone moves, vehicles, `stepProjectiles`, zones, `mode.step`, `stepOutOfBounds`, spawns, `recordHistory`.
The mine acts in `stepProjectiles`, so after this tick's movement and before any flag is touched, taken or scored.
- **F9, F10, F12d** need no code: the flag rules of the same tick already see the new place, and slot order decides nothing there.
- **F1 to F3 agree with the memory.** A flag is taken in `mode.step`, and the memory is written after it. Triggered in tick N, the place read is the
  end of tick N − 180. Taken in N − 180 or before: it was in hand at that place. So the test is `tick - since >= 180`.
- **180 entries are enough:** entry `N % 180` still holds tick N − 180 when the mine reads it, and is overwritten at the end of the same tick.

### Step 1: `sim/rewind.ts`, and four places in `match.ts`
| Where | What |
|---|---|
| `Combatant` | `past?`: the memory. On the person, not in a list by slot, so away and back, and a bot taking over the body, keep it without a line of code: `setAway`, `comeBack` and `handToBot` all keep the same object |
| beside `recordHistory()` in `step` | Writes for everyone alive. **Not inside it:** `recordHistory` is the shots' memory and goes by slot |
| `spawn(c)` | Empties it, beside `c.float = undefined` |
| a new `freeAt(c, past, i)` | The free place, below |

An entry is x, y, z and health (four 32-bit numbers) and one byte: on foot, on the ground, swimming, stance. 180 entries come to about 3 kB a player.

**A place counts as free when**, cheapest first:
1. the byte says on foot, and standing on the ground or swimming. In a jump, on a ladder, a zipline or a canopy: skipped (R17);
2. no other living player's body is within a body's width there, both sizes counted (R16). The physics query for movement leaves players out, so this is a loop of its own;
3. `physics.headroom` there finds room. By its groups it sees walls, shut doors, foam, sandbags, fields, glass and vehicles' boxes. **R14 still needs its test for a rigid vehicle:** its driving hull is in no query, only its box is;
4. there is still ground under the feet, by a short ray, unless swimming, which asks whether the water is still there;
5. it is in play, by the out-of-play watch's own question (`standsInPlay`, or `inOpenWater`), not `inPlay` alone: that one would refuse places the watch lets people stand. "Not known yet" counts as in play, as it does there.

Entries at the place just refused are skipped, so somebody who stood still for 3 s costs one look and not 180.

**R12, two at once:** all places are read first. Then each is looked for with the *others who are leaving* left out of point 2, and with the places already chosen put in. Only when two
people want places within a body's width of each other does somebody have to come second. That has to be a fixed rule: the one with the older place first, then the lower slot.

**What moving sets:** `c.move` anew (place, no speed, stance, but stamina kept), and what belongs to the place left behind: `fallPeak`, `padFlight`, `reel`, `glider`, `float`, `outsideTicks`.
Everything else stays, by R7 and R8: gun, reload, armour, burning, slowing. `returnSpot` is the nearest thing there is today, but it sets only `c.move`.

**When it is on:** at the match's start if the weapon set, a pickup on the map or a class holds the mine. Later, from the first time somebody is handed one: `loadout`, `give`,
a pickup, or a checkpoint. (Corrected 25 December: the mine is a throwable, not a weapon; the places are in the last section.)

### Step 2: `modes/ctf.ts`, `types.ts`, `forts.ts`, `bomb.ts`, `breakthrough.ts`
| Where | What |
|---|---|
| `ModeLogic` (`types.ts`) | `rewound?(c, at)`: called once the new place is certain and before the player is moved. Never on a failed rewind, so M6 and F14 need nothing in the modes |
| `FlagRt.since` | Set in `take`. `drop`, `sendHome` and `capture` need nothing: only a carried flag is asked |
| `CtfMode.rewound` | Carried for less than 180 ticks: the person goes on the flag's bar, then `drop(f, at, slot)`, which already handles the void, lava, the return timer and the jetpack (F11, F13) |
| `FlagRt.barred` | **A list, not one person:** the first carrier can still be standing there when a teammate takes the flag and steps on a second mine beside it |
| `CtfMode.step` | After the carried flags have moved and before the touches: whoever is dead, gone or out of `touching(…, FLAG_TOUCH_RADIUS)` leaves the list. One line more in the touch loop, for taking only; sending one's own flag home isn't barred |
| `reset`, `capture` | Empty the list. **Not `sendHome`:** a defender's touch goes through it, and F12e keeps the bar then |
| `FortsMode` | Hands `rewound` on to its `ctf`, as it does `onKill` |
| `BombMode`, `BreakthroughMode` | `action` of that slot is cleared. Both modes run after the mine in the tick, so a key still pressed starts a new plant from nothing, as settled |

Step 2 has no caller in a match, so its 368 must come out identical. Step 1 costs nothing without a mine in the match; with one, its cost is measured, not guessed.

### Three questions the reading raised
1. **Crouched or prone in a low place** (for the lead). The plan asks for room for a *standing* body. Somebody who crawled through a duct for 3 s would then have no free place, and the mine fails.
   I'd test the room in the stance they had there and put them back in it. Standing up afterwards already waits for headroom.
2. **Swimming** (for the lead). "Ground under the feet" would skip water. I'd let it count while the water is still there: they were there, and can swim.
3. **A bot's route after the jump** (mine, in step 3). `returnSpot` moves bots without telling their brain. I haven't checked how soon a bot notices that its route is 20 m away; that becomes a test.

## GPT's questions as cases to test (25 December, 00:15 UTC)
Read only, no code. **The rule as it stands is the control.** Where a case would let the mine put a player somewhere the rule doesn't today, it says "owner first".
"Today" is the code the mine would meet: the gameplay round with DARTS-STRIKE on it.

| Case | What is tested | Where it is decided today |
|---|---|---|
| **P1** Crouched 3 s ago under a low ceiling, still there | Control: no room for a standing body, so the oldest place where one can stand, or none. Variant (**owner first**): back there, crouched | `PhysicsWorld.headroom(feet, height, radius)` asks for any height; `STANCES` has 1.8, 1.2 and 0.8 m |
| **P2** Lying there | The same, prone | As P1 |
| **P3** Crouched 3 s ago where one can stand | The rule doesn't say which pose. I'd leave today's: the pose follows the keys on the next tick | `stepMovement`: `want` against `was`, and rises only as far as `headroom` lets it |
| **P4** P1 after something has come lower since (a shut hatch, foam) | The pose no longer fits: that place isn't free, on to the next | `headroom`, at the pose's height |
| **P5** After P1 no crouch key is held | Stays down until there is room, never pushed through the ceiling | `stepMovement`, the same lines. **The place must be set as standing on the ground:** in the air, getting up lowers the feet by 0.6 m |
| **W1** Swam 3 s ago | Control: no ground under the feet, so skipped. Variant (**owner first**): back into the water | `stepMovement` swims by `liquidAt` at chest height; the memory asks the same |
| **W2** Is the water still there? | Always: a match's water is set once, when it is made (`this.liquids`), and never changes. Should a map ever drain its water, this test is the one to fail | `Match` constructor, `mapLiquids` |
| **W3** Stood in lava or acid | Allowed (R22): it burns them as it burns anyone | The liquids' damage, unchanged |
| **A1** Room to walk away: foam or sandbags all round the place, the place itself free | Control: goes there, and is shut in until the foam goes or is broken. Variant (**owner first**): skip a place with no way out | **Nowhere.** `headroom` looks at the place only. `inPlay` asks the navmesh, which knows nothing of foam |
| **A2** Behind a door that has shut since | Goes there (R15). Has it a button or a way round from that side? | `Scenario.doorButtons`; for bots `planPress` and `view.shut` |
| **N1** No free place in 3 s | Nothing moves, the mine is used up, its own cue | New. Nothing in the modes is called |
| **N2** N1 for one of two people on the mine | The other one still goes back | New: each on their own |
| **N3** Fell or floated for the whole 3 s, then landed on it | No place on the ground in the memory: as N1 | `move.grounded`, in the memory's byte |
| **C1** The flag: F1 to F18 | As the table above. Taken, returned and scored are all decided after the mine in the same tick | `CtfMode.step`, `take`, `drop`, `sendHome` |
| **C2** The flag with N1 | Stays in hand, even on a carry of 1 s | `rewound` is never called |
| **B1** A bot set back 20 m, round a corner, on its way to a hill | It plans anew on the next tick. Measured: the time until it is as near its goal as it was, against the same walk from there | **Nowhere: today it would walk the wrong way,** see below |
| **B2** B1 on a map with drops | It doesn't walk off an edge towards its old corner | `edgeAhead` guards sidesteps and running clear, not a walk along a route |
| **B3** A bot set back onto the route to the same mine | Goes round it, or shoots it | `minesFor`, `mineAhead`, once both know this mine |
| **B4** Mid-fight, planting, on a ladder's leg | Its aim, its press and its ladder leg are dropped with the route | `BotBrain.onSpawn` empties all of it at a new life; a jump has nothing like it |

**B1, what the code does today.** A bot plans its route again when its goal moves, when its route runs out, at times while the goal is moving, or once it has been stuck for a second. Nothing asks whether it
still stands near its route. Set back 20 m on the way to a hill, it would head straight for the corner it had been walking to, through whatever is between, until it got stuck. The code already knows this from two
other jumps: a portal tells the brain (`portalled`), and after a jump pad's flight the route is checked against the landing place, because bots walked off Void Yard's islands before that. The mine needs the
same: one call to the brain that drops the route, the sidestep and the button it had in mind. `returnSpot` (put back into the play area) has no such call either; whether that costs anything on a map is not measured.

**What I'd ask the owner, with a recommendation:** P1 and W1, yes: they were there, and it fits. A1, no: foam round somebody is a fair trick, and it can be shot. All three stay as the control until then.

**Settled by the lead, 25 December 01:05 UTC, part of step 3 and nothing before it:** the brain gets that one call. `Match.stepOutOfBounds` makes it too, where it puts a bot back into the play area
(`c.move = { pos: spot, … }`): its brain isn't told there either. Tests: B1, and the same for a bot put back into play. The three kinds of spots (P1, W1, A1) are with the owner; the rule stands until there is an answer.

## Settled by the owner, 25 December 01:45 UTC: crouched, swimming, walled in by foam
All three are allowed. **This replaces "a body of that size, standing" and R13 to R17's "only where one can stand" above,** and the variants of P1, P2 and W1 are now the rule. In the owner's list:
- **Crouched or prone (P1, P2):** a low place counts if that pose still fits there, with ground underfoot. The pose comes back too, and the player stays down until there is room to rise.
- **Swimming (W1):** a place in the water counts only if the player can still swim there.
- **Breakable cover (A1):** a clear place counts even with foam or sandbags all round it; they can shoot their way out. No walking route is asked for.
- The place of 3 s ago, else the oldest one since that counts. Occupied, obstructed and out-of-play places are skipped. None: the mine is used up with its failure cue; player, flag and bomb progress stay as they are.

**What it changes in step 1:**
- the entry's one byte: on foot, on the ground, swimming, and the pose (standing, crouched, prone);
- `freeAt` asks for room at *that pose's* height with ground underfoot, or, for somebody who swam, for water deep enough to swim in there now (`liquidAt` at chest height, as movement asks);
- arriving sets that pose, for a person and for a bot. On the ground it is set as standing on the ground, so getting up can't lower the feet. After that `stepMovement` holds it by itself until there is headroom;
- "in play" stays the out-of-play watch's question and not a walking route of its own.

| Case, new or changed | Test |
|---|---|
| **P1, P2** | Crouched, and prone, 3 s ago under a low ceiling: back there in that pose, no crouch key held, still down 1 s later; up again once out from under it |
| **P3** | Crouched 3 s ago in the open: arrives crouched, then the keys decide |
| **P4** | A door or a block lower over the place since: too low for that pose, so the next oldest that counts |
| **W1** | Swam 3 s ago in water still deep enough: back in the water, swimming |
| **W2** | Water no longer deep enough: skipped. No map's water changes in a match today, so the test changes it by hand |
| **A1** | Foam, and sandbags, all round a clear place: goes there. **Control:** the same place with somebody standing in it is skipped |
| **O1** | A remembered place inside a wall (a test had put the player there): never offered. The out-of-play watch counts whoever is stuck in a wall as outside and frees them after 6 s |
| **B5** | A bot sent back under a low ceiling: stays down, and finds its way out |

## Read again on main 7d4212bc6 (25 December, 09:56 UTC)
Read only, no code, nothing run. Third person, DARTS-STRIKE and PICKUP-VARIETY are on that main. **Not on it yet:** SITES-ONCE, OUT-OF-PLAY-LOW and PROJ-OWN-KICK.

### What still stands
The order in `Match.step`; `recordHistory`; `spawn(c)` emptying `c.float`; `setAway`, `comeBack`, `handToBot`; `headroom`; `inOpenWater`; `returnSpot`; protocol 5; throwable code 15 (14 is the last one used).
`modes/` and `bots/` have not changed at all since the last reading, so **step 2 stands as written.** SITES-ONCE changes `bomb.ts` and `hostage.ts` only where their sites are kept, not `action` or `runAction`.

### What has to be put right
| Said above | Now |
|---|---|
| "In play" by `standsInPlay(p)` | With OUT-OF-PLAY-LOW it is `standsInPlay(p, gap)`, and the gap is that player's own: `leastGap(c)`, as `stepOutOfBounds` passes it. A place in somebody's 3 s is then judged as the watch would judge them there |
| The memory goes on when somebody is handed the mine: `loadout`, `give`, "eight places" | **I had counted weapons.** `give` never hands out a throwable. The places that set `c.throwable` to a kind the player may not have had: `loadout`, a class's kit (`sim/classes.ts`), `applyItem` (a pickup), the restore from a checkpoint, and `resupplyLoadout`'s answer (ammo box, resupply vehicle). The last gives only the kind in hand or the set's own |
| On from the start if "a pickup on the map" holds it | PICKUP-VARIETY: what a pickup *may roll* counts too, so `p.pool` beside `p.item`. `repool()` deals the pools anew when the host changes the set or the mix during a match: asked again there |
| "In no weapon set at first, so matches stay identical" | **Only if its pickup says `rolls: false`,** as the Barrier Foam's does. The sets with `throwables: 'all'` deal every grenade whose pickup may roll (`setThrowables`) and would deal this one from its first day |
| "A jump that big already snaps" | On your own screen from 0.8 m (`SMOOTH_MAX_M`). Others see a jump of more than 6 m cut, and a shorter one drawn as a slide between two snapshots. Somebody sent back 4 m would slide; the `rewind` event has to cut there too |
| `reel` is cleared with the place | The line on the screens ends only by a `reel` event with `on: 0`. So it has to be sent, as `stepReels` does when a line breaks; clearing the field alone leaves the rope up to its cap |

### Third person
Nothing to clear. The side (`shoulder`) and how far out the camera is (`cameraReach`) are stepped once per input by the host and by the page, each from its own last value, and start afresh only with a new life (`lf`). A rewind is no new life.
In a tight place the camera comes in at once; out again it takes 15 inputs. Clearing it on the host alone would make the two aim differently (`aimOf`). For about a round trip the page still stands at the old place, as after a portal.
The `sh` bit in the welcome only says that a host knows the left shoulder; the mine has nothing to do with it. Test: third person, back beside a wall, then 30 inputs: host and page have the same `cameraReach`.

### Things stuck to the player who is sent back
**Bolts, nails, harpoons and spears never stick to a player.** Their `sticky` is `world`: they hurt whom they strike and are gone (the spear drops). `loosened` and `dropStuck` are about things stuck in walls and furniture; nobody's rewind touches those.
**Two things do stick to a player (`sticky: 'any'`): the Sticky Grenade and the Flare Gun's flare.** Both are kept as `stuckTo` (the person) and an offset, and are put at that person's place again every tick.

| Case | What happens | Code |
|---|---|---|
| **S1** A sticky grenade or a flare on you, and you are sent back | **It goes with you** and goes off there, as armour and burning stay (R8). The mine is no way to shake off a grenade. The credit stays its thrower's | None: `stuckTo` follows the body |
| **S2** It was stuck to you after the moment you go back to | The same: only place and health are of then | None |
| **S3** Its fuse ends in the very tick you are sent back | It goes off where you stood, and so does everything else in that tick | See the order, below |
| **S4** The health of then, and the blast afterwards | The blast hurts the health you came back with; it may kill. The mine itself still never does | None |
| **S5** A bolt of yours in a wall, a mine you laid, one of yours in the air | Stay where they are and fly on | None |
| **S6** Reeled in by a harpoon | The line breaks (above). If the *shooter* is sent back, `stepReels` decides as today: it pulls on towards the new place, or breaks if a wall is between | The event |

**The order inside `stepProjectiles` needs a rule.** It walks one list, oldest first. If the mine moved its people at its own turn, a sticky grenade thrown before the mine would go off at the old place and one thrown after it at the new one.
So the mine only notes who stood on it, and **everybody is moved after the whole list has been walked.** That is also what R12 (both places read before either moves) needs, and it holds for two mines in one tick.
Somebody a blast killed later in that same walk is no longer alive and isn't moved: the mine doesn't bring back the dead. It is used up; nothing of the flag's rule is asked.

### The spear
The spear is a weapon with a magazine of one; thrown, it lies or sticks as a `retrievable` projectile until somebody within 1.6 m who has room for it picks it up (`retrieve`), or for 90 s, then it goes back to its thrower.

| Case | What happens | Code |
|---|---|---|
| **Z1** Thrown 1 s ago, then sent back to when it was in your hands | **It stays where it lies; your hands stay empty.** Ammunition is never restored (R6), and there would be two spears otherwise | None |
| **Z2** Picked up 1 s ago, then sent back | You keep it | None |
| **Z3** The place you return to is within 1.6 m of your lying spear | You pick it up on the next tick, as if you had walked there | None |
| **Z4** Lying for its 90 s | Back to its thrower, wherever they are | None |
| **Z5** Your spear is in the air when you are sent back | Flies on, hits and credits as always | None |
| **Z6** A spear lies at the feet of somebody it struck, who lived (armour, a giant) and is sent back | It stays there; it lay on the ground, not in them | None |

Arena discs go by the same lines as Z1 to Z5 (`retrievable` once they lie). **Confirmed by the lead, 25 December 10:02 UTC:** S1 (as with a portal today), Z1 for spears and discs (ammunition stays unchanged), with a line in the item's description, and moving everybody after the whole list.

### Tests this adds
S1 (grenade and flare), S3 in both orders of throwing, S4, S6 both ways with the event; Z1, Z2, Z3; two mines in one tick; killed by a blast in the tick the mine goes off; third person as above; a jump of 4 m cut on another player's screen; the pickup in no `all` set's deck; the memory on after `repool()`.
