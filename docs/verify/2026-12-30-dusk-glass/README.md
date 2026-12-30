# Dusk glass: the ten banner lamps and the two gate globes

30 December 2026. Owner: "Use the street lamp timing on the ten banner lamps and two gate globes. Keep daytime glass and the existing light count."

![High: noon before and now, 19:00, night before and now](high.jpg)

![Low: noon, 19:00, night](low.jpg)

- The glass of `kit.lamp.post_banner` and the globe of `kit.wall.pier_lamp` glow by the street lamps' own switch: eased in over 6 s at dusk, steady all night, out at dawn. Nothing blinks. No light was added (51 light entities on the map, as before); the ground stays as dark as it was.
- **By day** the glass is as it was: its mean colour at noon on High differs by at most 0.3 of 255 on two panes and two parts of a globe.
- From far off both have a small lantern of their own now, or they would go dark there. Triangles near / middle / far: lamp 322 / 254 / 24 (before 314 / 254 / 14), pier 1,182 / 420 / 80 (before 104 far).
- Size and collision are unchanged. No other map has either piece.
- The dusk film and the flicker flow with its dusk (`flashing11`) were green on this same glass on 27 December (docs/verify/2026-12-26-campus-expansion/LAMPS.md); they have not been run again here.
