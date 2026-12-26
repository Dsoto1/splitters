# Creatures: six old bodies, what each needs, and one trial beside today's

Nothing in the game was changed. Trial: `spitter-trial.patch` (three new files, a test; nothing reads them yet).

| | Drawn where (today's maps) | Tallest, triangles | Clips | What it needs |
|---|---|---|---|---|
| Imp | `primeval_park`; retired `creature_lab`, `dead_reel`; MapMaker's Imp Pack and Roaming Monsters | 1.68 m, 8,640 | idle, walk, run, attack, hit, death on our rig | No new model: a character already in our roster, one `look` line as the goblin role has it |
| Puglin | the same | 1.12 m, 4,526 | the same six | The same: a small goblin of our roster |
| Cyclops | `primeval_park`; the two retired; MapMaker's Alien Spitters | 2.01 m, 2,084 | idle only; the rest moves the whole body in code | In-house in code: the trial, 1,962 triangles, 69 KB (today 80 KB) |
| Oculus | the same | 1.53 m, 3,880 | idle only | In-house, the same way |
| Scolitex | the same; `primeval_park` at 2.2 times the size | 2.52 m, 5,690 | idle only | In-house to try (limbs and plates); the hardest, since it is seen large |
| Zombie | no match draws it (Zombies uses our own characters); only the character viewer | 1.79 m, 2,116 | idle, walk, run, attack | Nothing: it can go once the owner allows old files to be deleted |

- **How far off they are seen** (measured headless: `primeval_park`, co-op, 8 bots, three matches of 7 minutes; the later waves did not start in them): half the time a creature in someone's view stands 44 to 80 m away, about 15 to 30 pixels tall on a 1080 picture; under 5 m at most 3 % of the time.
- **The trial** stands in today's hit shape (tested: as tall and as wide within 10 cm), needs no change to game code, has two draws as today, and a clip of its own. Looked at in the character viewer and in one match by night (High). Its brow is slightly angular from near.

## The trial beside today's Cyclops

In a real match on `primeval_park` (the creature held still, the sky set to day or night, less haze), near (3.2 m), 12 m, 25 m, from behind, attacking, fallen. Taken in a container, in software.

![High](sheet-high.jpg)

![Low](sheet-low.jpg)

Looked at, all 48:

- **Better:** today's body has no face at all, only a black hole; the trial has an eye, a mouth and a glowing throat, and at 12 and 25 m it can be told from its surroundings by its eye, by night as well. Fallen, it lies on the ground, where today's hangs in the air above its shadow. The same on Low as on High. 2 draws as before, 1,962 triangles instead of 2,084, no page errors in the eight runs.
- **Its flaws then:** the body ended 10 to 15 % lower than today's; the attack hardly showed; nearly black from behind; flat faces in the throat's glow, and the eye partly in the ground when fallen.

## The four mends, walking, and the hit shape

![The trial after the mends](sheet-mended.jpg)

High, software. Yellow and red dots: the hit shape the game has today (body, head), drawn over the trial and over today's body. The four night pictures were taken before the skin was made duller. A set on Low by day (also the shinier skin) was looked at too.

- **Size:** the head now fills the hit shape up to its top, and the eye sits in the head's ball. As with today's body, there is some empty hit shape beside the tail; the side spikes and the tips of the tail stand outside it.
- **Attack:** an own clip, 1.1 s (the game plays it in 0.85 s): the body throws itself forward, the throat swells to nearly twice its size as the goo leaves, empties, fills again. No light, no flash. It begins with the shot, so it is no warning before it.
- **Back:** a clear blue, by night too.
- **Throat and fall:** the glow runs out softly; an own clip lays it on its flank on the ground, eye clear.
- **Walking and turning** (walk1 to walk6): six steps set by hand along a bend at 2.4 m/s, with the game's own lean; no fault seen. Not a film of it in play.
- On High a faint line lay across the skin at the horizon's height (skin too shiny); gone with a duller skin.
- 2,040 triangles (today's 2,084), 2 draws, file 82 kB. The game plays both clips without a change of its code. Its test passes (1 of 1).

**Left:** seen from right above, the fallen body shows flat faces. **Not proven:** it in a played match with several of them, how the attack reads at speed, a graphics card.

## What the lead or the owner has to say

1. Imp and Puglin: take two characters of our own roster in their place (recommended; no new model). Which ones is a matter of taste: Snikkit for the Puglin; Gorgle or Grimspire for the Imp.
2. Cyclops: go on with this kind of body (recommended; the four mends are made), and then the Oculus the same way.
3. Scolitex last, as a try.
4. Zombie: delete the unused file, once leave to delete old files is there.
