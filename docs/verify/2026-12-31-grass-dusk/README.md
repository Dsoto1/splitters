# Tufts of grass at dusk and night (31 December 2026)

![Noon, dusk, night and a stormy noon, before and now, two views on two maps, Low and High; the last row in heavy rain](grass.jpg)

**The fault:** at dusk and night the tufts stood pale on a nearly black lawn, on every map. **The cause** is the light they take. Turned off one by one in the running game at night, the haze and the glow of sun through leaves changed nothing, their sheen about 2 %. Without the plants' double light (`PLANT_LIGHT`) the tufts came from 1.66 to 1.23 times the lawn. That double light is right by day; as the light fades, the lawn darkens faster than the tufts.

**The mend** (`envMaterials.ts`, `grassLight`; docs/LOOK.md, "Grass at dusk"): grass takes a smaller share as its lawn gets less light. 2 by day as before, 1.3 at 23:00, 0.8 at 19:00. One number on the material the tufts use: no draw, texture or shader change. Trees and bushes are as they were.

**Brightness of tuft / lawn** (0 to 255, the median of the tufts' pixels, and of the same pixels with the tufts hidden), two views each:

| | St. Jasper's, Low | St. Jasper's, High | The Spillway, Low | The Spillway, High |
|---|---|---|---|---|
| Noon, before and now | 1.40, 1.46 | 0.98, 0.97 | 2.13, 2.13 | 1.14 to 1.19, 1.07 to 1.14 |
| Dusk (19:00), before | 2.49, 2.69 | 1.87, 1.70 | 3.76, 3.93 | 2.69, 1.21 |
| Dusk, now | **1.40, 1.70** | **1.04, 1.13** | **2.02, 2.16** | **1.47, 1.13** |
| Night (23:00), before | 1.79, 1.83 | 1.04, 1.02 | 2.71, 2.80 | 2.16, 1.11 |
| Night, now | **1.41, 1.43** | **1.00, 0.99** | **2.05, 2.14** | **1.53, 1.04** |
| Storm sky at noon, before and now | 1.28, 1.31 | 0.99, 0.98 | 1.89, 1.88 | 1.17 to 1.25, 1.08 to 1.10 |

- **By day nothing changes:** the share is 2 at noon under the clear, cloudy and storm skies, in rain too. (On The Spillway, High, the wind and clouds move between two pictures; the share is the same 2.)
- **Never clearly darker than the lawn:** the lowest is 0.99, at night on High.
- **Over a running day** (17:00 to 21:00, a day of 24 minutes, ten looks a second): on High the share moves by 0.01 at most from one look to the next. On Low the light itself moves in steps of up to 4 %, and the share goes with it, 0.07 of 1.6 at most.
- **Test:** `packages/client/test/grassDusk.test.ts`: the ratio at dusk and night within 15 % of noon's (from the measured table), whole light by day, no jump in any minute of the day under any sky, on every setting.

Measured with a software renderer. Not tried: a real graphics card, Medium, dark weather at other hours than noon, the flicker flows. The Spillway's 2.1 at noon on Low is as it was.
