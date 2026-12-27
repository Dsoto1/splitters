# A hit on somebody under spawn protection: what is shown today, and where

27 Dec 2026, lane B's weapons session. Traced in the code; the lines marked * also seen in a real match (offline, two
players on one screen, Mercy Ward, one round of 5 damage). No effect was changed. Lines are those of `wip/hit-marks`.

## What happens in the match

- **No damage.** `Match.damage` ends at once (`match.ts:8930`)*.
- **The round still counts as a hit on the body.** The `shot` and `impact` events name the victim and the ordinary body
  zone; nothing in them says that protection took it*.
- **The shove still comes.** `stagger` (`match.ts:5644`) and a weapon's `knockback` ask nothing about protection: the
  protected player was pushed at 0.53 m/s by one pistol round*.
- **Freeze, slow, burn and poison still attach,** by the code: `applyStatus` (`match.ts:5493`) asks `canHurt`, which is
  about sides only. Not tried in a match.

## What each one sees and hears

| | Sees | Hears |
|---|---|---|
| The shooter | the gold ring*; blood on the target*; the target flinches* | the shield's ping, and the flesh hit and thud in the world |
| The one hit | their camera kicks and their controller thumps*; no red damage flash (that needs lost health) | the flesh hit and thud, on themselves |
| Anyone near | blood, a flinch | the flesh hit and thud |

## Where it is decided

- **Who is protected:** each snapshot says so (`FX_PROTECTED`, `match.ts:10350`); the page keeps the list (`session.ts:3665`).
- **Mark and ping ask that list** (`hitKind.ts:39`, `tookByShield`).
- **Blood does not:** `view.ts:3598` asks only whether the round met a raised shield (`SHIELD_ZONE`); a blade's blood is
  `session.ts`, the `melee` event (`bleeds`); a bolt's or nail's is `view.ts`, `projectileLand`.
- **Flesh sounds do not:** `sessionAudio.ts`, the `shot`, `impact` and `melee` events ask the same.
- **Solo and online are the same:** both draw from the same events and snapshots. Online was read, not played.

## The new marks

They show the ring, never a body hit. One case was wrong and is fixed (fec62442c): the list left out the first player of
the screen, so another player on that screen who shot them under protection saw an ordinary hit. Before and after seen in a
real match: plain ticks, then the ring; without protection, ticks in both.

Not looked into further: Overdrive also takes no damage (`match.ts`, `damage`) and has no mark of its own, so a hit on it
shows as an ordinary one, as it did before.

## Smallest cure I would propose

**In the page, one place, no change to the protocol:** as a message is read, a round or blow on somebody in the protected
list is treated as having met a shield (zone `SHIELD_ZONE`; `bl` for a blow). Blood, sparks and sounds then follow the
rules raised shields already have, and the marks stay as they are. `projectileLand` needs the same question.
It looks and sounds like metal, unless we want a softer look of its own for protection.

**Apart from that, a question of play, not of looks:** should protection also stop the shove and the freeze? That is a
change in `match.ts`, for the lead and GPT to weigh.

## Built the same day: the looks (`wip/protected-hit`)

GPT's answer: yes, as a hit on a raised shield, with no blood. `game/hitLook.ts` asks `hitKind.ts`'s rule as each message is
read; `session.ts` hands the answer to the drawing. The table's "blood" is gone for all three, for rounds, landings and blades.
A bolt with a puff of its own keeps it. Left as they were: the flesh sound and thud (lane A's), the flinch and camera kick, and
in the match the shove, freeze, slow, burn and poison (the owner's).
One gap, as the marks have it: in a big match a player far off is held back from some snapshots, and a hit on them in such a one
is drawn as an ordinary hit.

Seen in a real match (offline, Mercy Ward): `protected-hit.jpg`, one row each for a pistol round, a nail and a blade; left to
right without and with protection 2 frames after it lands, then the same 6 frames after. The pistol fires in the match; the nail's
landing and the blade's blow are handed to it as messages. A nail puts no mark on the crosshair in either case: a projectile's
landing never has, on main neither. (Drops on the floor beside a protected player are from hits before; the green crosses are the
healing look, from the test setting their health back.) With two players on the screen, the second shooting the first: ring and no blood under
protection, ticks and blood without. `four-views.jpg`: the marks in one of four views of a 1280 × 720 screen, 640 × 360, at its real
size: body, head; armour, its break; shield, kill. The aiming point stays clear in each.

`overdrive-hit.jpg` (wip/protected-rule): a pistol round, then a blade's blow, each without and with Overdrive on the one hit.
The ring in place of the ticks; the blood stays, as decided. The ring is gold on a gold body: its dark edge keeps it readable.
`overdrive-hit-two-views.jpg`: player 2 shoots player 1, without (above) and with Overdrive (below); only player 2's crosshair is marked.
