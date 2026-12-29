import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { builtInSetPieces, buildMapGeometry, coreCatalog, newMapDocument, picturedFromBehind, type MapDocument, type MountDef, type TileDefinition } from '@tiletrigger/shared';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { PaletteBuilder } from '../src/editor/paletteBuilder.ts';
import { ModelThumbnails } from '../src/frontend/modelThumbs.ts';

vi.mock('virtual:map-index', () => ({ default: [] }));

/**
 * MapMaker's one picture maker draws its pictures one at a time: a picture that fails must fail only for whoever asked
 * for it (the queue goes on to the next), and a mount whose tire file fails leaves nothing of the body behind.
 */
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  vi.restoreAllMocks();
});

type Inner = { scene: Scene; models: { instantiate: (path: string, name: string) => Promise<TransformNode> } };
function setup() {
  const engine = new NullEngine();
  engines.push(engine);
  const thumbs = new ModelThumbnails(engine);
  const inner = thumbs as unknown as Inner;
  return { thumbs, inner };
}
const outcome = (p: Promise<string>) =>
  p.then(
    (v) => v,
    (e: unknown) => `failed: ${(e as Error).message}`,
  );

describe('ModelThumbnails', () => {
  it('a failed picture fails only for its own asker: the queue goes on, and the picture can be asked for again', async () => {
    const { thumbs } = setup();
    const proto = ModelThumbnails.prototype as unknown as Record<string, (...a: unknown[]) => Promise<string>>;
    let broken = true;
    const started: string[] = [];
    vi.spyOn(proto, 'render' as never).mockImplementation((async (path: string) => {
      started.push(path);
      await Promise.resolve();
      if (path === 'bad.glb' && broken) throw new Error('bad.glb: 404');
      return `pic:${path}`;
    }) as never);
    vi.spyOn(proto, 'renderTile' as never).mockImplementation((async (def: TileDefinition) => (started.push(`tile:${def.id}`), `tile:${def.id}`)) as never);
    vi.spyOn(proto, 'renderMount' as never).mockImplementation((async (def: MountDef) => (started.push(`mount:${def.model}`), `mount:${def.model}`)) as never);
    vi.spyOn(proto, 'renderMap' as never).mockImplementation((async () => (started.push('map'), 'map')) as never);

    const bad = thumbs.get('bad.glb');
    const queued = thumbs.get('queued.glb');
    const again = thumbs.get('queued.glb');
    const tile = thumbs.getTile({ id: 'wall' } as TileDefinition);
    const mount = thumbs.getMount({ id: 'jeep', model: 'jeep.glb', wheels: { model: 'tire.glb', at: [[1, 0, 1]], radius: 0.4, width: 0.3 } } as unknown as MountDef);
    const map = thumbs.getMap('set', {} as MapDocument, []);
    expect(again).toBe(queued);
    // (Before: every one of these failed with bad.glb's error, and none of them started.)
    expect(await Promise.all([bad, queued, tile, mount, map].map(outcome))).toEqual(['failed: bad.glb: 404', 'pic:queued.glb', 'tile:wall', 'mount:jeep.glb', 'map']);
    expect(await outcome(thumbs.get('later.glb'))).toBe('pic:later.glb');
    // The failed one is asked again (forgotten, not cached) and comes in now.
    broken = false;
    expect(await outcome(thumbs.get('bad.glb'))).toBe('pic:bad.glb');
    expect(started).toEqual(['bad.glb', 'queued.glb', 'tile:wall', 'mount:jeep.glb', 'map', 'later.glb', 'bad.glb']);
  });

  it('a tile that is a model is pictured with it, standing where the game stands it, and leaves nothing behind; one whose file fails has no picture', async () => {
    const { thumbs, inner } = setup();
    let broken = false;
    inner.models.instantiate = async (path: string, name: string) => {
      if (broken) throw new Error(`${path}: 404`);
      const root = new TransformNode(name, inner.scene);
      CreateBox(`${name}:${path}`, { size: 1 }, inner.scene).parent = root;
      return root;
    };
    const drawn: [string, number[]][] = [];
    vi.spyOn(ModelThumbnails.prototype as unknown as Record<string, (...a: unknown[]) => Promise<string>>, 'renderMeshes' as never).mockImplementation((async (meshes: AbstractMesh[]) => {
      for (const m of meshes) if (m.name.includes('.glb')) drawn.push([m.name.split(':')[1]!, m.getAbsolutePosition().asArray()]);
      return 'pic';
    }) as never);
    // (Before: the tile's floor alone, a bare slab.)
    expect(await outcome(thumbs.getTile(coreCatalog.get('city.highrise')!))).toBe('pic');
    expect(drawn).toEqual([['packs/city_highrise.glb', [-8, 0, -8]]]);
    expect(inner.scene.meshes.filter((m) => m.name.includes('.glb'))).toEqual([]);
    broken = true;
    expect(await outcome(thumbs.getTile(coreCatalog.get('city.midrise')!))).toBe('failed: packs/city_midrise.glb: 404');
  });

  it('a model is pictured from its front, lit from that side; one whose front is behind from there; a tile and a set piece as they are laid out', async () => {
    const { thumbs, inner } = setup();
    inner.models.instantiate = async (path: string, name: string) => {
      const root = new TransformNode(name, inner.scene);
      CreateBox(`${name}_box`, { size: 1 }, inner.scene).parent = root;
      return root;
    };
    const { camera, renderMeshes } = thumbs as unknown as { camera: FreeCamera; renderMeshes: (...a: unknown[]) => Promise<string> };
    const key = inner.scene.lights.find((l): l is DirectionalLight => l instanceof DirectionalLight)!;
    // (No picture comes out of the empty engine: where the camera and the light stood for it is what counts.)
    const box = CreateBox('box', { size: 1 }, inner.scene);
    await outcome(thumbs.get('kit/sign.crest_wall.glb'));
    expect([Math.sign(camera.position.z), Math.sign(key.direction.z)]).toEqual([1, -1]);
    for (const view of ['tile', 'piece']) {
      await outcome(renderMeshes.call(thumbs, [box], view, 96, 0));
      expect([view, Math.sign(camera.position.z), Math.sign(key.direction.z)]).toEqual([view, -1, 1]);
    }
    await outcome(thumbs.get('props/hs_fridge.glb', 'back'));
    expect([Math.sign(camera.position.z), Math.sign(key.direction.z)]).toEqual([-1, 1]);
    await outcome(thumbs.get('kit/sign.honours.glb'));
    expect([Math.sign(camera.position.z), Math.sign(key.direction.z)]).toEqual([1, -1]);
  });

  it('a tile that stands with its wall towards the picture (the Side Stair) is turned half round for it, any other one is not', async () => {
    const { thumbs } = setup();
    // Where a picture's walls and steps lie, in the mean of all their corners.
    const middles: number[][] = [];
    vi.spyOn(ModelThumbnails.prototype as unknown as Record<string, (meshes: AbstractMesh[]) => Promise<string>>, 'renderMeshes').mockImplementation(async (meshes) => {
      const at = meshes.flatMap((m) => {
        const p = m.getVerticesData('position')!;
        return Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3]!, p[i * 3 + 2]!]);
      });
      middles.push([0, 1].map((k) => Math.round((at.reduce((sum, v) => sum + v[k]!, 0) / at.length) * 1000) / 1000));
      return 'png';
    });
    const stair = coreCatalog.get('core.stairs_side')!;
    await thumbs.getTile(stair, 80);
    await thumbs.getTile({ ...stair, pictured: undefined }, 81);
    const [turned, asBuilt] = middles;
    // Its wall and the flights before it stand at -z, where the pictures look from.
    expect(asBuilt![1]).toBeLessThan(-0.5);
    expect(turned).toEqual([-asBuilt![0]!, -asBuilt![1]!]);
    // The city's buildings too: their windows and doors are at +z.
    expect(coreCatalog.all().filter((t) => t.pictured).map((t) => t.id).sort()).toEqual(['city.brownstone', 'city.highrise', 'city.midrise', 'core.stairs_side']);
  }, 30_000);

  it('a set piece known by the side behind (the Rappelling Tower: its red wall) is turned half round for its picture too', () => {
    const library = builtInSetPieces();
    const palette = new PaletteBuilder({ setPieceLib: library, doc: newMapDocument('a map') } as unknown as EditorApp);
    /** From the middle of the whole piece to its part of that material, on the ground. */
    const towards = (id: string, material: string) => {
      const boxes = buildMapGeometry(palette.setPieceThumbDoc(library.pieces.get(id)!).doc);
      const middle = (list: typeof boxes, k: 0 | 2) => (Math.min(...list.map((b) => b.min[k])) + Math.max(...list.map((b) => b.max[k]))) / 2;
      const part = boxes.filter((b) => JSON.stringify(b).includes(material));
      expect(part.length).toBeGreaterThan(0);
      return ([0, 2] as const).map((k) => middle(part, k) - middle(boxes, k));
    };
    // The pictures look from -z.
    expect(towards('setpiece.rappel_tower', 'core.worn_red_boards')[1]).toBeLessThan(-0.5);
    expect([...picturedFromBehind]).toEqual(['setpiece.rappel_tower']);
  });

  it("the Armory's pictures: the outline fills 96 % of the width or 84 % of the height, in the middle, with the light from the camera's side", async () => {
    const { thumbs, inner } = setup();
    const { camera } = thumbs as unknown as { camera: FreeCamera };
    const render = (thumbs as unknown as { renderMeshes: (m: AbstractMesh[], view: string, size: number, ms: number) => Promise<string> }).renderMeshes.bind(thumbs);
    /** The box's edges in the picture: -1 to 1, both ways. */
    const edges = async (width: number, height: number, depth: number) => {
      const gun = CreateBox('gun', { width, height, depth }, inner.scene);
      gun.position.set(0.3, 1.2, -0.4);
      await render([gun], 'large', 1152, 0).catch(() => undefined);
      const seen = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix());
      const at = gun.getBoundingInfo().boundingBox.vectorsWorld.map((v) => Vector3.TransformCoordinates(v, seen));
      gun.dispose();
      return { left: Math.min(...at.map((v) => v.x)), right: Math.max(...at.map((v) => v.x)), low: Math.min(...at.map((v) => v.y)), high: Math.max(...at.map((v) => v.y)) };
    };
    const long = await edges(0.06, 0.2, 0.9);
    expect([long.left, long.right].map((v) => +v.toFixed(2))).toEqual([-0.96, 0.96]);
    expect(long.high).toBeLessThan(0.84);
    expect(long.high + long.low).toBeCloseTo(0, 1);
    const tall = await edges(0.1, 0.9, 0.5);
    expect([tall.low, tall.high].map((v) => +v.toFixed(2))).toEqual([-0.84, 0.84]);
    expect(tall.right).toBeLessThan(0.9);
    // The camera stands at -x of what it draws: the light goes the same way as it looks.
    const key = inner.scene.lights.find((l) => l instanceof DirectionalLight) as DirectionalLight;
    const looks = () => camera.getTarget().subtract(camera.position).normalize();
    expect(looks().x).toBeGreaterThan(0.9);
    expect(key.direction.x).toBeGreaterThan(0);
    // A shield, far broader than it is long, is seen from its front (+z), and lit from there.
    const shield = await edges(0.56, 0.95, 0.08);
    expect(looks().z).toBeLessThan(-0.8);
    expect(key.direction.z).toBeLessThan(0);
    expect(shield.right - shield.left).toBeGreaterThan(0.35);
  });

  for (const order of ['body first', 'a tire after the failure'] as const) {
    it(`a mount whose tire file fails leaves no model in the picture scene (${order})`, async () => {
      const { thumbs, inner } = setup();
      vi.spyOn(ModelThumbnails.prototype as unknown as Record<string, () => Promise<string>>, 'renderMeshes').mockImplementation(async () => 'png');
      let tires = 0;
      inner.models.instantiate = async (path: string, name: string) => {
        if (path === 'tire.glb') {
          const k = tires++;
          // The first tire fails; with `a tire after the failure` the second comes in later than that.
          if (k === 0) {
            await new Promise((r) => setTimeout(r, 1));
            throw new Error('tire.glb: 404');
          }
          if (order === 'a tire after the failure') await new Promise((r) => setTimeout(r, 10));
        }
        const root = new TransformNode(name, inner.scene);
        CreateBox(`${name}_box`, { size: 1 }, inner.scene).parent = root;
        return root;
      };
      const def = { id: 'jeep', model: 'jeep.glb', wheels: { model: 'tire.glb', at: [[1, 0, 1], [-1, 0, 1]], radius: 0.4, width: 0.3 } } as unknown as MountDef;
      expect(await outcome(thumbs.getMount(def))).toBe('failed: tire.glb: 404');
      await new Promise((r) => setTimeout(r, 30));
      const left = inner.scene.transformNodes.filter((n) => /^thumb(body|tire)/.test(n.name) && !n.isDisposed());
      // (Before: the body, and a late tire, stayed in the picture scene for good.)
      expect(left.map((n) => n.name)).toEqual([]);
    });
  }
});
