import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FX_CLOAK, FX_PHANTOM, FX_PROTECTED, POWERUP_OVERDRIVE_BIT, POWERUP_SPEED_BIT } from '@tiletrigger/shared';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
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

/** One clock for everything a case plays: a frame moves it on by a sixtieth of a second. */
let at = 1000;
const engines: NullEngine[] = [];
beforeEach(() => void vi.spyOn(performance, 'now').mockImplementation(() => at));
afterEach(() => {
  vi.restoreAllMocks();
  set.calm = false;
  for (const e of engines.splice(0)) e.dispose();
});

/**
 * A fighter other players see, a figure of two opaque materials, in the real updateAvatars, toCorpse, retireAvatar and
 * disposeAvatar of a bare view. Stood in for: the fall itself (startRagdoll gives them one) and what isn't about how the
 * figure is drawn (the gun, the tag, the clips).
 */
function inPlay(loaded = true) {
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
    mat.albedoTexture = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene);
    m.material = mat;
    return m;
  });
  const own = meshes.map((m) => m.material as PBRMaterial);
  const anim = Object.create(CharacterAnimator.prototype) as CharacterAnimator;
  const stands: Record<string, unknown> = {
    ch: { root: figure, meshes }, posed: true, stepAt: () => true, update: () => undefined, setDormant: () => undefined, dispose: () => undefined,
    // (As the real one leaves them, characterAnimator.ts.)
    standBy: () => meshes.forEach((m) => (m.visibility = 1)),
  };
  for (const [k, value] of Object.entries(stands)) Object.defineProperty(anim, k, { value });
  const avatar = (look: string): Record<string, unknown> => ({ slot: 3, root: new TransformNode('avatar', scene), mat: new PBRMaterial('capsule', scene), placeholder: { setEnabled: () => undefined }, specKey: look, weaponSlot: 0, vel: { x: 0, z: 0 }, wasAlive: true });
  const a: Record<string, unknown> = { ...avatar('{}'), root, ...(loaded ? { anim } : {}) };
  const seat = { index: 0 };
  const view = Object.create(GameView.prototype) as GameView;
  const bodyPool = new Map<string, CharacterAnimator[]>();
  const corpses: { a: object }[] = [];
  Object.assign(view, {
    scene, seat, seats: [seat], seatSlots: [-1], avatars: new Map([[3, a]]), lyingDead: new Set(), corpses, bodyPool, pooled: new Map(), nearInView: [], avatarFrame: 0, mostPoses: 0, remoteRigs: 0, fpMode: 'arms',
    atmosphere: { castsShadows: false, shadowless: new Set() }, retiring: new FrameSpread(1000, 20), lasting: { want: () => undefined }, statusFx: { worn: () => false, ask: () => undefined, flush: () => undefined },
    physics: {}, deathsToStart: () => new Set([3]), startRagdoll: (_: number, body: { ragdoll?: object }) => void (body.ragdoll = { dispose: () => undefined }),
    ziplines: [], ladders: [], smoke: [], floating: new Map(), leaderSlots: new Set(), rankUps: new Map(), poseCheckAt: Infinity, createAvatar: (_slot: number, _spec: object, look: string) => avatar(look),
    ...Object.fromEntries(['setAvatarWeapon', 'setAvatarPair', 'setAvatarShield', 'setTag', 'drawTags', 'sharpenNear', 'buildFpArms', 'bodyArrived'].map((k) => [k, () => undefined])),
  });
  const v = view as unknown as { retireAvatar(a: object): void };
  const frame = (poses: object[], localSlot = -1, look: object = {}) => {
    at += 1000 / 60;
    view.updateAvatars(poses as never, localSlot, () => look as never, false, () => '#3b82f6');
  };
  const pose = (powerups = 0, status = 0, alive = true) => ({ slot: 3, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, alive, grounded: true, weapon: 0, powerups, status });
  return {
    scene, meshes, own,
    /** The model has loaded. */
    arrive: () => void (a.anim = anim),
    /** `seconds` at 60 frames a second with these power-ups and signs on it; each frame's glow on the body, as drawn. */
    play(seconds: number, powerups = 0, status = 0): Color3[] {
      const out: Color3[] = [];
      for (let i = 0; i < Math.round(seconds * 60); i++) {
        frame([pose(powerups, status)]);
        const [skin, clothes] = meshes.map((m) => (m.material as PBRMaterial).emissiveColor.clone());
        expect(skin!.equals(clothes!)).toBe(true);
        out.push(skin!);
      }
      return out;
    },
    /** Killed: the frame the body is handed to its fall. */
    kill: () => frame([pose(0, 0, false)]),
    /** The body has sunk away, or they left: put away over the next frames. */
    putAway: () => {
      if (corpses.length) v.retireAvatar(corpses.shift()!.a);
      for (let i = 0; i < 6; i++) frame([]);
    },
    /** You, in first person now, with another look. */
    changeOwnLook: () => frame([pose()], 3, { look: 'another' }),
    /** How the figure is drawn: how much of it, and whether in its own materials. */
    drawn: () => meshes.map((m, i) => [m.visibility, m.material === own[i] ? 'its own' : m.material!.name]),
    /** Which of its materials glow, the see-through copies too. */
    lit: () => scene.materials.filter((m): m is PBRMaterial => m instanceof PBRMaterial && /^(skin|clothes)/.test(m.name) && !m.emissiveColor.equals(Color3.Black())).map((m) => m.name),
    pooled: () => [...bodyPool.values()].flat().length,
  };
}

