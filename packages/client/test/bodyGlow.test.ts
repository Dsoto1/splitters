import { afterEach, describe, expect, it } from 'vitest';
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
