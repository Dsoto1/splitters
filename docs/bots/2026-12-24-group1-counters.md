# Group 1 counters: hits and charge in `tools/bots/group1.ts` (24 December 2026)

From `wip/bots-group1-counters` ce1a016ca, made anew on main 9f8429ea4. A counting tool only: no game or bot code, no tuning.

| Field | What it counts |
|---|---|
| `hits` | Rounds that struck someone. The Lumen: a shot with anybody in its hit list, once a shot however many it went through. The Stormvolt: its bolt as it lands on somebody (`land`), not the leap to a second one |
| `charge` | The Lumen's charges at release, added up (1 is a full one); over `shots`, the mean. 0 for the other two |

**Two things differ from the old nine lines.** A gun without a hit shows 0, not nothing. And the Stormvolt's hits are counted where its bolt lands:
its shot event names nobody, so the old lines alone would have shown none.

**The Repulsion Cannon's 0 says nothing.** Its shot event carries an empty list and its `wave` event only where the cone went, not whom it moved.
`tools/bots/repulsion.ts` counts whom it threw.

**Proof.** The tool before and after on the same maps, seeds, bots and time (Standard set, mix-up on, seeds 1 to 4): every old total is equal, the
other specials' line too. Hits, shots and charge counted again by other code from the raw events (`g1events.ts`, `g1cmp.py`): no row differs.

| | taken | shots | hits | mean charge | kills |
|---|---|---|---|---|---|
| Cinder Foundry, 8 min: Stormvolt | 31 | 1166 | 132 | - | 14 |
| Lumen | 19 | 192 | 28 | 0.41 | 7 |
| Repulsion Cannon | 18 | 0 | - | - | 0 |
| Pharaoh's Reach, 4 min: Lumen | 2 | 34 | 9 | 0.32 | 3 |
| Repulsion Cannon | 2 | 0 | - | - | 0 |

(Pharaoh's Reach laid one Stormvolt and nobody took it. Sandgate lays none of the three: nothing to compare there.)

**Seen on the way, not looked into:** bots took the Repulsion Cannon 20 times and never fired it. On Void Yard, given it at every pickup, they do.
