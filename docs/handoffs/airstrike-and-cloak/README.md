# G with an airstrike in hand: the cloak first

31 December 2026. `airstrike-and-cloak.patch`, a commit of its own on `wip/lane-b-play-next-20261231` d6660a5718 (the
grenade patch, ABILITY-NO-GRENADE). It answers the point from GPT's reading. No protocol change, nothing new in the snapshot's shape
or the record.

| Case | Before | Now |
|---|---|---|
| Cloaked Shade, airstrike in hand | G called the strike; no way to uncloak on purpose | G ends the cloak; the next press calls the strike. A press that lasts several ticks still does only the first |
| Medic, overcharge running | G called the strike, the overcharge ran on | the same: it ends on the same tick with and without a strike called |
| Mechanic, sentry standing | G called the strike, the sentry stayed | the same: it stays where it stands |
| An airstrike arrives just as G is pressed for the ability | thrown by that press | the press is the ability's, the airstrike stays in hand |

**"Just as":** the airstrike must have been on the player's screen for a quarter of a second. The host judges it by the tick the
player was looking at (`viewTick`, already in every input), so a slow line is counted in. A deliberate press made sooner than that uses
the ability instead.

**What the player sees while cloaked:** the class line says `CLOAKED 60% · UNCLOAK (G), THEN AIRSTRIKE` (without the key on a phone), the
phone's button says Uncloak, and holding G shows no throw arc.

**Found on the way, mended in the same commit:** a Shade under a Medic's overcharge was told they were cloaked (line
and button), because one flag stood for both. Without this the new hint would have said "Uncloak" while the host called the strike. For a
Shade the flag now means the cloak alone, so their class line no longer turns gold under an overcharge.

**Bots** throw as before: a cloaked bot's airstrike goes at once. Making them uncloak first would cost them the throw and 6 to 12 s until
their next try.

Tests: five of the new cases fail without the change (the cloak, the arriving airstrike for each of the three classes, the overcharged
Shade); the Medic's and the Mechanic's pass either way, as nothing was wrong there. Fifteen neighbouring test files run, type checks of
`shared` and `client` clean. No browser was opened: the line and the button are tested as functions, and the hidden arc by the type check only.
