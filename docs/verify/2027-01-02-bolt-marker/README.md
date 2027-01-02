# BOLT-MARKER: the hit marker and sound for bolts, arrows and nails (2027-01-02)

`wip/bolt-marker`, off main 7ce500d1a. Lane B, weapons session.

**Was it meant? No sign that it was.** GUNPLAY_SPEC §21 lists what gives a mark and a sound and leaves nobody out on purpose;
HIT-FEEDBACK's claims in HANDOFF don't name projectiles either. The marks and the cues read `shot`, `impact`, `melee` and `knock`, never `land`.

## Before and after

A real match in the test, 6 m, twelve pulls. "Hits" are the strikes that took health or armour.

| Weapon | Hits | Marks, sounds before | After |
|---|---|---|---|
| Spear, thrown; Crossbow, Scorpio, Harpoon Bolter, Blaster, Hornet, Nailgun on a body | every one | 0, 0 | one each a hit |
| Flak, Frost Bore, Flechette Launcher (several shards) | | 0, 0 | one a blast |
| Stormvolt (three bolts a pull) | | 0 | one a bolt |
| Armour; the last of it | | 0 | blue brackets; the break |
| A raised shield's face; spawn protection | | 0 | gold ring |
| A hit that kills | | the kill's X | the kill's X alone, no tick under it |
| A wall, a frost that takes no health, a heal, nobody's, your own flak on you | | 0 | 0 |

No head mark: a projectile does the same damage wherever it lands, so a chevron would promise something that isn't there.

- **Who sees it:** the shooter, on any seat (seat 2 seen in the browser). Whom you hit (name and health) shows with it, as for a bullet.
- **Hidden where a bullet's is:** it is the same element. Seen in the browser: Ticks, Diamond (its own shapes), Off (hidden).
  By test: an EMP. Reduce flashing uses the same CSS, nothing new; the flicker check's `hitmarks` has 15 marks a second, a Nailgun makes 12. That flow was not run again.
- **Lag:** messages held up and told 3 or 7 at a time still give a mark for every Crossbow hit, none twice (through the page's own
  `SnapshotCoalescer`). Like a bullet's, a hit told over a second late is history and gives none. Not tried against a real hub.
- **A burst of nails** (24 in a row, 12 a second): one tick a nail, through the takes one by one as the SMG's (15 a second). A tick is
  TICK of sound and the nails are 83 ms apart, so they don't lie over each other. By numbers; nobody has listened to it.

## What changed

- The `land` event has three more fields, only where somebody was hurt: `z` (0 body, 4 a raised shield's face), `ar` (armour), `n` (when it was fired).
  An older host sends none and the page then shows what it does today. Nothing in `packages/server` changed.
- **One thing nobody asked for:** a bolt on the face of a raised shield now also sounds and sparks as the shield, as a bullet does, in place of a body's thud.
- `hitKind.ts` (lane A's) has two small functions more; `armorBreak.ts` and `sessionAudio.ts` a line or three each.

## Pictures

`marks.jpg`: a real match in Mercy Ward, one player above, the second player of a shared screen below. The target is put in front of the gun for the
one shot by the script, so it is not drawn where it was hit. By software drawing, no graphics card.
