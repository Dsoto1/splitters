# Creatures: six old bodies, what each needs (put aside 26 Dec 04:37 UTC, pictures still to come)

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
- **Not done:** the side-by-side pictures by day and night, High and Low; the roster characters in the Imp's and Puglin's place.
