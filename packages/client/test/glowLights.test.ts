/**
 * Glowing surfaces light what's round them (docs/LOOK.md, "Light from glowing surfaces"): the glowing pieces read from
 * a map's data (blocks of a glowing material, glowing liquids), merged when close, the nearest given steady lamps
 * within the tier's cap and the mask's room, eased in and out (never a jump), dimmed outdoors by day.
 */
import { describe, expect, it } from 'vitest';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MapEntity, yawXZ } from '@tiletrigger/shared';
import { readFileSync, readdirSync } from 'node:fs';
import { GLOW_LIGHT, GlowLightPlan, blockGlow, glowLampsWanted, glowPieces, type GlowPiece } from '../src/game/glowLightPlan.ts';
import { FLASH_LIGHT, maskRoom } from '../src/game/flashLightPlan.ts';

const LOOKS: Record<string, { color: string; glow: number }> = {
  water: { color: '#3f8fb0', glow: 0.08 },
  swamp: { color: '#5a6a32', glow: 0.05 },
  acid: { color: '#8aff3a', glow: 0.45 },
  lava: { color: '#ff5a1a', glow: 1 },
};
const look = (l: string) => LOOKS[l];
const block = (id: string, at: [number, number, number], over: Record<string, unknown> = {}) => MapEntity.parse({ id: `blk_${id}`, kind: 'block', position: at, size: [1, 0.1, 0.3], material: 'core.neon_tube', ...over });
const DT = 1 / 60;

function piece(x: number, over: Partial<GlowPiece> = {}): GlowPiece {
  return { x, y: 2, z: 0, r: 1, g: 0.3, b: 0.8, intensity: 1.5, reach: 4, outdoor: false, ...over };
}

