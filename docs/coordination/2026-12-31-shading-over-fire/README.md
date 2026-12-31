# SSAO-OVER-FX, the rest: corner shading over fires and blasts on High

Core-feel, 2026-12-31. Trial, off: `wip/shading-over-fire` 557bf28257 on `wip/lane-b-drawing-20261231` 3530dd17be. Try it with `?perfon=fireshade`.

**In short:** the fault is still there on High with one view: a fighter shows through a camp fire, and through a vehicle's blast. With the trial High hides them as Medium does (`medium.jpg`: High before, High with the trial, Medium): nothing left behind the camp fire, a faint shade in the vehicle's blast on both. It does not take away the blast's hard white ball itself: that is how the effect is drawn. With Reduce flashing off, a vehicle's blast close by gets whiter.

## Pictures

`noon.jpg`, `night.jpg`: left before, right with the trial. Sandgate, High (read back from the page), 1280 x 720, from the player's start; the fire or blast 5 m ahead, a fighter 1.6 m behind it; the rocket goes off on the wall beside them (it is the grenade launcher's blast, the one the game draws the same way). "calm" is Reduce flashing on (the default), "full" is off. Before and after are the same page and the same moment, with the clock stopped.

## What changes

| Reduce flashing | moment | mean brightness (of 255) | nearly white (over 230) |
| --- | --- | --- | --- |
| on | camp fire, noon / night | 99.3 → 100.0 / 46.5 → 47.1 | none |
| on | rocket, brightest of three moments, noon / night | 95.7 → 96.0 / 46.0 → 46.3 | none |
| on | vehicle's blast at 0.35 s, noon / night | 123.8 → 125.7 / 80.4 → 82.1 | none |
| off | vehicle's blast at 0.12 s, noon | 193.4 → 198.6 | 42.5 % → 56.2 % |
| off | vehicle's blast at 0.12 s, night | 175.5 → 180.4 | 1.8 % → 3.4 % |

- **Without fire or a blast** the picture is the same (no more pixels differ than when the same picture is drawn twice).
- **Low, Medium, two players on High:** Low is the same to the pixel. Medium and two players differ no more than the same picture drawn twice, which is a few pixels. One two-player picture of the vehicle's blast differed by 0.22 %; with the order of the pictures swapped it was gone, so it was not the trial.
- **Cost:** no pass, draw or picture more; only the blend rule of those materials differs. Not timed.

## Flicker check (all passed)

- The flows as they are, trial on: `flashing`, `flashingSplit`, `flashingSplit2`, `flashingSplit3`. They run on Low, where this shading doesn't exist, so they can't show the change.
- So also by hand on **High**, trial on and off: `blast`, `farblast`, `barrels`, `oilfire`, `fireball`, `binbunfx`, `cookoff`. With Reduce flashing on: 0 flashes a second and no red flash in every moment, both ways. The largest change in one picture over a quarter of the screen: 0.011 → 0.012 (four grenades), 0.009 → 0.010 (barrel), 0.007 → 0.005 (ammo box), the others 0. In a 10° field the barrel has 2 → 3 changes a second.
- No moment has a vehicle's blast close by on High; that one was looked at in pictures only.

## How

Smoke's way since 24 December (`shadingVeil.ts`): a marked effect takes what it covers out of the picture's alpha, and the last step shades what is left. The trial marks the blended parts of the explosion, fire and flame packs, the burning status, burning patches and the plain fireball. Parts that only add light are left as they are. `atmosphere.ts` is not touched. One new test and the 12 test files beside it pass; types clean. No prepush, no check run.

## To decide

1. Fires and blasts as built; or
2. fires only (leave `explosion_fx` and the plain fireball out): nothing gets whiter in a blast, but a fighter goes on showing through it.

I would take 1: with the default setting nothing turns white, and today a blast shows High players a figure that on Medium is only a faint shade. The white ball would be a job of its own in the effect.