/**
 * OWN-GLOW: the live update wrote a fighter's glow twice in a frame, and the second write won: Overdrive's gold stood
 * still at a strength of its own instead of swelling (docs/LOOK.md, "Power-ups on a body"), and the spawn shield's blue
 * went out as a power-up was picked up under it, or as the model came in. The real updateAvatars, frame by frame.
 */
describe("a living fighter's glow", () => {
  const gold = Color3.FromHexString('#ffc83a');
  const last = (l: Color3[]) => l[l.length - 1]!.asArray();
  const near = (got: number[], want: number[]) => got.forEach((x, i) => expect(x).toBeCloseTo(want[i]!, 6));

  it("swells and settles in Overdrive's gold, slower than once a second, never a jump", () => {
    const shares = inPlay().play(5, POWERUP_OVERDRIVE_BIT).map((c) => c.r / gold.r);
    expect(Math.min(...shares)).toBeCloseTo(0.32, 3);
    expect(Math.max(...shares)).toBeCloseTo(0.512, 3);
    expect(Math.max(...shares.slice(1).map((s, i) => Math.abs(s - shares[i]!)))).toBeLessThan(0.04);
    // Four swells in five seconds: how often it comes up through the middle.
    expect(shares.slice(1).filter((s, i) => shares[i]! < 0.416 && s >= 0.416)).toHaveLength(4);
  });

  it('is held still in the middle with Reduce flashing', () => {
    set.calm = true;
    for (const c of inPlay().play(2, POWERUP_OVERDRIVE_BIT)) expect(c.r / gold.r).toBeCloseTo(0.416, 3);
  });

  it("keeps the spawn shield's blue as a power-up is picked up under it", () => {
    const f = inPlay();
    const blue = last(f.play(1, 0, FX_PROTECTED));
    expect(blue[2]).toBeGreaterThan(0.05);
    const speed = last(inPlay().play(1, POWERUP_SPEED_BIT));
    near(last(f.play(1, POWERUP_SPEED_BIT, FX_PROTECTED)), blue.map((x, i) => x + speed[i]!));
    near(last(f.play(1, POWERUP_SPEED_BIT)), speed);
    expect(last(f.play(1))).toEqual([0, 0, 0]);
  });

  it("has the spawn shield's blue from the frame its model comes in", () => {
    const f = inPlay(false);
    f.play(1, 0, FX_PROTECTED);
    f.arrive();
    const [first] = f.play(1 / 60, 0, FX_PROTECTED);
    near(first!.asArray(), last(inPlay().play(1, 0, FX_PROTECTED)));
  });
});

