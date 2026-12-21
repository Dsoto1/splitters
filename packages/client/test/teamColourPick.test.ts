import { describe, expect, it } from 'vitest';
import { DEFAULT_TEAMS } from '@tiletrigger/shared';
import { seenDelta } from '../src/game/colourSim.ts';
import { TEAM_SAFE_COLOURS } from '../src/game/teamColours.ts';
import { CLOSE_NORMAL, CLOSE_SIMULATED, cleanHex, colourClash, colourClashes, TEAM_WHEEL_PRESETS, hexToHsl, hslToHex, nudgeColour, oklab, oklchRgb, visionViews, wheelPoint, wheelSpot, type Vision } from '../src/frontend/teamColourPick.ts';
import { hexRgb } from '../src/game/colourSim.ts';

const DEFAULTS = DEFAULT_TEAMS.map((t) => t.color);

/** Every other team's colour reads apart from team i's in every view the setting checks. */
const clear = (colors: readonly string[], i: number, v: Vision) =>
  visionViews(v).every((view) => colors.every((c, j) => j === i || seenDelta(colors[i]!, c, view) >= (view ? CLOSE_SIMULATED : CLOSE_NORMAL)));

describe('team colours from a wheel: the closeness check (owner, 2026-12-14)', () => {
  it('the default teams read apart with normal vision: no warning up to six teams; Embers and Crimson (7th) are the one close pair', () => {
    expect(colourClashes(DEFAULTS.slice(0, 6), 'default')).toEqual([]);
    expect(colourClashes(DEFAULTS, 'default').map((c) => `${c.team}-${c.other}`)).toEqual(['0-6']);
  });

  it("flags the close pairs of the owner's team reference (2026-12-14), and not its far ones", () => {
    const c: Record<string, string> = Object.fromEntries(TEAM_WHEEL_PRESETS.map((p) => [p.name, p.color]));
    expect(TEAM_WHEEL_PRESETS).toHaveLength(22);
    const close: [string, string][] = [['Tide', 'Echo'], ['Tide', 'Stratus'], ['Echo', 'Surge'], ['Ember', 'Cinder'], ['Ember', 'Flint'], ['Ember', 'Talon'], ['Cinder', 'Flint'], ['Cinder', 'Talon'], ['Flint', 'Talon'], ['Rift', 'Phantom'], ['Rift', 'Havoc'], ['Apex', 'Volt'], ['Apex', 'Reign'], ['Volt', 'Reign']];
    for (const [a, b] of close) expect(colourClash([c[a]!, c[b]!], 1), `${a} / ${b}`).not.toBeNull();
    // Each of the owner's groups is one chain of close pairs: a Random pick kept clear of these keeps the group apart.
    for (const [a, b] of <[string, string][]>[['Tide', 'Surge'], ['Surge', 'Stratus'], ['Phantom', 'Havoc'], ['Ember', 'Viper'], ['Volt', 'Rook']]) expect(colourClash([c[a]!, c[b]!], 1), `${a} / ${b}`).toBeNull();
  });

  it("each setting's safe pair clears the simulated bar (the bar is set from them)", () => {
    const [a, b] = TEAM_SAFE_COLOURS.redgreen;
    expect(seenDelta(a!, b!, 'deutan')).toBeGreaterThan(CLOSE_SIMULATED);
    expect(seenDelta(a!, b!, 'protan')).toBeGreaterThan(CLOSE_SIMULATED);
    const [c, d] = TEAM_SAFE_COLOURS.tritan;
    expect(seenDelta(c!, d!, 'tritan')).toBeGreaterThan(CLOSE_SIMULATED);
  });

  it('flags a colour too close to another team, naming it and the view', () => {
    const c = colourClash(['#e2703a', '#3a8fe2', '#e47a40'], 2);
    expect(c).toMatchObject({ team: 2, other: 0, view: null });
    expect(c!.delta).toBeLessThan(CLOSE_NORMAL);
    expect(colourClash(['#e2703a', '#3a8fe2', '#e47a40'], 1)).toBeNull();
  });

  it('respects the Colour vision setting: apart to most eyes, alike with red-green colour vision', () => {
    // Tide and Violet: clear apart normally, nearly the same to a deuteranope.
    const pair = [DEFAULTS[1]!, DEFAULTS[4]!];
    expect(colourClash(pair, 1, 'default')).toBeNull();
    const rg = colourClash(pair, 1, 'redgreen');
    expect(rg?.view === 'deutan' || rg?.view === 'protan').toBe(true);
    expect(colourClash(pair, 1, 'tritan')).toBeNull();
    expect(colourClashes(pair, 'redgreen')).toHaveLength(1);
  });

  it('lists each clashing pair once, worst first', () => {
    const list = colourClashes(['#e2703a', '#e2763a', '#3a8fe2', '#3a95e2'], 'default');
    expect(list.map((c) => `${c.team}-${c.other}`).sort()).toEqual(['0-1', '2-3']);
    expect(list[0]!.delta).toBeLessThanOrEqual(list[1]!.delta + 1e-9);
  });
});

