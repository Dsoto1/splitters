import { afterEach, describe, expect, it } from 'vitest';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { PROJECTILE_VISUALS } from '@tiletrigger/shared';
import { createArsenalProjectile } from '../src/game/arsenalVisuals.ts';
import { SpentShots } from '../src/game/spentShots.ts';
import { SWARM_FX, SWARM_SIZE, SWARM_TUBES, SwarmFx, tubeBurn } from '../src/game/swarmFx.ts';
import { GameView } from '../src/game/view.ts';

describe("the Swarm Launcher's flames and trails", () => {
  const engines: NullEngine[] = [];
  afterEach(() => void engines.splice(0).forEach((e) => e.dispose()));
  function sky(trails = true) {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const camera = new FreeCamera('eye', new Vector3(0, 0, -5), scene);
    camera.getViewMatrix(true);
    const fx = new SwarmFx(scene);
    const mesh = scene.getMeshByName('swarmFx')!;
    const draw = (now: number) => {
      fx.update(now, trails);
      if (mesh.isEnabled()) scene.onBeforeCameraRenderObservable.notifyObservers(camera);
      return fx.counts();
    };
    return { scene, fx, mesh, draw };
  }
  // (A volley's four flames made and thrown away again cost up to 72 ms in one picture with six volleys at once.)
  it("builds no flame of the Bamboo Rockets' kind for the launcher's own rockets", () => {
    const { scene } = sky();
    const names = (own: boolean) => createArsenalProjectile(scene, own ? 1 : 2, 'swarm', own).getChildMeshes().map((m) => m.name);
    expect(names(true)).toEqual(['swarm_1']);
    expect(names(false)).toEqual(['swarm_2', 'swarmFlame_2']);
  });
  const EAST = new Vector3(0.3, 0, 0);
  /** `n` rockets flying east for `ms`, a picture every 16 ms. */
  const fly = (s: ReturnType<typeof sky>, n: number, ms: number, z = 0) => {
    let now = 0;
    for (; now <= ms; now += 16) {
      for (let id = 0; id < n; id++) s.fx.fly(id, new Vector3(now * 0.02, id * 0.1, z), EAST, now);
      s.draw(now);
    }
    return now - 16;
  };

  it('is one mesh however many fly, never more than its limits, and off when nothing does', () => {
    const s = sky();
    expect(s.draw(0)).toEqual({ rockets: 0, trails: 0, volleys: 0, triangles: 0 });
    expect(s.mesh.isEnabled()).toBe(false);
    const meshes = s.scene.meshes.length;
    fly(s, 200, 200);
    expect(s.scene.meshes.length).toBe(meshes);
    expect(s.fx.counts()).toMatchObject({ rockets: SWARM_FX.flames, trails: SWARM_FX.trails });
  });

  // (Owner, 2027-01-02: the missiles slightly larger in flight. The model is 32 cm.)
  it("the launcher's rockets are drawn at 36 cm, built or used again; Bamboo Rockets stay as they are", () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    let launched = true;
    const view = Object.assign(Object.create(GameView.prototype) as object, {
      scene, seats: [{}], projectiles: new Map(), spentShots: new SpentShots(), swarmFx: new SwarmFx(scene), projectileRooms: null,
      zoneVisuals: { hint: () => undefined }, empFx: { times: { on: () => false, drop: () => undefined } },
      swarmLaunched: () => launched,
      createProjectile: (id: number, _look: string, own: boolean) => Object.assign(createArsenalProjectile(scene, id, 'swarm', own), { metadata: { launched: own } }),
    }) as unknown as GameView;
    const code = PROJECTILE_VISUALS.indexOf('swarm');
    const size = (id: number) => scene.getTransformNodeByName(`proj_${id}`)!.scaling.asArray();
    const shoot = (id: number) => {
      for (let t = 0; t < 3; t++) view.updateProjectiles(new Map([[id, [t, 2, 3, code, -1] as never]]));
      const at = size(id);
      view.updateProjectiles(new Map());
      return at;
    };
    expect(SWARM_SIZE * 32).toBeCloseTo(36, 5);
    expect(shoot(1)).toEqual([SWARM_SIZE, SWARM_SIZE, SWARM_SIZE]);
    const bodies = scene.transformNodes.length;
    expect(shoot(2)).toEqual([SWARM_SIZE, SWARM_SIZE, SWARM_SIZE]);
    expect(scene.transformNodes.length, 'the same body again').toBe(bodies);
    launched = false;
    expect(shoot(3)).toEqual([1, 1, 1]);
    expect(shoot(4)).toEqual([1, 1, 1]);
  });

  it('the flame starts at the nozzle of the rocket as large as it is drawn', () => {
    const s = sky();
    fly(s, 1, 300);
    const p = s.mesh.getVerticesData('position')!;
    // (The trail's first point is the nozzle; the rocket stands at 288 ms * 0.02.)
    expect(288 * 0.02 - p[0]!).toBeCloseTo(0.15 * SWARM_SIZE, 2);
  });

  it("a trail follows the way flown, and is gone 0.15 s after its rocket", () => {
    const s = sky();
    const end = fly(s, 1, 300);
    const p = s.mesh.getVerticesData('position')!;
    // (Its first points: the nozzle, then back along the way.)
    const xs = [0, 3, 6, 9].map((k) => p[k * 3]!);
    for (let k = 1; k < xs.length; k++) expect(xs[k]!).toBeLessThanOrEqual(xs[k - 1]!);
    expect(xs[0]! - xs[3]!).toBeGreaterThan(0.5);
    s.fx.gone(0);
    expect(s.draw(end + 60)).toMatchObject({ rockets: 0, trails: 1 });
    expect(s.draw(end + SWARM_FX.trailMs)).toMatchObject({ rockets: 0, trails: 0 });
    expect(s.mesh.isEnabled()).toBe(false);
  });

  it('far rockets and Low have the flame alone', () => {
    const near = sky();
    fly(near, 1, 200);
    const flame = 66;
    expect(near.fx.counts().triangles).toBeGreaterThan(flame);
    const far = sky();
    fly(far, 1, 200, SWARM_FX.trailFar + 5);
    expect(far.fx.counts().triangles).toBe(flame);
    const low = sky(false);
    fly(low, 1, 200);
    expect(low.fx.counts().triangles).toBe(flame);
  });

  it('a volley burns at four tubes of its own on the gun as drawn, then is over', () => {
    const s = sky();
    let x = 0;
    const tubes = [[-1, 0, 0], [1, 0, 0], [-1, 1, 0], [1, 1, 0]] as const;
    s.fx.leave(() => Matrix.Translation(x, 0, 0), tubes, 0, false);
    expect(s.draw(10)).toMatchObject({ volleys: 1, triangles: 264 });
    const first = s.mesh.getVerticesData('position')![0]!;
    x = 3;
    s.draw(20);
    expect(s.mesh.getVerticesData('position')![0]! - first).toBeCloseTo(3, 1);
    expect(s.draw(SWARM_FX.tubeMs).volleys).toBe(0);
  });

  // (Without them every picture with a see-through thing in it failed in the engine's sorting, _RenderSorted.)
  it('keeps its bounds for the sorting while it draws only what this picture holds', () => {
    const s = sky();
    fly(s, 1, 200);
    const part = s.mesh.subMeshes[0]!;
    expect(part.indexCount).toBe(s.fx.counts().triangles * 3);
    expect(part.getBoundingInfo()).toBeTruthy();
  });

  it('everything fades out to its edges: smoke and fire, no ribbon and no card', () => {
    const s = sky();
    fly(s, 1, 300);
    const p = s.mesh.getVerticesData('position')!;
    const c = s.mesh.getVerticesData('color')!;
    const wide = (row: number) => Math.hypot(...[0, 1, 2].map((k) => p[(row * 3 + 1) * 3 + k]! - p[(row * 3 + 2) * 3 + k]!));
    // (Three points across at each step of a trail: its middle, and nothing left at either side.)
    for (let row = 0; row < 6; row++) expect([c[(row * 3 + 1) * 4 + 3], c[(row * 3 + 2) * 4 + 3]]).toEqual([0, 0]);
    expect(c[3]!).toBeGreaterThan(0.2);
    expect(wide(6)).toBeLessThan(wide(3));
    const f = sky();
    // (Off to one side: seen end on it is its round glow alone.)
    f.fx.leave(() => Matrix.Translation(2, 0, 0), [[0, 0, 0]], 0, false);
    f.draw(10);
    const q = f.mesh.getVerticesData('color')!;
    for (let row = 0; row < 11; row++) expect([q[(row * 3 + 1) * 4 + 3], q[(row * 3 + 2) * 4 + 3]]).toEqual([0, 0]);
  });

  it("the tubes' flames lean 10 degrees at most off the barrel, yours too", () => {
    for (const own of [false, true]) {
      const s = sky();
      const tubes = SWARM_TUBES.map(([x, y]) => [x, y, 0] as const);
      s.fx.leave(() => Matrix.Identity(), tubes, 0, false, own);
      s.draw(10);
      const p = s.mesh.getVerticesData('position')!;
      for (let k = 0; k < 4; k++) {
        const [root, tip] = [k * 54 + 3, k * 54 + 15].map((v) => [p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!]);
        const d = [0, 1, 2].map((j) => tip![j]! - root![j]!);
        expect(d[2]!).toBeGreaterThan(0.1);
        expect((Math.atan2(Math.hypot(d[0]!, d[1]!), d[2]!) * 180) / Math.PI).toBeLessThan(10.1);
      }
    }
  });

  it('Reduce flashing: the tubes ease in, stay dim, and never rise twice', () => {
    expect(tubeBurn(0, false)).toBe(1);
    expect(tubeBurn(0, true)).toBe(0);
    const at = Array.from({ length: SWARM_FX.calmMs }, (_, ms) => tubeBurn(ms, true));
    expect(Math.max(...at)).toBeLessThan(0.35);
    const top = at.indexOf(Math.max(...at));
    expect(top).toBeGreaterThan(60);
    expect(at.slice(0, top).every((v, k) => k === 0 || v >= at[k - 1]!)).toBe(true);
    expect(at.slice(top).every((v, k, a) => k === 0 || v <= a[k - 1]!)).toBe(true);
  });
});
