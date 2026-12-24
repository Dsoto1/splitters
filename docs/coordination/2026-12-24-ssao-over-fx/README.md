# SSAO-OVER-FX: High's corner shading lies over fire, smoke and blasts (cause, pictures, the cheapest way; nothing changed in the game)

**The worst of it is not the camp fire: on High a fighter standing in a smoke grenade's cloud can be seen through it** (`smoke-grenade.jpg`, noon and, fainter, night). Low and Medium have no corner shading, so by the code they don't show it. That is a fault in the fight, not only in the look.

Columns in every sheet: today, effects kept out of the shading, no corner shading at all (for reference). Sandgate, High, one view, 960×540, a fighter 1.6 m behind the middle of the effect. Smoke cloud 4 m in radius; the real grenade's is 5 m. Pack effects are frozen at one moment and the same in all three; the smoke grenade and the burning patch run live, so theirs differ a little.

## Cause

High's steps in order, read in the page: glow, colours, a copy of the finished picture, the shading worked out from the depth of solid things, two blurs, then picture times shading. Effects are in the picture but not in the depth, so whatever stands behind them is shaded on top of them.

## Cheapest way found

An effect, as it is drawn, takes its own cover out of the picture's alpha (nothing uses it today: solid things leave it at 1). The last step then lays the shading only on what is left. No extra pass, draw, texture or memory: a different blend rule for alpha on the effects' materials and one mix in the last step. The colours themselves are not touched.

- **Camp fire, burning wreck, smoke grenade:** the figure is gone. `fires.jpg`, `smoke-grenade.jpg`. For the burning patch the pictures are of different moments and settle nothing by themselves.
- **Without effects** the picture is the same: under 0.05 % of pixels differ visibly.
- **Cost, paired** (both drawn in turn in one page, 40 pairs, camp fire in view, software drawing): median of the differences +6.5 ms of 945 at noon (middle half -35 to +146) and +7.8 ms of 577 at night (-5 to +62). About 1 %, inside the noise, with a tail upwards. Not measured on a real graphics card.

## What has to be decided: blasts get brighter

The shading darkens a blast's white ball today. Without it (`blasts.jpg`):

| Vehicle blast, High | Mean brightness (of 255) today | after | Nearly white (over 230) today | after |
| --- | --- | --- | --- | --- |
| noon, 0.12 s | 136.1 | 138.2 | 15.5 % | 19.1 % |
| noon, 0.35 s | 146.3 | 149.6 | 18.9 % | 25.0 % |
| night, 0.12 s | 95.6 | 97.8 | 5.9 % | 8.9 % |
| night, 0.35 s | 110.4 | 113.5 | 6.9 % | 10.2 % |

That breaks "the brightest moment must not get brighter". So: **smoke and lasting fires first, blasts left as they are until the owner has chosen BLAST-DARK**, and then measured together with it. The camp fire's own white also grows (0.5 to 1.4 % of the picture at noon). The flicker check has not been run on any of this.

## Not looked at

(Two players on High: the shading is switched off there, so nothing shows through. Built since for the smokes: `../2026-12-24-smoke-hides/`.) Vehicle smoke (`wip/fix-seat-smoke`), poison clouds, glass and water (they keep today's shading unless marked), WebGPU (it has no corner shading).

`ao.mjs` makes the pictures and the cost from any finished build, by patching the served files; no branch exists.
