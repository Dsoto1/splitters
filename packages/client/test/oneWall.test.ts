// A player behind one wall of the level isn't drawn (game/oneWall.ts), and nobody who shows may be left out, not for one picture.
import { describe, expect, it, vi } from 'vitest';
import { NullEngine, type NullEngineOptions } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { buildMapGeometry, newMapDocument, type MapDocument, type MapEntity } from '@tiletrigger/shared';
import { BodyCull, selectLiveCandidates } from '../src/game/meshSelection.ts';
import { OneWall, SHOWN_REST, type LevelFaces, type Room } from '../src/game/oneWall.ts';

const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 100 }) : noop2d()), set: () => true });
class NoCanvas {
  constructor(
    public width = 1,
    public height = 1,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
}
vi.stubGlobal('OffscreenCanvas', NoCanvas);
vi.stubGlobal('document', { createElement: () => new NoCanvas(), getElementById: () => null });
vi.stubGlobal('window', { devicePixelRatio: 1, location: { search: '' }, addEventListener: () => undefined });

/** Upright rectangles across the way (at z, from x0 to x1 and y0 to y1), seen from smaller z. */
function wall(z: number, rects: [number, number, number, number][]): LevelFaces {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [x0, y0, x1, y1] of rects) {
    const at = positions.length / 3;
    positions.push(x1, y0, z, x0, y0, z, x0, y1, z, x1, y1, z);
    indices.push(at, at + 2, at + 1, at, at + 3, at + 2);
  }
  return { positions, indices };
}

/** A camera at the origin of a scene two times as wide as high, looking along +z (turned by `yaw`). */
function viewer(at = Vector3.Zero(), yaw = 0) {
  const scene = new Scene(new NullEngine({ renderWidth: 1024, renderHeight: 512, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 } as NullEngineOptions));
  const camera = new FreeCamera('eye', at, scene);
  camera.fov = 1;
  camera.minZ = 0.1;
  camera.maxZ = 500;
  camera.rotation.y = yaw;
  const transform = () => {
    camera.computeWorldMatrix();
    return camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true)).m;
  };
  return { scene, camera, transform };
}

function gathered(level: readonly LevelFaces[]): OneWall {
  const walls = new OneWall(level);
  while (!walls.ready) walls.gather(50);
  return walls;
}
const room = (x: number, y: number, z: number, half = 0.5): Room => ({ x, y, z, half, up: half, down: half });

/** A match's scene with a bot in it: how many bodies the camera at the origin draws with the bot standing at (x, z). */
function match(level: LevelFaces[], walls = gathered(level)) {
  const cull = new BodyCull();
  const v = viewer();
  selectLiveCandidates(v.scene, true, cull, () => walls);
  const root = new TransformNode('bot', v.scene);
  const skin = CreateBox('skin', { size: 1 }, v.scene);
  skin.skeleton = new Skeleton('bones', 'bones', v.scene);
  skin.parent = root;
  skin.alwaysSelectAsActiveMesh = true;
  const at = (x: number, z: number) => {
    cull.clear();
    root.position.set(x, 0, z);
    cull.place(root, x, 0, z, { top: 1.8, bottom: 0, reach: 0.9 });
    v.scene.render();
    return v.scene.getActiveMeshes().length;
  };
  return { ...v, at, root };
}