/**
 * SEE-THROUGH-STAYS: a cloaked Shade or a fighter in Phantom wears blended copies of its materials. Killed like that it
 * lay there see-through (6 or 12 % drawn for an enemy: nobody was seen to fall), and the pool handed the copies to the
 * next fighter of its look, drawn without depth. And a glow that ended or began while they were see-through was on, or
 * missing from, the materials they turned solid in.
 */
describe('a see-through fighter', () => {
  const SOLID = [[1, 'its own'], [1, 'its own']];
  const last = (l: Color3[]) => l[l.length - 1]!.asArray();

  for (const [name, sign, seen] of [['cloaked', FX_CLOAK, 0.35], ['in Phantom', FX_PHANTOM, 0.4]] as const) for (const [worn, power] of [['', 0], [' with Speed on', POWERUP_SPEED_BIT]] as const) {
    it(`${name}${worn}, killed: the body falls solid, in its own materials and unlit, and the pool hands on such a one`, () => {
      const f = inPlay();
      f.play(1, power, sign);
      expect(f.drawn()).toEqual([[seen, 'skin_ghost'], [seen, 'clothes_ghost']]);
      f.kill();
      expect(f.drawn()).toEqual(SOLID);
      expect(f.lit()).toEqual([]);
      f.putAway();
      expect(f.pooled()).toBe(1);
      expect(f.drawn()).toEqual(SOLID);
      expect(f.lit()).toEqual([]);
    });

    it(`${name}${worn}, gone from the match: the pool hands on a solid body in its own materials, unlit`, () => {
      const f = inPlay();
      f.play(1, power, sign);
      f.putAway();
      expect(f.pooled()).toBe(1);
      expect(f.drawn()).toEqual(SOLID);
      expect(f.lit()).toEqual([]);
    });
  }

  it('that is your own, with another look in first person: the pool hands on a solid one too', () => {
    const f = inPlay();
    f.play(1, POWERUP_SPEED_BIT, FX_CLOAK);
    f.changeOwnLook();
    expect(f.pooled()).toBe(1);
    expect(f.drawn()).toEqual(SOLID);
    expect(f.lit()).toEqual([]);
  });

  it('glows as it should once it is solid again', () => {
    const f = inPlay();
    f.play(1, 0, FX_PROTECTED);
    f.play(0.5, 0, FX_PROTECTED | FX_CLOAK);
    f.play(1, 0, FX_CLOAK);
    expect(last(f.play(0.5)), 'the shield ended under the cloak').toEqual([0, 0, 0]);
    f.play(0.5, 0, FX_CLOAK);
    f.play(0.5, POWERUP_SPEED_BIT, FX_CLOAK);
    expect(last(f.play(0.5, POWERUP_SPEED_BIT)), 'Speed was picked up under the cloak').toEqual(last(inPlay().play(1, POWERUP_SPEED_BIT)));
    expect(last(f.play(0.5))).toEqual([0, 0, 0]);
    expect(last(f.play(0.5, 0, FX_CLOAK)), 'cloaked again, nothing on them').toEqual([0, 0, 0]);
  });

  it('takes its see-through copies with it when its body is thrown away', () => {
    const f = inPlay();
    const count = () => [f.scene.materials.length, f.scene.textures.length];
    const [materials, textures] = count() as [number, number];
    f.play(0.5, 0, FX_CLOAK);
    f.play(0.5);
    expect(count()).toEqual([materials + 2, textures + 2]);
    // (A thrown-away body frees its own materials: characters.ts, OwnedAssets.)
    for (const m of f.own) m.dispose();
    expect(count()).toEqual([materials - 2, textures]);
  });
});
