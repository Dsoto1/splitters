import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FX_PROTECTED, POWERUP_OVERDRIVE_BIT, POWERUP_SPEED_BIT } from '@tiletrigger/shared';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CharacterAnimator } from '../src/game/characterAnimator.ts';
import { FrameSpread } from '../src/game/frameSpread.ts';
import { setGlow } from '../src/game/glow.ts';
import { GameView } from '../src/game/view.ts';

const set = vi.hoisted(() => ({ calm: false }));
vi.mock('../src/game/reduceFlashing.ts', async (orig) => ({ ...(await orig<object>()), reduceFlashing: () => set.calm }));

/**
 * GLOW-STAYS: a fighter killed with a power-up on, or under the spawn shield, lay there lit for as long as the body lay,
 * and the body pool handed the lit figure to the next fighter of that look. The real hand-over (toCorpse) and putting
 * away (retireAvatar) of a bare GameView, on a stand-in with a figure of two materials.
 */
describe("a fallen or leaving fighter's glow", () => {
  const engines: NullEngine[] = [];
  afterEach(() => {
    for (const e of engines.splice(0)) e.dispose();
  });

  const GOLD = Color3.FromHexString('#ffc040').scale(0.5);

  function fighter(glow: Color3 | null) {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const view = Object.create(GameView.prototype) as GameView;
    Object.assign(view, {
      scene,
      avatars: new Map(),
      corpses: [],
      lyingDead: new Set(),
      atmosphere: { shadowless: new Set() },
      seat: {},
      bodyPool: new Map(),
      pooled: new Map(),
      mostPoses: 0,
      retiring: new FrameSpread(1000, 20),
    });
    const v = view as unknown as { avatars: Map<number, object>; toCorpse(slot: number, a: object): void; retireAvatar(a: object): void; retiring: { run(): number }; bodyPool: Map<string, CharacterAnimator[]> };
    const root = new TransformNode('avatar', scene);
    const figure = new TransformNode('figure', scene);
    figure.parent = root;
    const meshes = ['skin', 'clothes'].map((name) => {
      const m = CreateBox(name, { size: 1 }, scene);
      m.parent = figure;
      m.material = new PBRMaterial(name, scene);
      if (glow) setGlow(m.material as PBRMaterial, glow);
      return m;
    });
    const anim = Object.create(CharacterAnimator.prototype) as CharacterAnimator;
    Object.assign(anim, { ch: { root: figure, meshes }, standBy: () => undefined, dispose: () => undefined });
    const a = { root, anim, mat: new PBRMaterial('capsule', scene), specKey: 'look', ...(glow ? { charGlow: true } : {}) };
    v.avatars.set(3, a);
    return { v, a, lit: () => meshes.some((m) => !(m.material as PBRMaterial).emissiveColor.equals(Color3.Black())) };
  }

  it('goes out when it is handed over as a body', () => {
    const { v, a, lit } = fighter(GOLD);
    expect(lit()).toBe(true);
    v.toCorpse(3, a);
    expect(lit()).toBe(false);
  });

  it('goes out when it is put away, so the pool hands on a dark figure', () => {
    const { v, a, lit } = fighter(GOLD);
    v.retireAvatar(a);
    for (let i = 0; i < 5; i++) v.retiring.run();
    expect(v.bodyPool.get('look')).toHaveLength(1);
    expect(lit()).toBe(false);
  });

  it("never touches a figure that wasn't lit: what it was made with stays", () => {
    const { v, a } = fighter(null);
    const visor = (a.anim.ch.meshes[0]!.material as PBRMaterial).emissiveColor;
    visor.set(0.1, 0.4, 0.2);
    v.toCorpse(3, a);
    expect(visor.asArray()).toEqual([0.1, 0.4, 0.2]);
  });
});

/**
 * OWN-GLOW: the live update wrote a fighter's glow twice in a frame, and the second write won: Overdrive's gold stood
 * still at a strength of its own instead of swelling (docs/LOOK.md, "Power-ups on a body"), and the spawn shield's blue
 * went out as a power-up was picked up under it, or as the model came in. The real updateAvatars, frame by frame, on a
 * bare view with one fighter other players see, a figure of two opaque materials.
 */
