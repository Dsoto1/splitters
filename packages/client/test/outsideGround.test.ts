import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { buildMapGeometry, coreMaterials, newTerrain, type BackdropGround, type MapDocument } from '@tiletrigger/shared';
import { BackdropVisuals } from '../src/backdrop.ts';
import { MapStyler } from '../src/mapMeshes.ts';
import { looseGround, MIX_SIZE, MIX_SIZE_HIGH, MIX_TILES, mixSteps, UNEVEN, unevenness } from '../src/outsideGround.ts';
import { makeMap } from '../../shared/test/helpers.ts';

/** A picture `side` wide with one broad dark patch and a fine grain. */
function patchy(side: number, depth: number): Uint8Array {
  const px = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const v = 128 + depth * Math.cos((x / side) * Math.PI * 2) * Math.cos((y / side) * Math.PI * 2) + (((x * 7 + y * 13) % 5) - 2) * 4;
      px.set([v, v * 0.9, v * 0.6, 255], (y * side + x) * 4);
    }
  return px;
}

const mixed = (src: Uint8Array, side: number, size?: number): Uint8Array => {
  const m = mixSteps(src, side, size);
  for (const s of m.steps) s();
  return m.px;
};

/** How far each texel is from the one a tile further on, on average (0: exact rows). */
function apart(px: Uint8Array, size: number): number {
  const P = size / MIX_TILES;
  let sum = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) sum += Math.abs(px[(y * size + x) * 4]! - px[(y * size + ((x + P) % size)) * 4]!);
  return sum / size ** 2;
}

describe('the land outside mixed from its ground picture', () => {
  const src = patchy(64, 30);
  const size = 256;
  const px = mixed(src, 64, size);

  it('no longer repeats every tile, always comes out the same, and keeps its colour', () => {
    expect(apart(px, size)).toBeGreaterThan(8);
    expect(mixed(src, 64, size)).toEqual(px);
    for (let c = 0; c < 3; c++) {
      const mean = (a: Uint8Array) => a.reduce((s, v, i) => (i % 4 === c ? s + v : s), 0) / (a.length / 4);
      expect(Math.abs(mean(px) - mean(src))).toBeLessThan(6);
    }
    expect(px.every((v, i) => i % 4 !== 3 || v === 255)).toBe(true);
  });

  it('goes on over its own edges: no line where the big picture starts again', () => {
    const step = (x: number) => {
      let sum = 0;
      for (let y = 0; y < size; y++) sum += Math.abs(px[(y * size + x) * 4]! - px[(y * size + ((x + 1) % size)) * 4]!) + Math.abs(px[(x * size + y) * 4]! - px[(((x + 1) % size) * size + y) * 4]!);
      return sum / size / 2;
    };
    const inside = Array.from({ length: size - 1 }, (_, x) => step(x));
    expect(step(size - 1)).toBeLessThanOrEqual(Math.max(...inside));
  });

  it('stays as crisp as the picture: no wide rims with two copies half see-through over each other', () => {
    const swing = (a: Uint8Array) => {
      const v = Array.from({ length: a.length / 4 }, (_, i) => a[i * 4]!);
      const mean = v.reduce((s, x) => s + x, 0) / v.length;
      return Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / v.length);
    };
    expect(swing(px) / swing(src)).toBeGreaterThan(0.95);
  });

  it('strews the bumps where it strews the colours', () => {
    // The same picture brighter: every texel of its mix is that much brighter too.
    const bright = src.map((v, i) => (i % 4 === 3 ? 255 : v + 20));
    const other = mixed(bright, 64, size);
    let worst = 0;
    for (let i = 0; i < px.length; i++) if (i % 4 !== 3) worst = Math.max(worst, Math.abs(other[i]! - px[i]! - 20));
    expect(worst).toBeLessThanOrEqual(1);
  });

  it('is for ground that lies as it fell: never paving, tiles or planks, nor lava, whose glow is a third picture', () => {
    const loose = coreMaterials.all().filter(looseGround).map((m) => m.id);
    expect(loose).toEqual(expect.arrayContaining(['core.pbr_snow', 'core.pbr_forest', 'core.pbr_moss', 'core.pbr_rock', 'core.pbr_jungle_rock', 'core.pbr_grass']));
    expect(loose).not.toContain('core.pbr_lava');
    for (const id of loose) expect(['Ground', 'Stone'], id).toContain(coreMaterials.get(id)!.category);
    for (const m of coreMaterials.all()) if (['Brick', 'Tile', 'Wood', 'Metal'].includes(m.category)) expect(loose, m.id).not.toContain(m.id);
  });
});

