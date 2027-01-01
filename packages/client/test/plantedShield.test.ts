import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, weaponCode } from '@tiletrigger/shared';
import { coverShape } from '../src/game/coverState.ts';

/** A model file's size (across, up, through) at full detail, as built. */
function size(model: string): number[] {
  const b = readFileSync(new URL(`../public/models/${model}`, import.meta.url));
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as {
    nodes: { mesh?: number; scale?: number[]; translation?: number[]; extras?: { lod?: number } }[];
    meshes: { primitives: { attributes: { POSITION: number } }[] }[];
    accessors: { min: number[]; max: number[]; normalized?: boolean }[];
  };
  const [lo, hi] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const n of j.nodes) {
    if (n.mesh === undefined || n.extras?.lod) continue;
    for (const p of j.meshes[n.mesh]!.primitives) {
      const a = j.accessors[p.attributes.POSITION]!;
      for (let k = 0; k < 3; k++) {
        const at = (v: number) => (a.normalized ? v / 32767 : v) * (n.scale?.[k] ?? 1) + (n.translation?.[k] ?? 0);
        lo[k] = Math.min(lo[k]!, at(a.min[k]!));
        hi[k] = Math.max(hi[k]!, at(a.max[k]!));
      }
    }
  }
  return hi.map((v, k) => v - lo[k]!);
}

describe('a planted shield is drawn as it was made', () => {
  for (const def of Object.values(CORE_WEAPONS).filter((w) => w.deploy)) {
    it(`${def.displayName}: its model is the size of its cover, never stretched to fill it`, () => {
      const { half, model } = coverShape(weaponCode(def));
      const [w, h] = size(model!);
      // (Drawn, it is fitted to the boxes: coverState.ts fitToBox. 1 and 1 leave it alone.)
      expect((half[0] * 2) / w!).toBeCloseTo(1, 2);
      expect((half[1] * 2) / h!).toBeCloseTo(1, 2);
    });
  }
});
