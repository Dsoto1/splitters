# Group 2: a pickup sound of its own for each (study, 2026-12-23, lane B weapons)

Owner, 22 December, 23:20 UTC: each new item gets a dedicated original pickup sound and id, nothing bought or generated. **Study only: nothing is in the game, no sound file is in the repository.**

**Chosen by measurement and by picture, not by ear.** I can't listen. What a take does over time I read from its spectrum and loudness; what it is, from its file name. The owner's ear decides.

## The candidates

"In game" is the loudest 50 ms at the gain named. Today a gun's pickup (`pickup.weapon`) is at **−14.3 dB**, a throwable's (`pickup.throwable`) at −19.1, health −12.4, armour −14.3, a power-up −10.0. Aim: −14.3 for all three. Gain stops at 1.3.

| | Source (Sonniss bundle, studio: file) | Cut | Length | Gain → in game | Why it fits |
|---|---|---|---|---|---|
| **Foam A (my pick)** | 2017, SoundMorph: Mechanism - Designed Mega Steam Lever-001 | 0 s + 1.10, fade 0.5 | 1.10 s | 0.53 → −14.3 | A lever and a long breath of pressure: a full canister |
| Foam B | 2020, Bluezone: BC0261 mountain dweller creature orc footstep mud texture 003 | 0.02 + 0.70, fade 0.12 | 0.70 s | 0.57 → −14.3 | Wet and thick, like the foam itself; may be mistaken for the shot, which is to be wet too |
| Foam C | 2018, SoundBits: Plastic-Bottle_03 | 1.86 + 0.60, fade 0.08 | 0.60 s | 1.30 → −16.5 | Hollow plastic knocks: a light, empty tool. A little quiet |
| **Mine A (my pick)** | 2017, SoundMorph: Mechanism - WindUp_003 | 12.35 + 1.15, fade 0.12 | 1.15 s | 1.16 → −14.3 | The last clicks of a clockwork being wound, and its catch: time, wound up and ready |
| Mine B | 2017, Sergey Eybog: Articulations - Reverses - Energy 01 | 2.10 + 1.15, fade 0.35 | 1.15 s | 0.52 → −14.3 | A low swell played backwards; nearly all of it under 300 Hz, so weak on a phone or laptop |
| Mine C | 2019, 3maze: tape_fx_001 | 0.55 + 0.72, fade 0.06 | 0.72 s | 0.74 → −14.3 | A tape speeding up. The clearest "rewind", **but better kept for the snap back**, see below |
| **EMP A (my pick)** | 2016, SoundMorph: Future Weapons 2 - Source - ammunition_elements_13 | 0.52 + 0.70, fade 0.15 | 0.70 s | 0.77 → −14.3 | A cell set in and locked, with a thin ring after it: electronics, switched on |
| EMP B | 2020, Bart Kamski: Camera_Flash_Open-001 | 0.03 + 0.26, fade 0.06 | 0.26 s | 1.30 → −19.1 | A camera flash folded open: short and dry. Too quiet without compression |
| EMP C | 2020, Bart Kamski: Electronic_Knob_Multi_Turns_Slow-016 | 0.02 + 0.40, fade 0.10 | 0.40 s | 1.30 → −16.6 | A dial turned seven clicks. May sound like a menu |

![The nine cuts and today's two pickup sounds: spectrum above, loudness below](2026-12-23-group2-pickup-sounds/candidates.jpg)

**Licence, all nine:** the Sonniss GDC bundle licence (`content/licenses/sonniss-gdc.txt`): royalty free, no credit, processed copies inside the game only. From the owner's Drive, `sounds/sfx/`. The cuts can be made again from there with [cut.py.txt](2026-12-23-group2-pickup-sounds/cut.py.txt).

## What the choice keeps clear of

The [independent review](https://github.com/Dsoto1/splitters/blob/c2719dca4/docs/reviews/g2-presentation.md) gives these sounds a meaning in a fight, so no pickup sound may use them:
- **Mine:** a reversed tick when armed, a fast reversed zip on the snap. That is why Mine C is not my pick.
- **EMP:** a falling tone for power leaving, a rising one for power returning. A power-down (`fx.27`) would be the obvious pickup sound and would teach the wrong thing, so it isn't proposed; EMP A is cut after the falling tone its take begins with.
- **Foam:** wet when fired, squeaky setting. Foam B comes close to it.

## Good to know before building

- **All nine sources are in the Weapon Manager's picker already**, in other cuts (`foley.6`, `foley.16`, `foley.10`, `foley.7`, `fx.7`, `fx.17`, `reload.handling.2`, `ui.alt.23`, `ui.alt.24`). No weapon, map or code names any of them today, so each would be the item's own. The owner can hear the sources there now; the cuts differ (for `foley.10` and `foley.7` it is another part of the take).
- **An item can't have a pickup sound of its own yet:** `sessionAudio.ts` (`case 'pickup'`) plays `pickup.<kind>`, so every gun shares one. It needs an optional sound on the item, read there. Small, and it belongs to group 2's build.
- Proposed ids: `pickup.barrier_foam`, `pickup.rewind_mine`, `pickup.emp_disruptor`. About 4 to 10 KB each, loaded with a match.
- EMP A's peak comes out 0.8 dB over full scale after encoding (before its gain, which brings it under): its cut wants about 2 dB less level and the gain raised to match.
- **Freesound was not searched:** its API wants a key this session doesn't have, and its site refuses automated requests.
