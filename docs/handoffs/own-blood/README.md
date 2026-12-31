# The pale ball: your own blood before your own eyes

31 December 2026. `own-blood.patch`, one commit on main 1260f28c4f (`git am`).

**What it is.** The mist and drops of blood (`bloodMist`, `bloodDrop`) from a hit on the player whose view it is. They are thrown from the
place hit, about half a metre from the eyes, so a drop of 5 cm is a ball and a puff is a pale sphere across the picture. Not a split
screen fault: one player alone gets it at every hit.

**Mend.** A view leaves out the blood of the player whose eyes it is, as it leaves out their body. Everyone else sees it as before, and so
does the player in third person. The splats on walls and floors stay for all. The burst at a death isn't changed.

**Pictures** (`before-after.jpg`, Low, same build with the mend off and on). Top, one player: before, after. Below, two players: the other
one still sees the hit. The third column was meant to show a death, but the player was still alive: it shows nothing new. Pieces of
blood in the hit player's own view: 40 of 40 before, 0 of 29 after.

**Tests.** `ownBlood.test.ts`, 7: a round and a blade, one player, four players, someone else's blood, and a used piece seen again. 5 fail
without the mend. With eight neighbouring files, 69 pass. Type check clean.

**Not checked:** a death in a picture; the oil sparks and the pale wisp some characters give off when hit, which this doesn't change.