describe('glow lights: finding the pieces', () => {
  it('finds blocks of a glowing material and none of the others', () => {
    expect(blockGlow(block('a', [0, 1, 0]) as never)).not.toBeNull();
    expect(blockGlow(block('b', [0, 1, 0], { material: 'core.pbr_concrete' }) as never)).toBeNull();
    expect(blockGlow(block('c', [0, 1, 0], { material: null }) as never)).toBeNull();
    // Its lamp switched off, gone at the start, or not still.
    expect(blockGlow(block('d', [0, 1, 0], { glowLight: 0 }) as never)).toBeNull();
    expect(blockGlow(block('e', [0, 1, 0], { startHidden: true }) as never)).toBeNull();
    expect(blockGlow(block('f', [0, 1, 0], { behaviour: 'crumble' }) as never)).toBeNull();
    const pieces = glowPieces([block('a', [0, 1, 0]), block('b', [10, 1, 0], { material: 'core.pbr_concrete' })], look);
    expect(pieces).toHaveLength(1);
  });

  it('takes its colour from the emissive colour (the tint times the material) and its strength from the switch', () => {
    const [blue] = glowPieces([block('a', [0, 1, 0], { material: 'core.light_strip', tint: '#4060ff' })], look);
    expect(blue!.b).toBe(1);
    expect(blue!.r).toBeLessThan(0.4);
    const [pink] = glowPieces([block('a', [0, 1, 0], { tint: '#ff4fd8' })], look);
    expect(pink!.r).toBe(1);
    expect(pink!.g).toBeLessThan(0.3);
    const [strong] = glowPieces([block('a', [0, 1, 0], { tint: '#ff4fd8', glowLight: 2 })], look);
    expect(strong!.intensity).toBeCloseTo(pink!.intensity * 2, 5);
    expect(strong!.intensity).toBeLessThanOrEqual(GLOW_LIGHT.maxIntensity);
  });

  it('cuts a long strip along its length, turned with its yaw, and merges close alike pieces', () => {
    const strip = glowPieces([block('a', [0, 3, 0], { size: [16, 0.1, 0.3], yaw: Math.PI / 2 })], look);
    expect(strip.length).toBe(4);
    // Along the strip's own X, turned as the renderer turns it (shared yawXZ, Babylon's RotationY).
    const along = Vector3.TransformCoordinates(new Vector3(1, 0, 0), Matrix.RotationY(Math.PI / 2));
    const [ax, az] = yawXZ(1, 0, Math.PI / 2);
    expect(ax).toBeCloseTo(along.x, 5);
    expect(az).toBeCloseTo(along.z, 5);
    for (const p of strip) {
      expect(Math.abs(p.x - ax * (p.x * ax + p.z * az))).toBeLessThan(1e-6);
      expect(p.y).toBe(3);
    }
    // Two neon tubes side by side are one lamp; a different colour next to them is its own.
    const two = glowPieces([block('a', [0, 3, 0]), block('b', [0.5, 3, 0]), block('c', [1, 3, 0], { tint: '#20ff40', material: 'core.glow_trim' })], look);
    expect(two).toHaveLength(2);
    // Far apart: their own.
    expect(glowPieces([block('a', [0, 3, 0]), block('b', [10, 3, 0])], look)).toHaveLength(2);
  });

  it('lights lava and acid in a grid over their surface (at most liquidCells), not water or swamp', () => {
    const lava = MapEntity.parse({ id: 'lava', kind: 'water', position: [0, 0, 0], size: [24, 1, 12], liquid: 'lava' });
    const pool = glowPieces([lava], look);
    expect(pool.length).toBeGreaterThan(1);
    expect(pool.every((p) => p.y > 1)).toBe(true);
    const huge = MapEntity.parse({ id: 'huge', kind: 'water', position: [0, 0, 0], size: [512, 1, 512], liquid: 'lava' });
    expect(glowPieces([huge], look).length).toBeLessThanOrEqual(GLOW_LIGHT.liquidCells + 8);
    expect(glowPieces([MapEntity.parse({ id: 'wet1', kind: 'water', position: [0, 0, 0], size: [20, 1, 20] })], look)).toHaveLength(0);
    expect(glowPieces([{ ...lava, glowLight: 0 } as never], look)).toHaveLength(0);
    expect(glowPieces([MapEntity.parse({ id: 'acid', kind: 'water', position: [0, 0, 0], size: [6, 1, 6], liquid: 'acid' })], look)).toHaveLength(1);
  });

  it('marks the pieces under a roof as indoors, and skips blocks a mover carries', () => {
    const [inside, outside] = glowPieces([block('a', [0, 1, 0]), block('b', [20, 1, 0])], look, (at) => at[0] < 10);
    expect(inside!.outdoor).toBe(false);
    expect(outside!.outdoor).toBe(true);
    expect(glowPieces([block('a', [0, 1, 0])], look, null, new Set(['blk_a']))).toHaveLength(0);
  });

  it('finds every official map\'s pieces cheaply, each lamp within range and colour', () => {
    const dir = new URL('../../../maps/', import.meta.url);
    let total = 0;
    const t0 = performance.now();
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      const doc = JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as { entities: MapEntity[] };
      const pieces = glowPieces(doc.entities, look);
      total += pieces.length;
      for (const p of pieces) {
        expect(Math.max(p.r, p.g, p.b)).toBeCloseTo(1, 5);
        expect(p.reach).toBeGreaterThanOrEqual(GLOW_LIGHT.reach.min);
        expect(p.reach).toBeLessThanOrEqual(GLOW_LIGHT.reach.max);
        expect(p.intensity).toBeGreaterThan(0);
      }
    }
    expect(total).toBeGreaterThan(50);
    // Reading data only: all the maps together in well under a second.
    expect(performance.now() - t0).toBeLessThan(3000);
  });
});

