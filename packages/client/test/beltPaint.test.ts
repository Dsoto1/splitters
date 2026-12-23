import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { buildMapGeometry, coreMaterials, loadMap, type MapDocument } from '@tiletrigger/shared';
import { BackdropVisuals, blockGroup } from '../src/backdrop.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import { makeMap } from '../../shared/test/helpers.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

/** A map's city blocks as they stand before they are merged: where, how big, how turned, and the paint each asked for. */
function cityBlocks(doc: MapDocument): { at: number[]; size: number[]; turn: number; paint: string }[] {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const paints = new Map<string, StandardMaterial>();
  const paint = (name: string) => paints.get(name) ?? paints.set(name, new StandardMaterial(name, s)).get(name)!;
  const styler = {
    groundMaterial: () => paint('ground'),
    groundScale: () => 8,
    surfaceMaterial: (_: unknown, material: string | null) => paint(material ?? 'none'),
  } as unknown as MapStyler;
  const out: ReturnType<typeof cityBlocks> = [];
  const proto = BackdropVisuals.prototype as unknown as { mergeBlocks: (this: { blocks: Mesh[] }) => void };
  const merge = proto.mergeBlocks;
  vi.spyOn(proto, 'mergeBlocks').mockImplementation(function (this: { blocks: Mesh[] }) {
    for (const b of this.blocks) out.push({ at: b.position.asArray(), size: b.getBoundingInfo().boundingBox.extendSize.scale(2).asArray(), turn: b.rotation.y, paint: b.material!.name });
    merge.call(this);
  });
  const v = new BackdropVisuals(s, styler);
  v.build(doc, buildMapGeometry(doc));
  v.dispose();
  return out;
}

/** What is wrong with a map's city blocks: paints that don't exist, and squares of more than two paints (a mesh and a draw each). */
function faults(blocks: ReturnType<typeof cityBlocks>): string[] {
  const squares = new Map<string, Set<string>>();
  for (const b of blocks) {
    const key = blockGroup(b.at[0]!, b.at[2]!, 0);
    squares.set(key, (squares.get(key) ?? new Set()).add(b.paint));
  }
  return [
    ...[...new Set(blocks.map((b) => b.paint))].filter((p) => !coreMaterials.get(p)).map((p) => `no paint ${p}`),
    ...[...squares].filter(([, p]) => p.size > 2).map(([k, p]) => `square ${k} wears ${[...p].join(', ')}`),
  ];
}

describe('the city blocks past the border', () => {
  it("ask only for paints that exist: an unknown one quietly becomes the theme's solid blocks", () => {
    const doc = makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
    doc.backdrop = { sky: 'clear', scenery: 'city', ground: 'stone', haze: 0 };
    const blocks = cityBlocks(doc);
    expect(new Set(blocks.map((b) => b.paint)).size).toBeGreaterThan(1);
    expect(faults(blocks)).toEqual([]);
  });

  it('wear at most two paints a square on every map we ship, and no brick in a neon megacity', { timeout: 120_000 }, () => {
    const dir = new URL('../../../maps/', import.meta.url);
    const wrong: Record<string, string[]> = {};
    let cities = 0;
    let neon = 0;
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const read = loadMap(readFileSync(new URL(f, dir), 'utf8'));
      if (!read.ok) throw new Error(`${f} doesn't load`);
      const blocks = cityBlocks(read.map);
      for (const e of engines.splice(0)) e.dispose();
      vi.restoreAllMocks();
      if (!blocks.length) continue;
      cities++;
      const bad = faults(blocks);
      if (read.map.classicStructure.theme === 'core.neon_megacity') {
        neon++;
        if (blocks.some((b) => b.paint.includes('brick'))) bad.push('brick among the neon');
      }
      if (bad.length) wrong[f] = bad;
    }
    expect(wrong).toEqual({});
    expect(cities).toBeGreaterThan(10);
    expect(neon).toBeGreaterThan(0);
  });
});