describe('the land outside in the scene (BackdropVisuals)', () => {
  const engines: NullEngine[] = [];
  afterEach(() => {
    vi.restoreAllMocks();
    for (const e of engines.splice(0)) e.dispose();
  });

  /** A map with ground `ground` outside, whose pictures have a patch `depth` deep. */
  function open(ground: BackdropGround, depth: number) {
    const read = vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation((_face, level = 0) => Promise.resolve(patchySmall(512 >> level, depth)));
    vi.spyOn(BaseTexture.prototype, 'getSize').mockReturnValue({ width: 512, height: 512 } as never);
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const doc = makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
    doc.terrain = newTerrain(160, 2, [0, 0], 'grass');
    doc.backdrop = { sky: 'plain', scenery: 'none', ground, haze: 0 };
    const styler = new MapStyler(s);
    const backdrop = new BackdropVisuals(s, styler);
    const show = (d: MapDocument) => backdrop.build(d, buildMapGeometry(d));
    const land = () => s.getMeshByName('backdrop_ground') as Mesh;
    return { s, doc, styler, backdrop, read, show, land, uv: () => [...land().getVerticesData('uv')!], own: () => land().material as StandardMaterial };
  }
  const patchySmall = (side: number, depth: number): Uint8Array => {
    const px = new Uint8Array(side * side * 4).fill(255);
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) px.fill(128 + depth * Math.sign(Math.cos((x / side) * Math.PI * 2 + 0.01)), (y * side + x) * 4, (y * side + x) * 4 + 3);
    return px;
  };
  const done = (s: Scene) => vi.waitFor(() => expect(s.isLoading).toBe(false), { timeout: 15000, interval: 20 });
  const edgeUp = (doc: MapDocument, by: number): MapDocument => {
    const d = structuredClone(doc);
    for (let r = 20; r < 26; r++) d.terrain!.heights[r * d.terrain!.cols] = by;
    return d;
  };

  it('uneven ground: the scene waits for the mix, then the land has a material of its own that repeats four times as far apart; the map keeps its own', async () => {
    const { s, doc, styler, show, uv, own } = open('snow', 20);
    show(doc);
    const [shared, before] = [own(), uv()];
    expect(shared).toBe(styler.groundMaterial('core.pbr_snow'));
    expect(s.isLoading).toBe(true);
    const colour = shared.diffuseTexture;
    await done(s);
    expect(own()).not.toBe(shared);
    expect(shared.diffuseTexture).toBe(colour);
    expect(own().diffuseTexture).not.toBe(colour);
    expect(own().bumpTexture).not.toBe(shared.bumpTexture);
    expect(own().invertNormalMapY).toBe(shared.invertNormalMapY);
    // Drawn where the shared one was, not last: over hills and sky painted for nothing.
    const order = [...s.materials].sort((a, b) => a.uniqueId - b.uniqueId);
    expect(order.indexOf(own())).toBe(order.indexOf(shared) + 1);
    uv().forEach((v, i) => expect(v).toBeCloseTo(before[i]! / MIX_TILES, 4));
    expect(MIX_SIZE).toBe(1024);
  });

  it('even ground keeps the map\'s material, and only its small copy is read', async () => {
    const { s, doc, styler, read, show, own } = open('grass', UNEVEN - 1);
    show(doc);
    await done(s);
    expect(own()).toBe(styler.groundMaterial('core.pbr_grass'));
    expect(read.mock.calls.map((c) => c[1])).toEqual([6]);
    // (Not again with every stroke in MapMaker.)
    show(edgeUp(doc, 300));
    await done(s);
    expect(read).toHaveBeenCalledTimes(1);
    expect(unevenness(patchySmall(8, UNEVEN - 1))).toBeLessThan(UNEVEN);
    expect(unevenness(patchySmall(8, 20))).toBeGreaterThan(UNEVEN);
  });

  it('MapMaker: strokes at the edge keep the one mix, also one made while it was mixing; another ground lets it go', async () => {
    const { s, doc, read, show, own, land } = open('snow', 20);
    show(doc);
    const first = land();
    show(edgeUp(doc, 300));
    expect(land()).not.toBe(first);
    await done(s);
    const mat = own();
    expect(mat.name).toBe('backdrop_land');
    const reads = read.mock.calls.length;
    show(edgeUp(doc, 500));
    expect(own()).toBe(mat);
    expect(read.mock.calls.length).toBe(reads);
    const sand = structuredClone(doc);
    sand.backdrop!.ground = 'water';
    show(sand);
    expect(s.materials).not.toContain(mat);
    expect(s.textures.filter((t) => t.name.startsWith('outside_'))).toHaveLength(0);
  });

  it('three matches in one scene leave nothing behind, whether the mix was done or not', async () => {
    const { s, doc, styler, show, backdrop } = open('dirt', 20);
    show(doc);
    await done(s);
    backdrop.dispose();
    const [textures, materials] = [s.textures.length, s.materials.length];
    for (let k = 0; k < 3; k++) {
      const b = new BackdropVisuals(s, styler);
      b.build(doc, buildMapGeometry(doc));
      if (k !== 1) await done(s);
      b.dispose();
      await done(s);
      expect(s.textures.length).toBe(textures);
      expect(s.materials.length).toBe(materials);
    }
  });

  it('a match that ends lets go of its scene: nothing of the land outside goes on watching the engine, which MapMaker keeps', async () => {
    const { s, doc, show } = open('snow', 20);
    const engine = s.getEngine();
    const watching = () => engine.onContextRestoredObservable.observers.filter((o) => !o._willBeUnregistered).length;
    expect(watching()).toBe(1);
    show(doc);
    await done(s);
    // (As the match's view does it: the scene goes, and what was built into it isn't let go of one by one.)
    s.dispose();
    expect(watching()).toBe(0);
  });

  it('a lost context: the ground as it is, then mixed again; no copy of the bytes is kept meanwhile', async () => {
    const { s, doc, styler, show, own, uv, backdrop } = open('snow', 20);
    show(doc);
    const plain = uv();
    await done(s);
    const [mat, mixed, count] = [own(), uv(), s.textures.length];
    expect(mat.diffuseTexture!.getInternalTexture()!._bufferView).toBeNull();
    const place = mat.uniqueId;
    const engine = s.getEngine();
    engine.onContextRestoredObservable.notifyObservers(engine);
    expect(own()).toBe(styler.groundMaterial('core.pbr_snow'));
    expect(uv()).toEqual(plain);
    await done(s);
    expect(own()).not.toBe(mat);
    expect(own().name).toBe('backdrop_land');
    expect(uv()).toEqual(mixed);
    expect(own().uniqueId).toBe(place);
    expect(s.textures.length).toBe(count);
    backdrop.dispose();
    engine.onContextRestoredObservable.notifyObservers(engine);
    expect(s.isLoading).toBe(false);
  });

  it('after a lost context a picture that takes long to come back is waited for', async () => {
    const { s, doc, styler, show, own } = open('snow', 20);
    show(doc);
    await done(s);
    const src = styler.groundMaterial('core.pbr_snow').diffuseTexture!;
    let asked = 0;
    const slow = vi.spyOn(src, 'isReady').mockImplementation(() => asked++ > 3);
    const start = Date.now();
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => start + asked * 10000);
    s.getEngine().onContextRestoredObservable.notifyObservers(s.getEngine());
    await done(s);
    clock.mockRestore();
    slow.mockRestore();
    expect(asked).toBeGreaterThan(3);
    expect(own().name).toBe('backdrop_land');
  });

  it('on High the pictures are twice as wide', async () => {
    const { s, doc, styler, own, backdrop } = open('snow', 20);
    backdrop.dispose();
    const made = vi.spyOn(RawTexture, 'CreateRGBATexture');
    new BackdropVisuals(s, styler, undefined, MIX_SIZE_HIGH).build(doc, buildMapGeometry(doc));
    await done(s);
    expect(own().name).toBe('backdrop_land');
    expect(made.mock.calls.filter((c) => c[1] === 2048 && c[2] === 2048)).toHaveLength(2);
  });

  it('a page that can\'t read a picture back keeps the ground as it is', async () => {
    const { s, doc, read, styler, show, own } = open('snow', 20);
    read.mockImplementation(() => null);
    show(doc);
    await done(s);
    expect(own()).toBe(styler.groundMaterial('core.pbr_snow'));
  });
});
