import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { FLAG_DROPPED, type GameEvent, type Vec3 } from '@tiletrigger/shared';
import { SOUNDS, type AudioSystem, type PlayOptions } from '../src/audio/audio.ts';
import { Hud } from '../src/game/hud.ts';
import { rewoundLevel } from '../src/game/hurtVignette.ts';
import { spawnedIn } from '../src/game/interpolation.ts';
import { ModeHud } from '../src/game/modeHud.ts';
import { REWIND_ARM_MS, RewindDial, RewindFx, handAngle, irisPoints, trailOf } from '../src/game/rewindMine.ts';
import { REWIND_SOUNDS, SessionAudio, pickupSoundOf, weaponSoundIds } from '../src/game/sessionAudio.ts';
import { CAPTION_RULES, captionRule } from '../src/game/soundCaptions.ts';

const v = (x: number, y = 0, z = 0): Vec3 => ({ x, y, z });
const scene = () => new Scene(new NullEngine());
afterEach(() => vi.restoreAllMocks());

describe('the Rewind Mine lying there', () => {
  it('is shut while it arms and open once it has, its hand stepping backwards a mark a second', () => {
    const s = scene();
    const d = new RewindDial(s, 1, new TransformNode('mine', s));
    const hole = () => {
      const at = (s.getMeshByName('rewind_1_iris') as Mesh).getVerticesData(VertexBuffer.PositionKind)!;
      return Math.hypot(at[6]!, at[8]!);
    };
    d.update(REWIND_ARM_MS / 2, 0, false);
    expect(hole()).toBeCloseTo(0, 5);
    expect(s.getMeshByName('rewind_1_grains')!.isEnabled()).toBe(false);
    expect(s.getMeshByName('rewind_1_reach_pale')!.isEnabled()).toBe(false);
    d.update(REWIND_ARM_MS + 1900, 0, false);
    expect(hole()).toBeGreaterThan(0.08);
    expect(s.getMeshByName('rewind_1_grains')!.isEnabled()).toBe(true);
    expect(s.getMeshByName('rewind_1_reach_pale')!.isEnabled()).toBe(true);
    const third = (Math.PI * 2) / 3;
    expect(handAngle(1.9) - handAngle(0.9)).toBeCloseTo(third, 5);
    expect(handAngle(3.9) - handAngle(0.9)).toBeCloseTo(third * 3, 5);
    // Against the clock: seen from above (+x right, +z up), a growing angle about y turns with it.
    expect(s.getTransformNodeByName('rewind_1_hand')!.rotation.y).toBeLessThan(0);
    expect(irisPoints(1).every(Number.isFinite)).toBe(true);
  });

  it('its grains stand still with Reduce flashing', () => {
    const s = scene();
    const d = new RewindDial(s, 1, new TransformNode('mine', s));
    const grains = s.getMeshByName('rewind_1_grains') as Mesh;
    const at = (now: number, calm: boolean) => {
      d.update(REWIND_ARM_MS + 5000, now, calm);
      return grains.thinInstanceGetWorldMatrices().map((m) => m.m[13]!.toFixed(4)).join();
    };
    expect(at(1000, true)).toBe(at(2300, true));
    grains.thinInstanceRefreshBoundingInfo();
    (grains as unknown as { _thinInstanceDataStorage: { worldMatrices: unknown } })._thinInstanceDataStorage.worldMatrices = null;
    const a = at(1000, false);
    (grains as unknown as { _thinInstanceDataStorage: { worldMatrices: unknown } })._thinInstanceDataStorage.worldMatrices = null;
    expect(at(2300, false)).not.toBe(a);
  });
});

