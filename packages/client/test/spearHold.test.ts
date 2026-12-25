/**
 * The spear in both hands in third person (CQ01-SPEAR-HOLD, hold D; owner, 2026-12-24;
 * docs/design/characters/cq01-spear-hold/): the front hand on the shaft, measured where the hands are drawn
 * (handProbe.ts) on the game's own bodies and animator, without a browser. Every look with both holds, about 7
 * minutes: SPEAR_HOLD=all npx vitest run packages/client/test/spearHold.test.ts (or a new one alone:
 * SPEAR_HOLD=core.dale,core.khan).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CORE_LOOKS, PLAYER, getWeapon } from '@tiletrigger/shared';
import { CharacterLibrary, type CharacterInstance, type CharacterSpec } from '../src/content/characters.ts';
import { ModelLibrary } from '../src/content/models.ts';
import { CharacterAnimator, useShieldArm3p, type MotionState } from '../src/game/characterAnimator.ts';
import '../src/game/standLegs.ts';
import { SHIELD_ARM_3P, SPEAR_GUARD_KEPT_3P, SPEAR_KEPT, slideBack } from '../src/game/shieldArm3p.ts';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = await orig<typeof import('@babylonjs/core/Loading/sceneLoader')>();
  const read = (src: string) => new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, '')));
  return { ...real, LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) => real.LoadAssetContainerAsync(read(src), scene, opts) };
});

/** A frame's length (s): the animator's, and the clips' (scene.useConstantAnimationDeltaTime: 16 ms). */
const FRAME = 0.016;
const STILL: MotionState = { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false };
const spear = getWeapon('core.spear');
/** The four ways the owner's list was made from. */
const WAYS: readonly [string, Partial<MotionState>][] = [['rest', {}], ['walk', { speed: 3 }], ['run', { speed: 6 }], ['crouch', { stance: 1 }]];

let scene: Scene;
let bodies: CharacterLibrary;
let models: ModelLibrary;
let now = 1_000_000;

beforeAll(() => {
  useShieldArm3p(SHIELD_ARM_3P);
  // (No pictures here: the atlas reads its textures' sizes and pixels.)
  vi.spyOn(BaseTexture.prototype, 'getSize').mockReturnValue({ width: 256, height: 256 });
  vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(() => Promise.resolve(new Uint8Array(256 * 256 * 4)));
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  scene = new Scene(new NullEngine());
  scene.useConstantAnimationDeltaTime = true;
  new FreeCamera('cam', new Vector3(0, 1.5, -4), scene);
  bodies = new CharacterLibrary(scene, { atlas: true });
  models = new ModelLibrary(scene);
});
afterAll(() => {
  const engine = scene.getEngine();
  scene.dispose();
  engine.dispose();
  vi.restoreAllMocks();
});

interface Body { ch: CharacterInstance; anim: CharacterAnimator; weapon?: TransformNode }

/** A body as a match draws it, a player's height tall, with its animator; the spear in its hands. */
async function body(spec: CharacterSpec): Promise<Body> {
  const ch = await bodies.create(spec, 'spear_hold');
  const { min, max } = ch.root.getHierarchyBoundingVectors(true);
  ch.root.scaling.scaleInPlace((PLAYER.height * ch.root.scaling.y) / Math.max(0.5, max.y - min.y));
  const anim = new CharacterAnimator(scene, ch);
  anim.closeUp = true;
  const b: Body = { ch, anim };
  await arm('core.spear', b);
  return b;
}
async function arm(weapon: string, ...all: Body[]): Promise<void> {
  const { view } = getWeapon(weapon);
  for (const b of all) b.anim.hold((b.weapon = await models.instantiate(view.model, weapon)), view.hold);
}
function drop(...all: Body[]): void {
  for (const b of all) {
    b.anim.dispose();
    b.ch.dispose();
  }
}
/** `frames` of every body in the same motion. */
function run(all: Body[], frames: number, s: Partial<MotionState> = {}): void {
  for (let i = 0; i < frames; i++) {
    now += FRAME * 1000;
    for (const { anim } of all) {
      anim.stepAt(now);
      anim.update(FRAME, { ...STILL, ...s });
    }
    scene.render();
  }
}