describe('the nudge', () => {
  it('moves a close colour to the nearest one that reads apart, and leaves a clear one alone', () => {
    const colors = ['#e2703a', '#e07040'];
    const out = nudgeColour(colors, 1);
    expect(out).not.toBe(colors[1]);
    expect(clear([colors[0]!, out], 1, 'default')).toBe(true);
    // Not far: just past the bar, not to the far side of the wheel.
    expect(seenDelta(out, colors[0]!, null)).toBeLessThan(CLOSE_NORMAL + 8);
    expect(nudgeColour(DEFAULTS.slice(0, 6), 3)).toBe(DEFAULTS[3]);
  });

  it('clears every other team with eight teams, under each setting', () => {
    for (const v of ['default', 'redgreen', 'tritan'] as const) {
      // Seven far-apart colours (the setting's own safe ones where it has them) and an eighth on top of the second.
      const base = v === 'default' ? DEFAULTS.slice(1, 8) : TEAM_SAFE_COLOURS[v].slice(0, 7);
      const colors = [...base, base[1]!];
      expect(colourClash(colors, 7, v)).not.toBeNull();
      const out = nudgeColour(colors, 7, v);
      const next = [...base, out];
      // The safe lists lean on symbols past the first few, so they may not clear each other; the nudged one must do no
      // worse than the closest the list itself manages.
      if (v === 'default') expect(clear(next, 7, v)).toBe(true);
      else {
        const views = visionViews(v);
        const worst = (k: number, list: readonly string[]) => Math.min(...views.flatMap((view) => list.map((c, j) => (j === k ? Infinity : seenDelta(list[k]!, c, view) - (view ? CLOSE_SIMULATED : CLOSE_NORMAL)))));
        expect(worst(7, next)).toBeGreaterThan(worst(7, colors));
      }
    }
  });

  it('turns the hue first and keeps the colour as bright (owner, 2026-12-14: orange to another bright colour, not a dark mustard)', () => {
    // An orange beside another orange: the nudge turns it round the wheel at the same lightness and colourfulness.
    const colors = ['#ff5a36', '#ff8c42'];
    const out = nudgeColour(colors, 1);
    expect(clear([colors[0]!, out], 1, 'default')).toBe(true);
    const [L0, a0, b0] = oklab(hexRgb(colors[1]!));
    const [L1, a1, b1] = oklab(hexRgb(out));
    expect(Math.abs(L1 - L0)).toBeLessThan(0.03);
    expect(Math.hypot(a1, b1)).toBeGreaterThan(Math.hypot(a0, b0) * 0.8);
    // The wheel flow's case: Embers' orange on a second team goes to a bright amber, not the dark mustard of the same
    // lightness (lifted towards yellow's own brightest).
    const amber = nudgeColour(['#e2703a', '#e2723a'], 1);
    expect(clear(['#e2703a', amber], 1, 'default')).toBe(true);
    expect(oklab(hexRgb(amber))[0]).toBeGreaterThan(oklab(hexRgb('#e2723a'))[0] + 0.05);
    // And for every pair of the owner's reference colours that clash, the nudged colour is never darker (at most a
    // little above its lightness, where its new hue's brightest sits higher) and keeps most of its colour.
    for (const a of TEAM_WHEEL_PRESETS)
      for (const b of TEAM_WHEEL_PRESETS) {
        if (a === b || !colourClash([a.color, b.color], 1)) continue;
        const n = nudgeColour([a.color, b.color], 1);
        expect(clear([a.color, n], 1, 'default'), `${a.name} / ${b.name}`).toBe(true);
        const [Lb, ab, bb] = oklab(hexRgb(b.color));
        const [Ln, an, bn] = oklab(hexRgb(n));
        if (Math.hypot(ab, bb) < 0.04) continue;
        expect(Ln - Lb, `${a.name} / ${b.name} → ${n}: lightness`).toBeGreaterThan(-0.03);
        expect(Ln - Lb, `${a.name} / ${b.name} → ${n}: lightness`).toBeLessThan(0.2);
        expect(Math.hypot(an, bn), `${a.name} / ${b.name} → ${n}: colour`).toBeGreaterThan(Math.hypot(ab, bb) * 0.75);
      }
  });

  it('gives a grey some colour or light when that is what separates it', () => {
    const colors = ['#b8b8b8', '#bcbcbc'];
    const out = nudgeColour(colors, 1);
    expect(clear([colors[0]!, out], 1, 'default')).toBe(true);
  });
});

describe('the wheel', () => {
  it('HSL round-trips the palette', () => {
    for (const c of DEFAULTS) expect(hslToHex(hexToHsl(c))).toBe(c);
  });

  it('hue 0 at the top going clockwise, saturation out to the edge', () => {
    expect(wheelPoint(0, -50, 50)).toEqual({ h: 0, s: 1 });
    expect(wheelPoint(50, 0, 50).h).toBeCloseTo(90);
    expect(wheelPoint(0, 25, 50)).toEqual({ h: 180, s: 0.5 });
    expect(wheelPoint(-80, 0, 50)).toEqual({ h: 270, s: 1 });
    const p = wheelSpot(90, 0.5);
    expect(p.x).toBeCloseTo(0.5);
    expect(p.y).toBeCloseTo(0);
  });

  it('reads typed hex loosely', () => {
    expect(cleanHex('E2703A')).toBe('#e2703a');
    expect(cleanHex(' #3a8fe2 ')).toBe('#3a8fe2');
    expect(cleanHex('#3a8f')).toBeNull();
    expect(cleanHex('red')).toBeNull();
  });

  it('OKLCH back to the screen stays in its colours', () => {
    const [L, a, b] = oklab(hexRgb('#3a8fe2'));
    const back = oklchRgb(L, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI);
    expect(back.map(Math.round)).toEqual([0x3a, 0x8f, 0xe2]);
    for (const v of oklchRgb(0.7, 0.4, 140)) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(255);
  });
});