describe('its moments', () => {
  it('the way back: three shapes and arrows from where they stood to where they stand, none in their own eyes', () => {
    const way = trailOf({ from: v(0), to: v(0, 0, 9) })!;
    expect(way.ghosts.map((g) => g.z)).toEqual([0, 9 * 0.33, 9 * 0.66]);
    expect(trailOf({ from: v(0), to: v(0, 0, 5) })!.ghosts).toHaveLength(2);
    expect(way.yaw).toBeCloseTo(0);
    expect(way.chevrons.length).toBeGreaterThan(5);
    expect(way.chevrons.every((c, i) => !i || c.z > way.chevrons[i - 1]!.z)).toBe(true);
    expect(Math.max(...way.chevrons.map((c) => c.z))).toBeLessThan(7.3);
    expect(trailOf({ from: v(0), to: v(0.3) })).toBeNull();
    expect(trailOf({ from: v(0), to: v(1.5) })!.ghosts).toHaveLength(1);
  });

  it('back: a trail; nobody could go, shot, or taken up: none; and all of it is gone afterwards', () => {
    const s = scene();
    const fx = new RewindFx(s);
    fx.warm();
    const meshes = s.meshes.length;
    fx.went(v(0), [], 1, false);
    fx.went(v(5), [], 0, true);
    expect(fx.counts).toEqual({ back: 0, none: 1, pop: 1, down: 0, trails: 0 });
    fx.went(v(9), [{ from: v(9), to: v(9, 0, 8) }], 0, false);
    expect(fx.counts).toMatchObject({ back: 1, trails: 1 });
    // The mines that said how they ended leave the match: nothing more. One that says nothing winds down.
    for (const x of [0, 5, 9]) fx.gone(v(x));
    expect(fx.counts.down).toBe(0);
    fx.gone(v(20));
    expect(fx.counts.down).toBe(1);
    fx.update(performance.now() + 300);
    expect(fx.active).toBeGreaterThan(0);
    fx.update(performance.now() + 5000);
    expect(fx.active).toBe(0);
    expect(s.meshes.length).toBe(meshes);
  });
});

describe('for whoever it sends back', () => {
  it('others are drawn at the new place at once', () => {
    const p = [0, 0, 0] as [number, number, number];
    expect(spawnedIn([{ e: 'rewind', s: 1, p, t: [[4, p, p], [5, p, p]], none: [6] }])).toEqual([4, 5]);
    expect(spawnedIn([{ e: 'rewind', s: 1, p, t: [], pop: 1 }])).toBeUndefined();
  });

  it('the tint comes once, holds, and goes; gentler with Reduce flashing', () => {
    for (const calm of [false, true]) {
      const levels = Array.from({ length: 140 }, (_, i) => rewoundLevel(i * 10, calm));
      const top = levels.indexOf(Math.max(...levels));
      expect(levels.every((l, i) => !i || (i <= top ? l >= levels[i - 1]! : l <= levels[i - 1]! + 1e-9))).toBe(true);
      expect(levels.at(-1)).toBe(0);
      expect(Math.max(...levels)).toBe(calm ? 0.6 : 1);
    }
  });
});

describe('it is heard', () => {
  const heard = (ev: object) => {
    const played: { id: string; opts: PlayOptions }[] = [];
    const sfx = new SessionAudio({ play: (id: string, opts: PlayOptions = {}) => played.push({ id, opts }) } as unknown as AudioSystem, () => 0);
    sfx.event(ev as GameEvent, () => [], 0);
    return played.map((p) => p.id);
  };
  it('sent back, no place, shot; quiet when nobody was left on it', () => {
    const p = [0, 0, 0];
    expect(heard({ e: 'rewind', s: 1, p, t: [[3, p, p]] })).toEqual([REWIND_SOUNDS.back]);
    expect(heard({ e: 'rewind', s: 1, p, t: [], none: [3] })).toEqual([REWIND_SOUNDS.none]);
    expect(heard({ e: 'rewind', s: 1, p, t: [], pop: 1 })).toEqual([REWIND_SOUNDS.pop]);
    expect(heard({ e: 'rewind', s: 1, p, t: [] })).toEqual([]);
  });
  it('every one is in the game, loads with the match and has a caption; its pickup has its own', () => {
    for (const id of Object.values(REWIND_SOUNDS)) {
      expect(SOUNDS[id], id).toBeDefined();
      expect(weaponSoundIds().has(id), id).toBe(true);
      expect(CAPTION_RULES[captionRule(id)]?.text, id).toMatch(/Rewind/);
    }
    expect(pickupSoundOf('core.rewind_mines')).toBe('pickup.rewind');
    expect(pickupSoundOf('core.inverter_mines')).toBe('pickup.throwable');
  });
});