/** As drawn (cm): the front hand's gap from the shaft's middle, and the hands' distance along the shaft. */
function hands({ anim }: Body): { gap: number; apart: number } {
  const { atL, atR } = anim.drawnGrip()!;
  return { gap: Math.hypot(atL![0], atL![1]) * 100, apart: (spear.view.hold.support![2] - spear.view.hold.grip[2] + atL![2] - atR![2]) * 100 };
}
/**
 * hands() in each of the four ways: once standing or crouched, over a whole stride on the move (105 frames, one in
 * `every`; an odd number, since the older hold's fingers can change sides from one frame to the next).
 */
function reads(b: Body, every = 3): ReturnType<typeof hands>[][] {
  return WAYS.map(([, s]) => {
    run([b], 40, s);
    return Array.from({ length: s.speed ? 105 / every : 1 }, () => {
      run([b], s.speed ? every : 1, s);
      return hands(b);
    });
  });
}
const worst = (seen: { gap: number }[]) => Math.max(...seen.map((x) => x.gap));

describe("the spear's front hand in third person", () => {
  it('slides back along the shaft as far as its arm needs, softly, and never past the nearest point', () => {
    const shoulder = new Vector3(0, 1.4, 0);
    const along = new Vector3(0, 0, 1);
    const at = new Vector3(0, 1, 0.5); // 40 cm below the shoulder's height, 50 cm ahead of it: 64 cm off
    const slid = (reach: number, most = 1, scale = 1) => slideBack(shoulder, at, along, reach, most, scale);
    expect(slid(0.7)).toBe(0); // the arm reaches: the hand stays on the hold's point
    // Two centimetres short: it slides, and what is left over is the arm's to give (millimetres).
    const left = (reach: number) => Vector3.Distance(shoulder, at.subtract(along.scale(slid(reach)))) - reach;
    expect(slid(0.62)).toBeGreaterThan(0.02);
    expect(left(0.62)).toBeLessThan(0.003);
    // An arm that can't reach the shaft at all: just before the point nearest the shoulder (50 cm back), never behind it.
    for (const reach of [0.4, 0.3, 0.1]) expect(slid(reach)).toBeCloseTo(0.45, 6);
    expect(slid(0.3, 0.2)).toBe(0.2);
    expect(slid(0.62 * 2, 1, 2)).toBeCloseTo(0, 6); // (a body twice the size, its arm twice as long)
    // A millimetre of sway moves the hand no more than a centimetre and a half, near that point too.
    for (let reach = 0.35; reach < 0.7; reach += 0.001) expect(Math.abs(slid(reach + 0.001) - slid(reach)), reach.toFixed(3)).toBeLessThan(0.015);
  });

  /**
   * The widest gap allowed (cm) at rest, walking, running and crouched: up to a centimetre over what was measured on
   * 2026-12-24. The hold before it stood where `was` says.
   */
  it.each([
    { look: 'core.aztecjaguar', who: 'Balam Nightclaw', most: [2, 2, 4, 5], was: [10.9, 10.1, 12.4, 10.9] },
    { look: 'core.fennec', who: 'small', most: [1, 4, 5, 5.5], was: [13.5, 13, 15.2, 12.8] },
    { look: 'core.koala', who: 'small', most: [5, 5, 5, 7], was: [9.5, 9.1, 11.1, 13.4] },
    { look: 'core.anubis', who: 'large', most: [3.5, 5.5, 5.5, 5.5], was: [14.1, 12.5, 14.8, 15.8] },
    { look: 'core.gorillag', who: 'large, its arms far too short', most: [8, 8, 12, 11], was: [27.3, 26.8, 28.9, 26.6] },
  ])('is on the shaft: $look ($who), and a forearm from the rear hand', async ({ look, most, was }) => {
    const b = await body({ look });
    run([b], 40);
    reads(b).forEach((seen, i) => {
      expect(worst(seen), WAYS[i]![0]).toBeLessThan(most[i]!);
      expect(most[i]!).toBeLessThan(was[i]!);
      expect(Math.min(...seen.map((x) => x.apart)), WAYS[i]![0]).toBeGreaterThan(25);
    });
    drop(b);
  });

  /** Where the front hand is along the shaft (cm), from the hold's grip. */
  const along = ({ ch, weapon }: Body) => {
    const shaft = weapon!.computeWorldMatrix(true);
    const hand = ch.joints.get('hand_l')!;
    hand.computeWorldMatrix(true);
    const from = hand.getAbsolutePosition().subtract(Vector3.TransformCoordinates(new Vector3(...spear.view.hold.grip), shaft));
    return (Vector3.Dot(from, Vector3.TransformNormal(new Vector3(0, 0, 1), shaft).normalize()) / ch.root.absoluteScaling.x) * 100;
  };
  // (The four that jumped most with the study's slide, in whole centimetres and up to the nearest point: 2.5 to 3.3 cm in
  // a frame on the move and looking about, 7.7 on crouching.)
  it.each(['core.zuluwarrior', 'core.anubis', 'core.koala', 'core.shaka'])('stays where it is on the shaft from one frame to the next: %s', async (look) => {
    const b = await body({ look });
    run([b], 40);
    const wave = (i: number) => 0.7 * Math.sin((i / 125) * Math.PI * 2); // (up 40 degrees, down 40 and back in 2 s)
    for (const [what, frames, most, s] of [
      ['walking', 96, 1, () => ({ speed: 3 })],
      ['running', 96, 1, () => ({ speed: 6 })],
      ['looking up and down', 125, 1, (i: number) => ({ pitch: wave(i) })],
      ['walking and looking', 125, 1, (i: number) => ({ speed: 3, pitch: wave(i) })],
      ['crouching and standing up', 60, 5, (i: number) => ({ stance: i < 30 ? 1 : 0 })],
      ['starting to run', 40, 5, () => ({ speed: 6 })],
    ] as [string, number, number, (i: number) => Partial<MotionState>][]) {
      run([b], 40, /ing (and stand|to)/.test(what) ? {} : s(0));
      let last = along(b);
      let jump = 0;
      for (let i = 0; i < frames; i++) {
        run([b], 1, s(i));
        const z = along(b);
        jump = Math.max(jump, Math.abs(z - last));
        last = z;
      }
      expect(jump, what).toBeLessThan(most);
    }
    drop(b);
  });

  // The hold before D, as it stood: its own guard, the hand on the hold's `support` point and no nearer.
  it.each([
    { look: 'core.snowman', was: [7.4, 7.4, 7.4, 7.4] },
    { look: 'core.t350', was: [3.6, 3.4, 5.6, 4.5] },
  ])('stays as it was on a character hold D would make worse: $look', async ({ look, was }) => {
    const b = await body({ look });
    run([b], 40);
    reads(b).forEach((seen, i) => expect(Math.abs(worst(seen) - was[i]!), WAYS[i]![0]).toBeLessThan(0.15));
    expect(b.anim.supportHold).toBeNull();
    drop(b);
  });

  it('is the older hold for the looks on the list, each by itself, and for a body that is no character', async () => {
    expect(SPEAR_GUARD_KEPT_3P).toEqual({ ahead: 0.3, down: 0.72, out: 0.05, tip: 0.2, inward: 0.32 });
    expect(SPEAR_KEPT.size).toBe(17);
    const ids = new Set(CORE_LOOKS.map((l) => l.id));
    expect([...SPEAR_KEPT].filter((id) => !ids.has(id))).toEqual([]);
    // (T-350 is on it, his outfits are not; of Dog Tag Doyle's, Matey Doyle is.)
    const specs: CharacterSpec[] = [{ look: 'core.bonejack' }, { npc: { color: '#d04a3a', scale: 1 } }, { look: 'core.t350_tutu' }, { look: 'core.undeadsoldier' }];
    const all = await Promise.all(specs.map(body));
    run(all, 20);
    expect(all.map((b) => !!b.anim.supportHold)).toEqual([false, false, true, true]);
    drop(...all);
  });

  it('changes nothing else: beside a shield, with every other weapon, or once a strike or a throw has the hands', async () => {
    /** The same moments of one body told it is `look`, a frame each: its joints and weapon, and how far its hands are on it. */
    const moments = async (look: string) => {
      now = 2_000_000; // (the same clock both times)
      const b = await body({ look: 'core.aztecjaguar' });
      b.ch.look = look;
      const seen: { what: string; on: number; pose: number[] }[] = [];
      const see = (what: string, frames: number, s?: Partial<MotionState>) => {
        for (let i = 0; i < frames; i++) {
          run([b], 1, s);
          const pose = [...b.ch.joints.values(), b.weapon!].flatMap((j) => [...j.position.asArray(), ...(j.rotationQuaternion?.asArray() ?? [])]);
          seen.push({ what, on: (b.anim as unknown as { ik: number }).ik, pose });
        }
      };
      see('spear', 40);
      for (const action of ['melee', 'melee_heavy', 'throw'] as const) {
        b.anim.trigger(action);
        see(action, 90);
      }
      const { view } = getWeapon('core.riot_shield');
      b.anim.holdShield(await models.instantiate(view.model, 'shield'), view.hold);
      for (const [way, s] of WAYS) see(`shield, ${way}`, 25, s);
      b.anim.holdShield(null, null);
      for (const weapon of ['core.katana', 'core.battle_axe', 'core.rifle', 'core.pistol']) {
        await arm(weapon, b);
        for (const [way, s] of WAYS) see(`${weapon}, ${way}`, 25, s);
      }
      drop(b);
      return seen;
    };
    const [d, kept] = [await moments('core.aztecjaguar'), await moments('core.snowman')];
    const free = new Set<string>();
    d.forEach(({ what, on, pose }, i) => {
      // (The hands leave the spear and come back to it on the same frames.)
      expect(on, what).toBe(kept[i]!.on);
      const off = Math.max(...pose.map((v, k) => Math.abs(v - kept[i]!.pose[k]!)));
      if (what === 'spear' && i > 30) expect(off).toBeGreaterThan(0.01); // held differently...
      else if (what.includes(',')) expect(off, what).toBeLessThan(1e-9);
      else if (on === 0) {
        free.add(what); // ...and the clip alone has the arms while they are off it.
        expect(off, what).toBeLessThan(1e-6);
      }
    });
    expect([...free]).toEqual(['melee', 'melee_heavy', 'throw']);
  });

  // The owner's rule, on every look (outfits and MapMaker's own characters too): SPEAR_KEPT is who the measurement
  // names, no more and no fewer.
  const asked = process.env.SPEAR_HOLD;
  it.runIf(asked)('is no further off the shaft with hold D on any look that has it', async () => {
    const mean = (seen: { gap: number }[]) => seen.reduce((sum, x) => sum + x.gap, 0) / seen.length;
    const looks = CORE_LOOKS.filter((l) => asked === 'all' || asked!.split(',').includes(l.id));
    const worse: string[] = [];
    for (const { id, name } of looks) {
      const b = await body({ look: id });
      const [kept, d] = ['core.snowman', 'core.dale'].map((as) => {
        b.ch.look = as;
        run([b], 40);
        return reads(b, 1);
      });
      const more = d!.map((seen, i) => mean(seen) - mean(kept![i]!));
      if (Math.max(...more) >= 0.5) worse.push(id);
      const ways = WAYS.map(([way], i) => `${way} ${mean(kept![i]!).toFixed(1)} -> ${mean(d![i]!).toFixed(1)}`).join(', ');
      const most = `${Math.max(...more) < 0 ? '' : '+'}${Math.max(...more).toFixed(2)} at most`;
      process.stderr.write(`${id} (${name}), cm off the shaft: ${ways} (${most}); hands ${Math.min(...d!.flat().map((x) => x.apart)).toFixed(0)} apart: ${worse.includes(id) ? 'WORSE with D' : 'no worse'}\n`);
      drop(b);
    }
    expect(worse.sort()).toEqual(looks.map((l) => l.id).filter((id) => SPEAR_KEPT.has(id)).sort());
  }, 1_800_000);
});
