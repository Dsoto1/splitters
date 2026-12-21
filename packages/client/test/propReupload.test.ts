import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/meshLODLevel';
import { PropBatches } from '../src/game/propBatches.ts';
import { PROP_FADE_MS } from '../src/game/propFade.ts';

/**
 * GPT audit R05 (docs/audits/gpt/M1-DELIVERY.md; measured in play: docs/perf/2026-12-15-r05-prop-squares.md): one copy
 * changing level in a merged square set the index list of every mesh in the square again, identical or not, and
 * Babylon replaced the buffer and rebuilt the submeshes each time (61–92 % of the lists set in play were the same).
 */
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function parked(s: Scene, name: string, lod: boolean): Mesh[] {
  const a = CreateBox(`${name}_a`, { size: 1 }, s);
  a.material = new StandardMaterial(`${name}_ma`, s);
  a.position.y = -10000;
  if (!lod) {
    const b = CreateBox(`${name}_b`, { width: 0.5, height: 2, depth: 0.5 }, s);
    b.material = new StandardMaterial(`${name}_mb`, s);
    b.position.y = -10000;
    return [a, b];
  }
  const low = CreateBox(`${name}_low`, { size: 1 }, s);
  low.material = a.material;
  low.position.y = -10000;
  a.addLODLevel(30, low);
  return [a];
}

function at(s: Scene, name: string, x: number): TransformNode {
  const n = new TransformNode(name, s);
  n.position.set(x, 0, 0);
  return n;
}

/** Index lists set on the merged squares' meshes, by mesh name, while `fn` runs. */
function sets(fn: () => void): Map<string, number[][]> {
  const out = new Map<string, number[][]>();
  const proto = Mesh.prototype as unknown as { setIndices: (i: ArrayLike<number>, ...a: unknown[]) => unknown };
  const orig = proto.setIndices;
  proto.setIndices = function (this: Mesh, i: ArrayLike<number>, ...a: unknown[]) {
    if (this.name.includes('_merged_')) {
      const l = out.get(this.name) ?? [];
      l.push(Array.from(i));
      out.set(this.name, l);
    }
    return orig.call(this, i, ...a);
  };
  try {
    fn();
  } finally {
    proto.setIndices = orig;
  }
  return out;
}

async function square(fades = true) {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const tree = parked(s, 'tree', true);
  const crate = parked(s, 'crate', false);
  const batches = new PropBatches(s, async (m: string) => (m === 'tree' ? tree : crate), 15, false, true, true, fades);
  // A tree that changes level as the camera walks up, and crates beside it in the same square that never do.
  const far = at(s, 'far', 60);
  await Promise.all([batches.add('tree', far, false, null, false, false, 2), batches.add('crate', at(s, 'c1', 58), false, null, false, false, 2), batches.add('crate', at(s, 'c2', 62), false, null, false, false, 2)]);
  let t = 0;
  for (const x of [0, 10, 20, 30]) batches.update(new Vector3(x, 0, 0), (t += 16));
  return { s, batches, far, t };
}

const merged = (s: Scene) => s.meshes.filter((m) => m.name.includes('_merged_')) as Mesh[];

describe('a merged square sets only the index lists that change (GPT audit R05)', () => {
  it('one copy changing level sets its own mesh\'s list, not its neighbours\' identical ones', async () => {
    const { s, batches, far, t } = await square(false);
    const before = new Map(merged(s).map((m) => [m.name, Array.from(m.getIndices() ?? [])]));
    const got = sets(() => batches.update(new Vector3(36, 0, 0), t + 1000));
    expect(batches.copyState(far)).toMatchObject({ level: 0 });
    // Every list set differs from the one there; the crates' meshes (nothing changed in them) aren't set.
    for (const [name, lists] of got) for (const l of lists) expect(l).not.toEqual(before.get(name));
    expect([...got.keys()].every((n) => n.includes('tree'))).toBe(true);
    expect(got.size).toBeGreaterThan(0);
  });

  it('through a fade and back, what is drawn is what the copies\' levels say (no stale list kept)', async () => {
    const { s, batches, t } = await square(true);
    const shown = () => merged(s).map((m) => [m.name, m.isEnabled(false), Array.from(m.getIndices() ?? []).length]);
    const start = shown();
    batches.update(new Vector3(36, 0, 0), t + 1000);
    batches.update(new Vector3(36, 0, 0), t + 1001 + PROP_FADE_MS);
    // Back out: the tree fades to its far level again.
    batches.update(new Vector3(10, 0, 0), t + 3000);
    batches.update(new Vector3(10, 0, 0), t + 3001 + PROP_FADE_MS);
    expect(shown()).toEqual(start);
  });

  it('a square made again (a lost graphics context back: its meshes new) sets every list, equal to the old or not', async () => {
    const { s, batches, t } = await square(false);
    const old = new Set(merged(s).map((m) => m.uniqueId));
    // Made again as after a restore: the square's cells rebuilt from their models (buildCell).
    const b = batches as unknown as { cells: Map<string, { stale: boolean; meshes: unknown[] }>; buildCell(c: unknown, now?: number): void };
    const got = sets(() => {
      for (const c of b.cells.values()) if (!c.stale && c.meshes.length) b.buildCell(c, t + 1);
    });
    const fresh = merged(s).filter((m) => !old.has(m.uniqueId) && !m.isDisposed());
    expect(fresh.length).toBeGreaterThan(0);
    for (const m of fresh) expect(got.get(m.name)?.length ?? 0).toBeGreaterThan(0);
  });
});
