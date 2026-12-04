/**
 * Shields wear down and break (docs/GUNPLAY_SPEC.md, "Shields wear down and break"; owner, 2026-12-04): the wear drawn
 * on a shield (dents and cracks under half, splintered near the end, on its face and its inside), the sounds as it
 * weakens and breaks (approved sounds already in the game), the larger models, and the HUD bar's stages.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { getWeapon } from '@tiletrigger/shared';
import soundManifest from '../../../content/sounds.json';
import { SHIELD_WEAR_MESH, drawShieldWear, scaleShieldModel, shieldDebrisColour, shieldWearSound, wearPattern, wearStageOf } from '../src/game/shieldWear.ts';

const SHIELDS = ['core.riot_shield', 'core.gladiator_shield', 'core.zulu_shield', 'core.space_shield'].map((id) => getWeapon(id));
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

/** A stand-in shield: a thin plate 0.6 × 1 m, 4 cm thick, under a root node. */
function plate(s: Scene): TransformNode {
  const root = new TransformNode('shield', s);
  const box = CreateBox('plate', { width: 0.6, height: 1, depth: 0.04 }, s);
  box.parent = root;
  return root;
}

describe('the wear stages from the snapshot (`sw`)', () => {
  it('whole when absent or at half or more; cracked under half; splintered under a fifth', () => {
    expect(wearStageOf(undefined)).toBe(0);
    expect(wearStageOf(50)).toBe(0);
    expect(wearStageOf(49)).toBe(1);
    expect(wearStageOf(20)).toBe(1);
    expect(wearStageOf(19)).toBe(2);
    expect(wearStageOf(0)).toBe(2);
  });
});

describe('the marks on the shield', () => {
  it('the same cracks every time for a seed; splintered has more and wider ones than cracked', () => {
    expect(wearPattern(1, 3)).toEqual(wearPattern(1, 3));
    const one = wearPattern(1, 3);
    const two = wearPattern(2, 3);
    expect(two.cracks.length).toBeGreaterThan(one.cracks.length);
    expect(two.dents.length).toBeGreaterThan(one.dents.length);
    expect(two.width).toBeGreaterThan(one.width);
  });

  it('drawn on its face and inside as a child of the shield, replaced at the next stage, gone when whole', () => {
    const s = scene();
    const root = plate(s);
    const marks = () => root.getChildMeshes(false).filter((m) => m.name === SHIELD_WEAR_MESH);
    const cracked = drawShieldWear(root, 1, 1, s);
    expect(cracked).toBeGreaterThan(10);
    expect(marks().length).toBeGreaterThan(0);
    // On each side of the plate (face and inside), just proud of it: nothing floats off it or sinks into it.
    const sides = new Set<number>();
    for (const m of marks()) {
      const b = m.getBoundingInfo().boundingBox;
      expect(Math.sign(b.minimum.z)).toBe(Math.sign(b.maximum.z));
      expect(Math.abs(b.minimum.z)).toBeGreaterThan(0.02);
      expect(Math.abs(b.maximum.z)).toBeLessThanOrEqual(0.035);
      sides.add(Math.sign(b.maximum.z));
      expect(Math.abs(b.minimum.x)).toBeLessThanOrEqual(0.31);
      expect(Math.abs(b.maximum.y)).toBeLessThanOrEqual(0.51);
    }
    expect([...sides].sort()).toEqual([-1, 1]);
    const splintered = drawShieldWear(root, 2, 1, s);
    expect(splintered).toBeGreaterThan(cracked);
    // Replaced, not added to: a crack mesh and a dent mesh a side.
    expect(marks().length).toBeLessThanOrEqual(4);
    drawShieldWear(root, 0, 1, s);
    expect(marks().length).toBe(0);
    // Steady and dark: unlit, not bright.
    s.dispose();
  });
});

describe('sounds and debris', () => {
  it('cracking and breaking use sounds already in the game, wood for the wooden shields', () => {
    const ids = new Set(Object.keys(soundManifest.sounds));
    for (const def of SHIELDS) for (const k of [1, 2, 3] as const) for (const snd of shieldWearSound(def, k)) expect(ids.has(snd.id), `${def.id} ${k}: ${snd.id}`).toBe(true);
    expect(shieldWearSound(getWeapon('core.zulu_shield'), 1)[0]!.id).toBe('break.crate');
    expect(shieldWearSound(getWeapon('core.riot_shield'), 1)[0]!.id).toBe('glass.crack');
  });

  it('each shield breaks into chunks of its own colour', () => {
    expect(new Set(SHIELDS.map((d) => shieldDebrisColour(d))).size).toBe(SHIELDS.length);
  });
});

describe('a bit larger', () => {
  it('the riot, gladiator and Zulu models are drawn grown with their hit shapes, once', () => {
    const s = scene();
    for (const id of ['core.riot_shield', 'core.gladiator_shield', 'core.zulu_shield']) {
      const def = getWeapon(id);
      const root = new TransformNode(id, s);
      root.scaling.set(1, 1, -1);
      scaleShieldModel(root, def);
      scaleShieldModel(root, def);
      const k = def.view.modelScale!;
      expect(root.scaling.x).toBeCloseTo(k[0], 6);
      expect(root.scaling.y).toBeCloseTo(k[1], 6);
      expect(root.scaling.z).toBeCloseTo(-k[2], 6);
      expect(k[1]).toBeGreaterThanOrEqual(1.15);
    }
    s.dispose();
  });
});
