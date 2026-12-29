import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import type { CharacterInstance, CharacterLibrary } from '../src/content/characters.ts';
import type { CharacterAnimator as Animator } from '../src/game/characterAnimator.ts';
import { freshWorld } from '../src/game/freshWorld.ts';
import { plantFeet } from '../src/frontend/plantedFeet.ts';
import { wristTwist } from '../src/game/standLegs.ts';

/**
 * The menu's figure stands with both soles on the stage's floor through its whole idle, small, tall or hovering in play (owner,
 * 28 Dec 2026: the feet dangled), at ease: the feet apart, one ahead, the knees soft (owner, 29 Dec 2026: Kringleton stood to attention).
 * Measured on the skin as it is drawn, not at the figure's origin.
 */
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) =>
      real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts),
  };
});

describe("the menu's figure on its feet", () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CharacterLibrary;
  let CharacterAnimator: typeof Animator;
  beforeAll(async () => {
    vi.spyOn(BaseTexture.prototype, 'getSize').mockReturnValue({ width: 256, height: 256 });
    vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(() => Promise.resolve(new Uint8Array(256 * 256 * 4)));
    let patch: () => void;
    ({ CharacterAnimator, patchAnimatables: patch } = await import('../src/game/characterAnimator.ts'));
    patch();
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    engine = new NullEngine();
    scene = new Scene(engine);
    scene.useConstantAnimationDeltaTime = true;
    new FreeCamera('cam', new Vector3(0, 1.5, -20), scene).setTarget(new Vector3(0, 1, 0));
    lib = new CharacterLibrary(scene, { atlas: true });
    // (The first body makes what all of them share.)
    await stand('core.dale', false);
  }, 120000);
  afterAll(() => {
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });

  /** The lowest drawn point (cm over the floor) of the left foot, the right foot and the whole body: skin that hangs mostly on a side's shin, foot or toes. */
  const lowest = (ch: CharacterInstance): [left: number, right: number, all: number] => {
    const low = { l: Infinity, r: Infinity, all: Infinity };
    for (const m of ch.meshes) {
      const bones = m.skeleton?.bones;
      if (!bones || !m.isEnabled() || /_lod/.test(m.name)) continue;
      const [points, of, share] = [VertexBuffer.PositionKind, VertexBuffer.MatricesIndicesKind, VertexBuffer.MatricesWeightsKind].map((k) => m.getVerticesData(k)!) as [number[], number[], number[]];
      const parts = bones.map((b) => ({ name: b.getTransformNode()!.name, world: b.getAbsoluteInverseBindMatrix().multiply(freshWorld(b.getTransformNode()!)) }));
      for (let v = 0; v < points.length / 3; v++) {
        const four = [0, 1, 2, 3].map((k) => v * 4 + k);
        const y = 100 * four.reduce((sum, k) => (share[k]! > 0 ? sum + share[k]! * Vector3.TransformCoordinates(Vector3.FromArray(points, v * 3), parts[of[k]!]!.world).y : sum), 0);
        low.all = Math.min(low.all, y);
        const side = /^(?:calf|foot|ball)\w*_([lr])$/.exec(parts[of[four.reduce((a, b) => (share[b]! > share[a]! ? b : a))]!]!.name)?.[1] as 'l' | 'r' | undefined;
        if (side) low[side] = Math.min(low[side], y);
      }
    }
    return [low.l, low.r, low.all];
  };

  /** How it stands (cm, degrees): the room between the boots, how far the left one is ahead, each knee's bend, and each shin's turn against its foot. */
  const stance = (ch: CharacterInstance) => {
    const inv = freshWorld(ch.root).clone().invert();
    const boot = { l: { x: [] as number[], y: [] as number[], z: [] as number[] }, r: { x: [] as number[], y: [] as number[], z: [] as number[] } };
    for (const m of ch.meshes) {
      const bones = m.skeleton?.bones;
      if (!bones || !m.isEnabled() || /_lod/.test(m.name)) continue;
      const [points, of, share] = [VertexBuffer.PositionKind, VertexBuffer.MatricesIndicesKind, VertexBuffer.MatricesWeightsKind].map((k) => m.getVerticesData(k)!) as [number[], number[], number[]];
      const parts = bones.map((b) => ({ side: /^(?:foot|ball)\w*_([lr])$/.exec(b.getTransformNode()!.name)?.[1] as 'l' | 'r' | undefined, world: b.getAbsoluteInverseBindMatrix().multiply(freshWorld(b.getTransformNode()!)).multiply(inv) }));
      for (let v = 0; v < points.length / 3; v++) {
        const k = [1, 2, 3].reduce((a, b) => (share[v * 4 + b]! > share[a]! ? v * 4 + b : a), v * 4);
        const { side, world } = parts[of[k]!]!;
        if (!side) continue;
        const at = Vector3.TransformCoordinates(Vector3.FromArray(points, v * 3), world).scale(100);
        boot[side].x.push(at.x);
        boot[side].y.push(at.y);
        boot[side].z.push(at.z);
      }
    }
    const ends = (a: number[]) => [a.reduce((x, y) => Math.min(x, y), Infinity), a.reduce((x, y) => Math.max(x, y), -Infinity)] as const;
    const [l, r] = [boot.l, boot.r].map((b) => ({ x: ends(b.x), z: ends(b.z) })) as [{ x: readonly [number, number]; z: readonly [number, number] }, { x: readonly [number, number]; z: readonly [number, number] }];
    const angle = (a: Vector3, b: Vector3) => (Math.acos(Math.min(1, Vector3.Dot(a, b))) * 180) / Math.PI;
    const legs = (['l', 'r'] as const).map((side) => {
      const [hip, knee, ankle] = ['thigh', 'calf', 'foot'].map((n) => freshWorld(ch.joints.get(`${n}_${side}`)!).getTranslation().clone()) as [Vector3, Vector3, Vector3];
      const shin = ankle.subtract(knee).normalize();
      const foot = Quaternion.FromRotationMatrix(freshWorld(ch.joints.get(`foot_${side}`)!).getRotationMatrix());
      return { bend: angle(knee.subtract(hip).normalize(), shin), shin: shin.applyRotationQuaternion(Quaternion.Inverse(foot)) };
    });
    // How far (cm) the two halves of a boot's underside, the inner and the outer one, are from one height.
    const edges = [boot.l, boot.r].map((b) => {
      const mid = (ends(b.x)[0] + ends(b.x)[1]) / 2;
      const half = (keep: (x: number) => boolean) => ends(b.y.filter((_, i) => keep(b.x[i]! - mid)))[0];
      return Math.abs(half((x) => x < -1.5) - half((x) => x > 1.5));
    });
    return { edges, room: Math.max(l.x[0] - r.x[1], r.x[0] - l.x[1]), ahead: (l.z[0] + l.z[1] - r.z[0] - r.z[1]) / 2, middle: (l.x[0] + l.x[1] + r.x[0] + r.x[1]) / 4, legs };
  };
  const ankles = (now: ReturnType<typeof stance>, bound: ReturnType<typeof stance>) => now.legs.map((l, i) => (Math.acos(Math.min(1, Vector3.Dot(l.shin, bound.legs[i]!.shin))) * 180) / Math.PI);

  const JOINTS = [['thigh_l', 'calf_l'], ['calf_l', 'foot_l'], ['thigh_r', 'calf_r'], ['calf_r', 'foot_r']] as const;

  /** Twelve seconds of the idle, turned about all the while, looked at once a second; with a rifle: where the hands are on it at the end (cm). */
  const stand = async (look: string, planted: boolean, armed = false) => {
    const ch = await lib.create({ look }, 'menu');
    const bound = ch.locomotion === 'roll' || !planted ? null : stance(ch);
    const rests = JOINTS.map(([, n]) => ch.joints.get(n)?.rotationQuaternion?.clone());
    if (planted) plantFeet(scene, ch);
    const anim = new CharacterAnimator(scene, ch);
    anim.closeUp = true;
    const gun = new TransformNode('gun', scene);
    gun.rotationQuaternion = Quaternion.Identity();
    if (armed) anim.hold(gun, CORE_WEAPONS['core.rifle']!.view.hold);
    let clock = 5000;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const chance = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const seen: ReturnType<typeof lowest>[] = [];
    const head: Vector3[] = [];
    for (let i = 0; i < 720; i++) {
      clock += 1000 / 60;
      ch.root.rotation.y = i / 90;
      anim.update(1 / 60, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
      scene.render();
      head.push(Vector3.TransformCoordinates(freshWorld(ch.joints.get('Head')!).getTranslation(), freshWorld(ch.root).clone().invert()));
      if (i % 60 === 30) seen.push(lowest(ch));
    }
    now.mockRestore();
    chance.mockRestore();
    const end = bound && stance(ch);
    /** How far (degrees) each knee and ankle is twisted about its own bone from how it was bound: left calf, left foot, right calf, right foot. */
    const twists = JOINTS.map(([of, n], i) => (Math.abs(wristTwist(ch.joints.get(of)!, ch.joints.get(n)!, rests[i]) ?? 0) * 180) / Math.PI);
    const hands = ['hand_r', 'hand_l'].map((n) => Vector3.TransformCoordinates(freshWorld(ch.joints.get(n)!).getTranslation(), freshWorld(gun).clone().invert()).scale(100));
    anim.dispose();
    ch.dispose();
    gun.dispose();
    const middle = head.reduce((a, b) => a.add(b)).scale(1 / head.length);
    return { seen, hands, stood: end && { ...end, ankles: ankles(end, bound!), twists }, sway: 100 * Math.max(...head.map((h) => Vector3.Distance(h, middle))) };
  };
  const listeners = () => [scene.onBeforeAnimationsObservable, scene.onBeforeRenderObservable].map((o) => o.observers.filter((x) => !x._willBeUnregistered).length);

  it.each([
    ['core.elf', 'small'],
    ['core.dale', 'ordinary'],
    ['core.frostvalkyrie', 'tall'],
    ['core.vanguard', 'hovers in play'],
    ['core.botboy', 'hovers in play, small'],
    ['core.cleopatra', 'one of the seven'],
    ['core.elder', 'his wrapped shins show a twist first'],
    ['core.santa', 'bound with his boots side by side'],
    ['core.t350', 'a robot, its shins stiff'],
    ['core.t350_disco', 'its variant, whose shins bend like skin'],
  ])('%s (%s): both soles on the floor all the while', async (look) => {
    const before = listeners();
    const { seen, sway, stood } = await stand(look, true);
    for (const [left, right, all] of seen) {
      // (Within a centimetre, 3 pixels of the stage at 1600 × 900: a boot's cuff or a coat's hem hangs on the shin, which leans.)
      // (Frost Valkyrie's boots are made with their toes up and stand wider: 1.4 cm, looked at on the stage, 29 Dec 2026.)
      const off = look === 'core.frostvalkyrie' ? 1.5 : 1;
      expect(Math.abs(left)).toBeLessThan(off);
      expect(Math.abs(right)).toBeLessThan(off);
      expect(all).toBeGreaterThan(-off);
    }
    // They keep still while the body above them breathes as it does in play.
    for (const side of [0, 1] as const) expect(Math.max(...seen.map((s) => s[side])) - Math.min(...seen.map((s) => s[side]))).toBeLessThan(0.1);
    expect(sway).toBeGreaterThan(0.5 * (await stand(look, false)).sway);
    expect(sway).toBeGreaterThan(0.2);
    // At ease: room between the boots, the left one ahead, both knees soft, no ankle bent far from how it was made.
    expect(stood!.room).toBeGreaterThan(6);
    expect(stood!.room).toBeLessThan(25);
    expect(stood!.ahead).toBeGreaterThan(8);
    expect(stood!.ahead).toBeLessThan(28);
    for (const l of stood!.legs) expect(l.bend).toBeGreaterThan(12);
    for (const l of stood!.legs) expect(l.bend).toBeLessThan(45);
    // (Two were made with the left foot on its edge: that one is laid flat.)
    const crooked = ['core.t350', 'core.t350_disco'].includes(look);
    stood!.ankles.forEach((a, i) => !(crooked && i === 0) && expect(a).toBeLessThan(22));
    if (crooked) for (const e of stood!.edges) expect(e).toBeLessThan(1.8);
    // No shin is wrung: the toes turn out with the whole leg, the knees and ankles stay plain hinges (e2e `characters` asks it of Elder Tomo).
    // (Not Frost Valkyrie's: her boots are drawn splayed on straight greaves, so they turn at the ankle; looked at on the stage, 29 Dec 2026.)
    if (look !== 'core.frostvalkyrie') stood!.twists.forEach((t, i) => !(crooked && i === 1) && expect(t).toBeLessThan(3));
    // Over the middle of its ring and shadow.
    expect(Math.abs(stood!.middle)).toBeLessThan(6);
    // Nothing of a figure stays behind when the next one comes.
    expect(listeners()).toEqual(before);
  }, 120000);

  it('a gun stays in the hands (Home without a painting)', async () => {
    const [mine, play] = [(await stand('core.frostvalkyrie', true, true)).hands, (await stand('core.frostvalkyrie', false, true)).hands];
    mine.forEach((h, i) => expect(Vector3.Distance(h, play[i]!)).toBeLessThan(0.1));
  }, 120000);

  it.each(['core.sheetghost', 'core.snowman'])('%s has no feet and moves as in play', async (look) => {
    const [mine, play] = [(await stand(look, true)).seen, (await stand(look, false)).seen];
    mine.forEach((s, i) => expect(s[2]).toBeCloseTo(play[i]![2], 1));
  }, 120000);
});
