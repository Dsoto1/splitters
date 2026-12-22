# CQ01-PROJ-SHOT: the cases, written before the code (2026-12-22, lane B weapons)

On paper only; nothing built, nothing run. The plan is Option A as the owner approved it (QUEUE, "CQ01-PROJ-SHOT"). It starts on the lead's word: the mines, SPAWN-DOUBLE and
the client repair (CQ01-P1-ACTIONS) on main, then four of four. From: [who listens to `shot`](2026-12-22-proj-shot-listeners.md) and the independent review (docs/reviews/cq01-proj-shot.md on
`claude/upbeat-mccarthy-ruzqoh` 564fe8d94), read in full. Lines are main 1b88e1e70's.

**The rule:** one `{ e: 'shot', s, w, from, to: [], hit: [], q }` a discharge of a projectile gun's main trigger. `q` for people only, no `alt`. Sent where `fireNow` leaves for `throwDisc` (4845) and after the
pellet loop (4849); never from `launch()`, which thrown things use too.

"Red today" says whether the case must fail on main first. A case that passes today is a guard: it must still pass afterwards.

## 1. The event (unit, real match)

| No | Case | Expected | Red today |
|---|---|---|---|
| **V1** | **Arena Disc, plain throw** (first case written) | 1 event, by its own way out | yes |
| V2 | Arena Disc with a power that throws several | 1 event, several discs | yes |
| **V3** | **Tank cannon, `speeder_guns`, `mount_rockets`, fired from the seat** (written with V1) | 1 each a discharge, `w` the mounted gun | yes |
| V4 | The other 25 hand weapons, one discharge each, a table | 1 each, also Swarm and Bamboo Rockets (4), Flak (7), Frost Bore (6), Flechette (3) | yes |
| V5 | Stormvolt, one pull | 3 events, one a bolt, 4 ticks apart | yes |
| V6 | The same guns fired at the floor at one's feet, where the round goes off in the same tick | Still 1 | yes |
| V7 | Second triggers that launch: Plasma, Oil Slicker, Rifle, Freeze Ray, Spear | 1 event with `alt`, as today, not two | guard |
| V8 | Repulsion Cannon, grapple, medkit, a rifle | As today: 1, 0, 0, 1 | guard |
| V9 | Grenade, cluster pieces, airstrike bombs, a mine laid | 0 | guard |
| V10 | Empty magazine, reloading, frozen, dead in the same tick | 0 | guard |
| V11 | A person's shot carries `q`, a bot's and an NPC's doesn't | So | yes |
| V12 | Gunship, Skyfighter, Hauler, rocket turret (each fires one of V3's guns) | As V3 | yes |

A list of the guns is made from the content (`kind: projectile`), so a gun added later is in the table by itself.

## 2. On the page (unit, real view and sound code)

| No | Case | Expected | Red today |
|---|---|---|---|
| P1 | Player 1 fires a launcher: alone in third person; in split screen in first and in third | 1 motion on their body, as they fire | yes |
| P2 | The same alone in first person | None on the body | guard |
| P3 | Player 2 fires; another player online or a bot fires | 1 motion, on the match's word | yes |
| P4 | A grapple | None (`kick` widened for launchers only) | guard |
| P5 | Sound: an onlooker | 1, the gun's own | yes |
| P6 | Sound: the shooter in either seat | None added to the one they have | guard |
| P7 | Flash: an onlooker, the 22 guns that have one | 1 a discharge, also for Swarm's four rockets | yes |
| P8 | Flash: Crossbow, Scorpio Carbine, Harpoon Bolter, Heart Taser | No star and no light, for an onlooker and in one's own view (NO-FLASH-GUNS mends that first) | by the code, yes |
| P9 | A shot from a vehicle's seat | No flash or kick on the hand gun: a body's gun flashes and kicks only when the gun in the event is the one it holds (lead; the same rule as P11). A flash at the vehicle's own gun is a find to file, not built here | not known: look first |
| P10 | **Swap under delay:** Nailgun, swap, Pistol, at 150 and 250 ms | The Pistol's hole stays: an event with no rounds settles none of your own (ownRounds.ts 119) | would fail once the event exists |
| P11 | **RECOIL-SWAP:** fire, swap within two frames | No kick on a gun that didn't fire (P9's rule) | yes |
| P12 | A guest on an older page with a new host, and the other way | No error; the listeners page says what each sees | guard |

## 3. Bots and giving yourself away (unit, real match)

| No | Case | Expected | Red today |
|---|---|---|---|
| B1 | A bot just inside each class's range, and one just outside: 72, 59, 45, 41, 36 m | Hears it; doesn't | inside yes |
| B2 | The same behind a wall; a teammate firing | As for any gun of that loudness | yes |
| B3 | Phantom, one gun a loudness class | Hidden before, seen after the shot, hidden again after 1 s | yes |
| B4 | In a bush, the same | Hidden again after 2 s | yes |
| B5 | A cloaked Shade | As with any gun today | guard |
| B6 | Tank cannon | Heard at 45 m; written down, not tuned here | yes |
| B7 | Four Nailguns at once | With ten bots about: the share of footsteps that drops out of the list of 48. Measured early; a real share goes to the lead before the scorecard | measure |

## 4. Measuring tools (unit)

| No | Case | Expected | Red today |
|---|---|---|---|
| M1 | `tools/bots/feel.ts`: a `shot` with an empty `to` | Counted nowhere in accuracy | yes, for launched second triggers |
| M2 | `botMeasures.ts`: the same, a commit of its own (hub hold), put into both arms' measuring checkouts; AS-B4-DEAL's dealing change in neither | The same | yes |
| M3 | Awards and career accuracy | No new misses | guard |

## 5. In the browser

| No | What | Where |
|---|---|---|
| E1 | Both seats and both views, one motion a discharge: a launcher, the Nailgun, Swarm | `splitscreen10`, after P1-ACTIONS' part (lead); under about 200 s on CI |
| E2 | Flicker: an onlooker facing the Nailgun, Blaster X-42, Plasma and Stormvolt, alone and in split screen | A moment each in the shortest `flashing` flow and `flashingSplit` flow |
| E3 | Pictures: the four guns without a flash in both views; every vehicle from outside and from its seat | To the lead first |
| E4 | One Story encounter with the four NPC roles that fire these guns (two Launchers, Goo Gun, Plasma Rifle) | Before and after, reported: they will be heard and seen firing |
| E5 | Tick time in a crowded match of fast guns | Before and after |

## 6. The scorecard

B0, T and A as the lead wrote them in QUEUE. All modes, seeds 1 and 2, 180 s; Capture the Flag seeds 3 to 8 as well, on both arms; the same tools in all of them.

| Check | Must be |
|---|---|
| B0: eight matches twice | The same, line for line |
| T (hearing and the reveal off for the new events, in the measuring checkout only) against B0 | 368 of 368 the same but for shot counts |
| A: matches in which nobody fired a projectile gun, seats and NPCs counted | The same as B0 |
| A against the 20 limits and B0 | All held. A loss over 10 % whose 95 % interval leaves out zero is a regression; one that can't be told from 10 % gets more seeds |
| Phantom, and the three guns without a kill in the old rows (Arena Disc, Harpoon Bolter, Heart Taser) | Not shown by the matches at all: sections 1 to 3 carry them |

The lead's answers of 23:53 UTC are in. Recoil stays at 1×; camera and crosshair are not touched.