describe('a player behind one wall', () => {
  const level = [wall(10, [[-6, -3, 6, 3]])];

  it("isn't drawn; one who stands before it, or whose arm could show past its end, is, in the same picture", () => {
    const { at } = match(level);
    expect(at(0, 14)).toBe(0);
    expect(at(0, 8)).toBe(1);
    // An arm's length past the wall's end is enough (it ends at 9.6 m, seen from here at 16 m).
    expect(at(10.6, 16)).toBe(1);
    // Back behind it: a few pictures more are drawn at most, and out again in the very picture it shows.
    for (let turn = 0; turn < 5; turn++) {
      let drawn = 0;
      while (at(0, 14)) drawn++;
      expect(drawn).toBeLessThan(SHOWN_REST);
      for (let n = 0; n < turn; n++) expect(at(0, 14)).toBe(0);
      expect(at(10.6, 16)).toBe(1);
    }
  });

  it('costs next to nothing for those whom no wall hides: a wall is looked for in one picture of six at most', () => {
    const walls = gathered(level);
    const find = vi.spyOn(walls as unknown as { find: () => unknown }, 'find');
    const v = viewer();
    const bodies = Array.from({ length: 12 }, () => ({}));
    let most = 0;
    for (let picture = 0; picture < 60; picture++) {
      const before = find.mock.calls.length;
      walls.look(v.camera, v.transform());
      for (const b of bodies) expect(walls.hides(b, room(0, 0, 8))).toBe(false);
      if (picture) most = Math.max(most, find.mock.calls.length - before);
    }
    expect(find.mock.calls.length).toBeLessThan((60 * 12) / 3.5);
    // (Not all in one picture.)
    expect(most).toBeLessThan(12);
  });

  it('is drawn until the walls are gathered', () => {
    const early = new OneWall(level);
    const { at } = match(level, early);
    expect(at(0, 14)).toBe(1);
    while (!early.ready) early.gather(5);
    expect(at(0, 14)).toBe(0);
  });

  it('is drawn behind a slit, behind two walls that hide only together, and behind a wall seen from its back', () => {
    expect(match([wall(10, [[-6, -3, 0, 3], [0, -3, 6, 3]])]).at(0, 14)).toBe(0);
    expect(match([wall(10, [[-6, -3, 0, 3], [0.004, -3, 6, 3]])]).at(0, 14)).toBe(1);
    expect(match([wall(10, [[-6, -3, 0.1, 3]]), wall(11, [[-0.1, -3, 6, 3]])]).at(0, 14)).toBe(1);
    const back = wall(10, [[-6, -3, 6, 3]]);
    back.indices = [...(back.indices as number[])].map((_, i, ix) => ix[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]!);
    expect(match([back]).at(0, 14)).toBe(1);
  });

  it('is told of for its pose only when no camera drew it and a wall was why', () => {
    const cull = new BodyCull();
    const walls = gathered(level);
    const body = {};
    const from = (v: ReturnType<typeof viewer>) => {
      const m = v.transform();
      walls.look(v.camera, m);
      cull.test(Frustum.GetPlanes(Matrix.FromArray(m)), walls);
    };
    const picture = (x: number, z: number, ...views: ReturnType<typeof viewer>[]) => {
      cull.place(body, x, 0, z, { top: 1.8, bottom: 0, reach: 0.9 });
      for (const v of views) from(v);
      cull.clear();
      return cull.behind.has(body);
    };
    const here = viewer();
    const beyond = viewer(new Vector3(0, 0, 30), Math.PI);
    const away = viewer(new Vector3(0, 0, 0), Math.PI);
    expect(picture(0, 14, here)).toBe(true);
    expect(picture(0, 8, here)).toBe(false);
    // (Split screen: another seat sees it; or looks the other way.)
    expect(picture(0, 14, here, beyond)).toBe(false);
    for (let n = 0; n < SHOWN_REST; n++) picture(0, 14, here, away);
    expect(picture(0, 14, here, away)).toBe(true);
    // (Merely beside the view: turning round is quicker than a pose.)
    expect(picture(0, 14, away)).toBe(false);
    expect(picture(0, 14)).toBe(false);
  });

  it('is drawn where the near plane cuts the wall away (a scope, a camera behind a shoulder)', () => {
    const walls = gathered([wall(0.3, [[-3, -3, 3, 3]])]);
    const v = viewer();
    expect(walls.look(v.camera, v.transform())).toBe(true);
    expect(walls.hides(v, room(0, 0, 6))).toBe(true);
    v.camera.minZ = 0.4;
    walls.look(v.camera, v.transform());
    expect(walls.hides(v, room(0, 0, 6))).toBe(false);
  });

  it('goes by each camera on its own: split screen, a scope, any place and turn', () => {
    const walls = gathered(level);
    const body = {};
    const here = viewer();
    const beside = viewer(new Vector3(20, 0, 0), -0.6);
    const scoped = viewer();
    scoped.camera.fov = 0.05;
    for (let i = 0; i < 3; i++) {
      walls.look(here.camera, here.transform());
      expect(walls.hides(body, room(0, 0, 14))).toBe(true);
      walls.look(beside.camera, beside.transform());
      expect(walls.hides(body, room(0, 0, 14))).toBe(false);
      walls.look(scoped.camera, scoped.transform());
      expect(walls.hides(body, room(0, 0, 14))).toBe(true);
    }
  });

  it('is hidden exactly when every line to the room it takes goes through the wall', () => {
    let seed = 7;
    const rnd = (a: number, b: number) => a + (b - a) * ((seed = (seed * 48271) % 2147483647) / 2147483647);
    const found = [0, 0, 0];
    for (let round = 0; round < 60; round++) {
      // A wall with a window somewhere in it.
      const [wx, wy, ww, wh] = [rnd(-3, 2), rnd(-1.5, 1), rnd(0.02, 1.5), rnd(0.02, 1.5)];
      const rects: [number, number, number, number][] = [[-5, -3, wx, 3], [wx + ww, -3, 5, 3], [wx, -3, wx + ww, wy], [wx, wy + wh, wx + ww, 3]];
      // (12 m along x: the wall lies in one square of the map, else it would be cut in two there.)
      const v = viewer(new Vector3(12, 0, 0));
      const walls = gathered([wall(8, rects.map(([x0, y0, x1, y1]) => [x0 + 12, y0, x1 + 12, y1]))]);
      walls.look(v.camera, v.transform());
      const open = (x: number, y: number) => Math.abs(x) > 5 || Math.abs(y) > 3 || (x > wx && x < wx + ww && y > wy && y < wy + wh);
      for (let n = 0; n < 40; n++) {
        const [x, y, z, h] = [rnd(-9, 9), rnd(-4, 4), rnd(9, 20), rnd(0.1, 0.9)];
        // Lines through a fine net over the room its outline fills on the wall.
        const at = (k: number) => [(x + (k & 1 ? h : -h)) * (8 / (z + (k & 4 ? h : -h))), (y + (k & 2 ? h : -h)) * (8 / (z + (k & 4 ? h : -h)))] as const;
        const c = [0, 1, 2, 3, 4, 5, 6, 7].map(at);
        const [x0, x1, y0, y1] = [Math.min(...c.map((q) => q[0])), Math.max(...c.map((q) => q[0])), Math.min(...c.map((q) => q[1])), Math.max(...c.map((q) => q[1]))];
        let shows = false;
        for (let i = 0; i <= 60 && !shows; i++) for (let j = 0; j <= 60 && !shows; j++) shows = open(x0 + ((x1 - x0) * i) / 60, y0 + ((y1 - y0) * j) / 60);
        const hidden = walls.hides({}, room(x + 12, y, z, h));
        if (hidden) expect(shows, `round ${round}, box ${n}`).toBe(false);
        found[hidden ? 1 : 0]!++;
        // (The net can miss a window's thin edge, so only the clear cases the other way.)
        if (!shows && !hidden) found[2]!++;
      }
    }
    expect(found[1]).toBeGreaterThan(300);
    expect(found[2]).toBeLessThan(15);
  });

  it('is worked out from the level as it is drawn: a block hides who is behind it from every side, and not who stands on it', async () => {
    const { MapStyler } = await import('../src/mapMeshes.ts');
    // (Far from the room a new map starts with. Solid: what can break or move isn't in the level's mesh, and hides nobody.)
    const block = (behaviour: string) => ({ id: 'hall', kind: 'block', position: [60, 0, 60], size: [8, 4, 8], material: 'core.concrete', behaviour }) as unknown as MapEntity;
    const doc: MapDocument = { ...newMapDocument(), entities: [block('solid')] };
    const styler = new MapStyler(new Scene(new NullEngine()));
    styler.build(doc, buildMapGeometry(doc), 'map');
    const walls = gathered(styler.wallFaces());
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + 0.1;
      const v = viewer(new Vector3(60 - Math.sin(a) * 14, 1.6, 60 - Math.cos(a) * 14), a);
      walls.look(v.camera, v.transform());
      const past = (d: number, y: number, side = 0): Room => ({ x: 60 + Math.sin(a) * d + Math.cos(a) * side, y, z: 60 + Math.cos(a) * d - Math.sin(a) * side, half: 0.6, up: 1.9, down: 0.1 });
      expect(walls.hides({}, past(9, 0)), `side ${k}`).toBe(true);
      expect(walls.hides({}, past(-9, 0)), `side ${k}, before it`).toBe(false);
      expect(walls.hides({}, past(0, 4.2)), `side ${k}, on it`).toBe(false);
      expect(walls.hides({}, past(9, 0, 12)), `side ${k}, beside it`).toBe(false);
    }
    const loose: MapDocument = { ...newMapDocument(), entities: [block('breakable')] };
    const other = new MapStyler(new Scene(new NullEngine()));
    other.build(loose, buildMapGeometry(loose), 'map');
    const none = gathered(other.wallFaces());
    const v = viewer(new Vector3(60, 1.6, 46));
    none.look(v.camera, v.transform());
    expect(none.hides({}, { x: 60, y: 0, z: 69, half: 0.6, up: 1.9, down: 0.1 })).toBe(false);
  });
});
