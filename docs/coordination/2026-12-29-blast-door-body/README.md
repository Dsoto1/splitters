# BLAST-DOOR-BODY: the Blast door stops what comes at the steel you see

29 December 2026, core-feel. `wip/blast-door-body` 2ef84bc403, one commit on main ecd4b33781. Asked for by lane B's lead, agreed with lane A.

**Before:** drawn 40 cm thick, its body 20 cm: shots, players and vehicles went 10 cm into the steel on both faces. **Now:** the
body is 40 cm (`DOOR.blastThickness`, read by `doorMotion`; server and every client build it from there). The drawing is unchanged.

| looked at | result |
| --- | --- |
| shots at both faces, both leaves, three heights | stop at the drawn face, 20 cm from the middle |
| a player walking against it, from both sides | stands at the visible face |
| a jeep driven against it | stops about 10 cm sooner than at a Sliding door |
| shut with a player at 115 places round and in it (every 10 cm through, five across) | nobody moved, nobody caught: in the doorway they hold it open, outside they stand clear; all walk off |
| bots, by hand and automatic | go through |
| a raised Portcullis | shots and people pass, as before |
| the drawn leaves against the bodies | same place and size |

Seven new tests in `blastDoorBody.test.ts` (four failed before, for this reason), two in `blastDoorDrawn.test.ts`. 1,030 tests in 58 files
that name doors or the five maps with a Blast door pass; 17 in `stylePacks.test.ts` look for model files my trimmed checkout
leaves out, and are for the round's check. `doorMotion.test.ts` held every older look at 20 cm; the Blast door's expectation is
changed there, the others' are not. No browser flow played.

## The other older looks

They all have a 20 cm body, whatever is drawn. None changes here.

| look | drawn | body |
| --- | ---: | ---: |
| Sliding | 20 cm | 20 cm |
| Vault | 55 cm, a round slab; its wheel 47 cm out in front | 20 cm |
| Oak, Arched | 12 cm (straps 15) | 20 cm |
| Painted | 9 cm | 20 cm |
| Saloon | 6 cm, open below 69 cm and above 2.11 m | 20 cm, from the ground to 3 m |
| Portcullis | bars 9 cm with gaps | 20 cm, no gaps |

**The Vault is the one like the Blast door:** what is seen stands 17 cm out of its body. The thinner ones stop a shot 4 to 7 cm before
what is seen. The Vault swings where its body slides, so its thickness alone would not make the two agree while it moves.