describe("a living fighter's glow", () => {
  const DONE = new Error("the fighter is drawn: the rest of updateAvatars is not this test's");
  const engines: NullEngine[] = [];
  let at = 1000;
  beforeEach(() => void vi.spyOn(performance, 'now').mockImplementation(() => at));
  afterEach(() => {
    vi.restoreAllMocks();
    set.calm = false;
    for (const e of engines.splice(0)) e.dispose();
  });

  function fighter(loaded = true) {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const root = new TransformNode('avatar', scene);
    const figure = new TransformNode('figure', scene);
    figure.parent = root;
    const meshes = ['skin', 'clothes'].map((name) => {
      const m = CreateBox(name, { size: 1 }, scene);
      m.parent = figure;
      const mat = new PBRMaterial(name, scene);
      mat.transparencyMode = PBRMaterial.PBRMATERIAL_OPAQUE;
      m.material = mat;
      return m;
    });
    const anim = Object.create(CharacterAnimator.prototype) as CharacterAnimator;
    const stands: Record<string, unknown> = { ch: { root: figure, meshes }, posed: true, stepAt: () => true, update: () => undefined, setDormant: () => undefined };
    for (const [k, value] of Object.entries(stands)) Object.defineProperty(anim, k, { value });
    const a: Record<string, unknown> = { slot: 3, root, mat: new PBRMaterial('capsule', scene), placeholder: { setEnabled: () => undefined }, specKey: '{}', weaponSlot: 0, vel: { x: 0, z: 0 }, wasAlive: true, ...(loaded ? { anim } : {}) };
    const seat = { index: 0 };
    const view = Object.create(GameView.prototype) as GameView;
    Object.assign(view, {
      scene, seat, seats: [seat], seatSlots: [-1], avatars: new Map([[3, a]]), lyingDead: new Set(), nearInView: [], avatarFrame: 0, mostPoses: 0,
      atmosphere: { castsShadows: false, shadowless: new Set() }, retiring: { run: () => undefined }, deathsToStart: () => new Set(), lasting: { want: () => undefined },
      statusFx: { worn: () => false, ask: () => undefined, flush: () => { throw DONE; } }, ziplines: [], smoke: [], leaderSlots: new Set(), rankUps: new Map(),
      setAvatarWeapon: () => undefined, setAvatarPair: () => undefined, setAvatarShield: () => undefined, setTag: () => undefined,
    });
    return {
      /** The model has loaded. */
      arrive: () => void (a.anim = anim),
      /** `seconds` at 60 frames a second with these power-ups and signs on it; each frame's glow on the body, as drawn. */
      play(seconds: number, powerups = 0, status = 0): Color3[] {
        const out: Color3[] = [];
        for (let i = 0; i < Math.round(seconds * 60); i++) {
          at += 1000 / 60;
          try {
            view.updateAvatars([{ slot: 3, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, alive: true, grounded: true, weapon: 0, powerups, status } as never], -1, () => ({}) as never, false, () => '#3b82f6');
          } catch (e) {
            if (e !== DONE) throw e;
          }
          const [skin, clothes] = meshes.map((m) => (m.material as PBRMaterial).emissiveColor.clone());
          expect(skin!.equals(clothes!)).toBe(true);
          out.push(skin!);
        }
        return out;
      },
    };
  }
  const gold = Color3.FromHexString('#ffc83a');
  const last = (l: Color3[]) => l[l.length - 1]!.asArray();
  const near = (got: number[], want: number[]) => got.forEach((x, i) => expect(x).toBeCloseTo(want[i]!, 6));

  it("swells and settles in Overdrive's gold, slower than once a second, never a jump", () => {
    const shares = fighter().play(5, POWERUP_OVERDRIVE_BIT).map((c) => c.r / gold.r);
    expect(Math.min(...shares)).toBeCloseTo(0.32, 3);
    expect(Math.max(...shares)).toBeCloseTo(0.512, 3);
    expect(Math.max(...shares.slice(1).map((s, i) => Math.abs(s - shares[i]!)))).toBeLessThan(0.04);
    // Four swells in five seconds: how often it comes up through the middle.
    expect(shares.slice(1).filter((s, i) => shares[i]! < 0.416 && s >= 0.416)).toHaveLength(4);
  });

  it('is held still in the middle with Reduce flashing', () => {
    set.calm = true;
    for (const c of fighter().play(2, POWERUP_OVERDRIVE_BIT)) expect(c.r / gold.r).toBeCloseTo(0.416, 3);
  });

  it("keeps the spawn shield's blue as a power-up is picked up under it", () => {
    const f = fighter();
    const blue = last(f.play(1, 0, FX_PROTECTED));
    expect(blue[2]).toBeGreaterThan(0.05);
    const speed = last(fighter().play(1, POWERUP_SPEED_BIT));
    near(last(f.play(1, POWERUP_SPEED_BIT, FX_PROTECTED)), blue.map((x, i) => x + speed[i]!));
    near(last(f.play(1, POWERUP_SPEED_BIT)), speed);
    expect(last(f.play(1))).toEqual([0, 0, 0]);
  });

  it("has the spawn shield's blue from the frame its model comes in", () => {
    const f = fighter(false);
    f.play(1, 0, FX_PROTECTED);
    f.arrive();
    const [first] = f.play(1 / 60, 0, FX_PROTECTED);
    near(first!.asArray(), last(fighter().play(1, 0, FX_PROTECTED)));
  });
});