describe('what its player is told', () => {
  const hud = () => {
    const said: string[] = [];
    const h = Object.create(Hud.prototype) as Hud;
    Object.assign(h, { rewoundNow: false, rewoundLoss: false, badge: (sign: string, more: string) => said.push(`${sign} ${more}`.trim()), healthBar: { style: {}, parentElement: null }, hpShown: 0 });
    // (The bar's own drawing left out: only what is told about the change.)
    const health = (hp: number) => {
      const r = h as unknown as { rewoundNow: boolean; hpShown: number; tellRewound(by: number): void };
      if (r.rewoundNow) r.tellRewound(hp - r.hpShown);
      r.hpShown = hp;
    };
    return { h, said, health };
  };
  it('which way their health went and by how much; nowhere to go says so', () => {
    const { h, said, health } = hud();
    health(40);
    h.rewound(true);
    health(100);
    h.rewound(true);
    health(55);
    h.rewound(true);
    health(55);
    h.rewound(false);
    expect(said).toEqual(['⟲ 3 s ▲ 60', '⟲ 3 s ▼ 45', '⟲ 3 s', '⟲ ✕ no place free']);
  });
  it('less health from it is no hit; the next loss is one again', () => {
    const { h, health } = hud();
    const left = () => (h as unknown as { rewoundLoss: boolean }).rewoundLoss;
    health(90);
    h.rewound(true);
    health(45);
    expect(left()).toBe(true);
    h.hurt(null, 45);
    expect(left()).toBe(false);
  });
});

describe('the flag dropped at it', () => {
  const setup = (me = 3) => {
    const said: string[] = [];
    const rings: (Vec3 | null)[] = [];
    const m = Object.create(ModeHud.prototype) as ModeHud;
    Object.assign(m, { dropped: null, retake: null, retakeShown: false, teams: [{ id: 'a' }, { id: 'b' }], md: { fl: [[1, FLAG_DROPPED, 5, 0, 5]] }, slot: () => me, hud: { showMessage: (t: string) => said.push(t), pickup: (t: string) => said.push(t), name: String, team: () => ({ id: 'a' }) }, view: { retakeRing: (_s: number, at: Vec3 | null) => rings.push(at) }, btWait: () => {} });
    const x = m as unknown as { event(e: object): void; showRetake(eye: Vec3 | null): void };
    const p = [5, 0, 5];
    const drop = { e: 'flag', a: 'drop', s: me, team: 'b' };
    return { m: x, said, rings, drop, back: (slot = me) => ({ e: 'rewind', s: 9, p, t: [[slot, p, p]] }) };
  };
  const tell = (s: ReturnType<typeof setup>, ...evs: object[]) => {
    for (const e of evs) s.m.event(e);
  };
  it('its carrier has the ring until they have stepped out of it once', () => {
    const s = setup();
    tell(s, s.drop, s.back());
    expect(s.said).toContain('Flag dropped: carried under 3 s');
    s.m.showRetake(v(5, 1.6, 5.8));
    expect(s.rings.at(-1)).toEqual(v(5, 0, 5));
    s.m.showRetake(v(5, 1.6, 7));
    expect(s.rings.at(-1)).toBeNull();
    const n = s.rings.length;
    s.m.showRetake(v(5, 1.6, 5));
    expect(s.rings).toHaveLength(n);
  });
  it('nobody has it who only saw it, dropped it otherwise, or went back without one', async () => {
    const seen = setup();
    tell(seen, seen.drop, seen.back(4));
    const without = setup();
    tell(without, without.back());
    const before = setup();
    tell(before, before.drop);
    await Promise.resolve();
    tell(before, before.back());
    for (const s of [seen, without, before]) {
      s.m.showRetake(v(5, 1.6, 5));
      expect(s.rings).toEqual([]);
    }
  });
});
