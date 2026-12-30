# Leaves behind a pane are green on High (FROSTED-LEAVES, 30 December 2026)

Trees seen through a window looked snowed on, on High only. Two causes, each found by switching one thing at a time:

1. The ambient occlusion comes from the depth of the leaves behind the pane and was multiplied over the pane's own light too, so the gaps between
   leaves were cut into the mirrored sky. A pane now takes its cover out of the occlusion (`hidesShading`, as smoke does).
2. High mixes the pane in before the picture is toned. There a little sunlit glass or sky hides far more of something dark than on Low and Medium.
   High's panes add less now (`GLASS_LOOK` in `glassVisuals.ts`). Low and Medium are unchanged.

| High | before | now |
|---|---:|---:|
| the middle of a pane covers, straight on | 5 % | 1.6 % |
| more opaque along the pane, up to | 42 % | 5 % |
| it mirrors the sky along the pane, up to | 55 % | 20 % |
| straight on it mirrors | 3 % | 3 % |
| its rim covers | about 30 % | about 30 % |

Pictures: [noon](noon.jpg), [night](night.jpg) (High before, High now, Low), [bulletproof glass, half and fully cracked](cracked.jpg).
They were drawn in the build of 29 December with the same blend rule and numbers set in the running page, not in a new build.
A [new build](real-build.jpg) with the change in it (main 36eabf2471 merged) shows the same at three of the views.
The draws a picture were the same with and without it at every view once the scene had settled.

Looked at for the same fault and left alone ([pictures](cars-and-city.jpg), High, St. Jasper's):

- **Car windows**: hedge and trees behind them are green and stay readable; taking the pane out of the occlusion makes no difference to see.
- **City buildings' windows** (`Glass`): each pane has a painted room a few centimetres behind it, so leaves are never behind one.