describe('glow lights: the lamps', () => {
  it('caps the lamps by tier and by the room left beyond the fire and the flash lamps', () => {
    expect(glowLampsWanted('low', 99)).toBe(GLOW_LIGHT.pool.low);
    expect(glowLampsWanted('high', 99)).toBe(GLOW_LIGHT.pool.high);
    expect(glowLampsWanted('high', 5)).toBe(5);
    expect(glowLampsWanted('medium', 0)).toBe(0);
    // A phone's full mask: none (the map's lamps are never put out by glow lamps).
    const phone = { lamps: 12, perLayer: 4, verticalTiles: 1024, maxTexture: 4096 };
    expect(maskRoom(phone, 2 + FLASH_LIGHT.pool.high)).toBe(0);
  });

  it('gives the nearest pieces lamps, eases them in, and never moves a lit lamp', () => {
    const plan = new GlowLightPlan();
    plan.setPieces([piece(30), piece(2), piece(10), piece(5), piece(60)]);
    const cam = { x: 0, y: 1.6, z: 0 };
    let t = 0;
    plan.update(cam, t, DT, 2, false);
    expect(new Set(plan.lamps.filter((l) => l.piece >= 0).map((l) => l.piece))).toEqual(new Set([1, 3]));
    // Eased in: no jump to full on the first frame.
    expect(Math.max(...plan.lamps.map((l) => l.intensity))).toBeLessThan(0.1);
    let prev = Math.max(...plan.lamps.map((l) => l.intensity));
    for (let i = 0; i < 120; i++) {
      t += DT;
      plan.update(cam, t, DT, 2, false);
      const top = Math.max(...plan.lamps.map((l) => l.intensity));
      expect(top - prev).toBeLessThanOrEqual(1.5 * GLOW_LIGHT.rise * DT + 1e-6);
      prev = top;
    }
    expect(prev).toBeCloseTo(1.5, 3);
    // Walk over to the far ones: the lamps fade out where they are before they take the new pieces.
    const far = { x: 30, y: 1.6, z: 0 };
    const seen: { x: number; i: number }[] = plan.lamps.map((l) => ({ x: l.x, i: l.intensity }));
    for (let i = 0; i < 180; i++) {
      t += DT;
      plan.update(far, t, DT, 2, true);
      plan.lamps.forEach((l, k) => {
        // A lamp moves only while dark.
        if (l.x !== seen[k]!.x) expect(seen[k]!.i).toBe(0);
        seen[k] = { x: l.x, i: l.intensity };
      });
    }
    expect(new Set(plan.lamps.filter((l) => l.piece >= 0).map((l) => l.piece))).toEqual(new Set([0, 2]));
  });

  it('is steady: a lit lamp holds its level frame after frame (no flicker)', () => {
    const plan = new GlowLightPlan();
    plan.setPieces([piece(3)]);
    const cam = { x: 0, y: 1.6, z: 0 };
    for (let t = 0; t < 4; t += DT) plan.update(cam, t, DT, 4, false);
    const levels: number[] = [];
    for (let t = 4; t < 8; t += DT) {
      plan.update(cam, t, DT, 4, false);
      levels.push(plan.lamps[0]!.intensity);
    }
    expect(Math.max(...levels) - Math.min(...levels)).toBeLessThan(1e-9);
  });

  it('dims outdoor pieces by day on a day-cycle map, indoor ones not', () => {
    const plan = new GlowLightPlan();
    plan.setPieces([piece(2, { outdoor: true }), piece(3, { outdoor: false, g: 1 })]);
    const cam = { x: 0, y: 1.6, z: 0 };
    plan.night = 0;
    for (let t = 0; t < 4; t += DT) plan.update(cam, t, DT, 4, false);
    const out = plan.lamps.find((l) => l.piece === 0)!;
    const ins = plan.lamps.find((l) => l.piece === 1)!;
    expect(out.intensity).toBeCloseTo(1.5 * GLOW_LIGHT.dayFloor, 3);
    expect(ins.intensity).toBeCloseTo(1.5, 3);
    plan.night = 1;
    plan.update(cam, 4, DT, 4, false);
    expect(out.intensity).toBeCloseTo(1.5, 3);
  });

  it('lets lamps beyond a lowered cap fade out and goes dark on a new map', () => {
    const plan = new GlowLightPlan();
    plan.setPieces([piece(2), piece(3), piece(4)]);
    const cam = { x: 0, y: 1.6, z: 0 };
    for (let t = 0; t < 3; t += DT) plan.update(cam, t, DT, 3, false);
    expect(plan.lamps.filter((l) => l.intensity > 0)).toHaveLength(3);
    for (let t = 3; t < 6; t += DT) plan.update(cam, t, DT, 1, false);
    expect(plan.lamps.filter((l) => l.intensity > 0)).toHaveLength(1);
    plan.setPieces([]);
    expect(plan.lamps.every((l) => l.intensity === 0)).toBe(true);
  });
});
