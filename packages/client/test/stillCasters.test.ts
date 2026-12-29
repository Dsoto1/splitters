import { describe, expect, it } from 'vitest';
import { Observable } from '@babylonjs/core/Misc/observable';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { ShadowCache } from '../src/game/shadowCache.ts';

/**
 * DOOR-SHADOWS (docs/verify/2026-12-26-stj-capacity/kept-shadow.md): on High a door that came to rest, or began to move,
 * anywhere on the map had every static caster of all three cascades drawn again in that one frame.
 *
 * The shadow cache as Atmosphere runs it, over a sun straight overhead: three squares round the camera, a list of casters,
 * and in place of pictures the sets of what each cascade's depth shows ("door 3 as it stood at its 5th place").
 */
const HALF = [10, 30, 90];
const STILL = 60;

/** A caster as far as the cache looks at one: a ball at (x, z). */
class Thing {
  metadata: Record<string, unknown> | null = null;
  parent: unknown = null;
  skeleton = null;
  isAnInstance = false;
  hasInstances = false;
  hasThinInstances = false;
  isVisible = true;
  gone = false;
  /** Its shadow shader is compiled. */
  ready = true;
  place = 0;
  sourceMesh: Thing | null = null;
  private readonly w = { m: Float32Array.from(Matrix.Identity().m), updateFlag: 1 };
  constructor(
    readonly name: string,
    x: number,
    z: number,
    readonly r = 1,
  ) {
    this.w.m[12] = x;
    this.w.m[14] = z;
  }
  to(x: number, z: number): void {
    this.w.m[12] = x;
    this.w.m[14] = z;
    this.w.updateFlag++;
    this.place++;
  }
  at = () => [this.w.m[12]!, this.w.m[14]!] as const;
  getWorldMatrix = () => this.w;
  getBoundingInfo = () => ({ boundingSphere: { centerWorld: { x: this.w.m[12]!, y: 0, z: this.w.m[14]! }, radiusWorld: this.r } });
  isDisposed = () => this.gone;
  isEnabled = () => true;
  /** As a cascade's depth has it: this thing, as it stands. */
  get look(): string {
    return `${this.name}@${this.place}`;
  }
}

function world(casters: Thing[], layers = 3) {
  const eye = { x: 0, z: 0 };
  // The square round the camera, -1..1 across (as Babylon's transform of a cascade under this sun).
  const toSquare = (half: number) => Matrix.FromValues(1 / half, 0, 0, 0, 0, 0, 1, 0, 0, 1 / half, 0, 0, -eye.x / half, -eye.z / half, 0, 1);
  const map = { onBeforeBindObservable: new Observable(), onClearObservable: new Observable(), onAfterRenderObservable: new Observable() };
  const shown: Set<string>[] = HALF.map(() => new Set());
  const kept: Set<string>[] = HALF.map(() => new Set());
  const depth = {
    copy: (L: number, toCache: boolean) => {
      if (toCache) kept[L] = new Set(shown[L]);
      else shown[L] = new Set(kept[L]);
      return true;
    },
    dispose: () => {},
  };
  const all = <T>(make: () => T): T[] => HALF.map(make);
  const csm = {
    _currentLayer: 0,
    stabilizeCascades: true,
    numCascades: layers,
    _viewMatrices: all(() => Matrix.Identity()),
    _projectionMatrices: all(() => Matrix.Identity()),
    _transformMatrices: all(() => Matrix.Identity()),
    _cascadeMinExtents: all(() => new Vector3()),
    _cascadeMaxExtents: all(() => new Vector3()),
    _frustumCenter: all(() => new Vector3()),
    _shadowCameraPos: all(() => new Vector3()),
    _transformMatricesAsArray: new Float32Array(48),
    _lightDirection: new Vector3(0, -1, 0),
    _frustumCornersWorldSpace: all(() => [new Vector3()]),
    _getCamera: () => ({ globalPosition: new Vector3(eye.x, 0, eye.z) }),
    _computeCascadeFrustum(i: number) {
      this._frustumCornersWorldSpace[i] = [new Vector3(eye.x + HALF[i]!, 0, eye.z)];
    },
    _computeMatrices() {
      for (let i = 0; i < layers; i++) {
        this._computeCascadeFrustum(i);
        this._transformMatrices[i]!.copyFrom(toSquare(this._cascadeMaxExtents[i]!.x));
      }
    },
  };
  const lists = (from: Thing[]) => ({ data: from.map((m) => ({ getRenderingMesh: () => m })), length: from.length });
  const none = { data: [], length: 0 };
  /** How far the square of layer `L` reaches now, as it is drawn. */
  const inSquare = (m: Thing, L: number) => {
    const t = layers === 1 ? toSquare(HALF[0]!).m : csm._transformMatrices[L]!.m;
    const [x, z] = m.at();
    return Math.abs(x * t[0]! + t[12]!) <= 1 + m.r * t[0]! && Math.abs(z * t[9]! + t[13]!) <= 1 + m.r * t[9]!;
  };
  /** The copies one draw of `m` draws. */
  const drawn = (m: Thing) => ((m.metadata?.stillCopies as Thing[] | undefined) ?? [m]).filter((c) => !c.gone && c.isVisible);
  const gen = {
    getShadowMap: () => map,
    getTransformMatrix: () => toSquare(HALF[0]!),
    isReady: (sub: { getRenderingMesh(): Thing }) => sub.getRenderingMesh().ready,
    _renderForShadowMap: (...from: { data: { getRenderingMesh(): Thing }[]; length: number }[]) => {
      for (const list of from)
        for (let i = 0; i < list.length; i++) {
          const m = list.data[i]!.getRenderingMesh();
          if (!gen.isReady(list.data[i]!)) continue;
          const L = layers === 1 ? 0 : csm._currentLayer;
          drew.push(`${L} ${m.name}`);
          for (const c of drawn(m)) if (inSquare(c, L)) shown[L]!.add(c.look);
        }
    },
  };
  /** Every draw: its cascade and what it drew. */
  const drew: string[] = [];
  const cache = new (ShadowCache as unknown as new (...a: unknown[]) => ShadowCache)({}, gen, layers === 1 ? null : csm, depth, layers);
  /** One frame, as Atmosphere's list and its test of each caster have it: how many layers drew their static casters. */
  const frame = (): number => {
    const before = cache.stats.redraws;
    if (layers > 1) csm._computeMatrices();
    map.onBeforeBindObservable.notifyObservers(0);
    const here = casters.filter((m) => !m.gone);
    const moving = here.filter((m) => !cache.isStatic(m as unknown as AbstractMesh));
    for (let L = 0; L < layers; L++) {
      csm._currentLayer = L;
      shown[L] = new Set();
      map.onClearObservable.notifyObservers(null as never);
      const list = cache.drawsStatic(L) ? here : moving.filter((m) => !cache.isStatic(m as unknown as AbstractMesh, L));
      if (list.length) gen._renderForShadowMap(lists(list), none, none, none);
      map.onAfterRenderObservable.notifyObservers(0);
    }
    return cache.stats.redraws - before;
  };
  /** What each layer's square holds and doesn't show, and what it shows that isn't so (any more). */
  const wrong = () =>
    shown.slice(0, layers).map((has, L) => {
      const is = new Set(casters.flatMap((m) => (m.gone ? [] : drawn(m))).filter((c) => inSquare(c, L)).map((c) => c.look));
      return { missing: [...is].filter((l) => !has.has(l)), old: [...has].filter((l) => !is.has(l)) };
    });
  /** All of it at rest and kept, and the cascades' own every-few-seconds redraw (REFRESH_FRAMES) more than 200 frames away. */
  const settle = () => {
    for (let i = 0; i < 200; i++) frame();
    cache.invalidate();
    frame();
    expect(frame()).toBe(0);
    cache.stats.adds = 0;
  };
  return { cache, frame, wrong, eye, shown, settle, drawn: drew };
}

const wall = () => {
  const w = new Thing('wall', 2, 2, 3);
  w.metadata = { shadowProxy: true };
  return w;
};

describe('doors and the static shadow cache', () => {
  it('one that starts has one cascade drawn again a frame, one that stops none; nothing is missing, nothing old stays longer than two frames', () => {
    const door = new Thing('door', 5, 4);
    const w = world([wall(), door]);
    w.settle();
    // It swings for a second, then rests again.
    const counts: number[] = [];
    let late = 0;
    for (let i = 0; i < 200; i++) {
      if (i < 60) door.to(5 + (i + 1) / 100, 4);
      counts.push(w.frame());
      const wrong = w.wrong();
      expect(wrong.map((x) => x.missing)).toEqual([[], [], []]);
      late = wrong.some((x) => x.old.length) ? late + 1 : 0;
      expect(late).toBeLessThanOrEqual(2);
      // (The nearest shows it right from the first frame on.)
      expect(wrong[0]!.old).toEqual([]);
    }
    expect(Math.max(...counts)).toBe(1);
    // Three as it goes; as it comes to rest each depth takes it in, it alone (`?perfoff=shadowadd`: three more).
    expect(counts.reduce((a, b) => a + b, 0)).toBe(3);
    expect(w.cache.stats.adds).toBe(3);
    expect(w.shown.every((s) => s.has(door.look))).toBe(true);
  });

  it('one far off touches only the cascades it stands in, and none out of them all', () => {
    const mid = new Thing('mid', 50, 0);
    const far = new Thing('far', 400, 0);
    const w = world([wall(), mid, far]);
    w.settle();
    let redraws = 0;
    for (let i = 0; i < 100; i++) {
      if (i < 5) far.to(401 + i, 0);
      redraws += w.frame();
    }
    expect(redraws).toBe(0);
    for (let i = 0; i < 100; i++) {
      if (i < 5) mid.to(51 + i, 0);
      redraws += w.frame();
    }
    // Out of the far one's depth, and back into it without a redraw.
    expect(redraws).toBe(1);
    expect(w.cache.stats.adds).toBe(1);
  });

  it('doors that share a part: only copies in the square count', () => {
    const doors = [new Thing('near', 4, 0), new Thing('off', 300, 0)];
    const part = new Thing('part', 0, 0);
    part.hasInstances = true;
    part.metadata = { stillCopies: doors };
    const w = world([wall(), part]);
    w.settle();
    let redraws = 0;
    for (let i = 0; i < 120; i++) {
      doors[1]!.to(301 + i, 0);
      redraws += w.frame();
      expect(w.wrong().map((x) => x.missing)).toEqual([[], [], []]);
    }
    expect(redraws).toBe(0);
    // The near one moves: the other's shadow, were it here, would go on being drawn with it.
    doors[0]!.to(4.5, 0);
    expect(w.frame()).toBe(1);
    expect(w.wrong()[0]).toEqual({ missing: [], old: [] });
  });

  it('one that is broken or goes leaves every cascade within three frames', () => {
    const door = new Thing('door', 5, 4);
    const pane = new Thing('pane', -5, 4);
    const w = world([wall(), door, pane]);
    w.settle();
    pane.gone = true;
    door.isVisible = false;
    expect([w.frame(), w.frame(), w.frame(), w.frame()]).toEqual([1, 1, 1, 0]);
    expect(w.wrong()).toEqual([1, 2, 3].map(() => ({ missing: [], old: [] })));
  });

  it('one that came to rest is kept as it stands: the wall is not drawn again, and it is no longer drawn on top', () => {
    const door = new Thing('door', 5, 4);
    const w = world([wall(), door]);
    w.settle();
    door.to(6, 4);
    for (let i = 0; i < STILL; i++) w.frame();
    const on = () => [0, 1, 2].map((L) => w.cache.isStatic(door as unknown as AbstractMesh, L));
    expect(on()).toEqual([false, false, false]);
    w.drawn.length = 0;
    w.frame();
    // Each cascade: the door, once, out of the kept depth's sight until then; not the wall.
    expect(w.drawn).toEqual(['0 door', '1 door', '2 door']);
    expect(on()).toEqual([true, true, true]);
    w.drawn.length = 0;
    w.frame();
    expect(w.drawn).toEqual([]);
    expect(w.wrong()).toEqual([1, 2, 3].map(() => ({ missing: [], old: [] })));
  });

  it('one whose shadow shader still compiles is taken in once it can be drawn, and nothing else is drawn again for it', () => {
    const door = new Thing('door', 5, 4);
    const w = world([wall(), door]);
    w.settle();
    door.to(6, 4);
    for (let i = 0; i < STILL; i++) w.frame();
    door.ready = false;
    let redraws = 0;
    for (let i = 0; i < 5; i++) redraws += w.frame();
    expect(w.cache.isStatic(door as unknown as AbstractMesh, 2)).toBe(false);
    door.ready = true;
    redraws += w.frame() + w.frame();
    expect(redraws).toBe(0);
    expect(w.cache.isStatic(door as unknown as AbstractMesh)).toBe(true);
    expect(w.wrong()).toEqual([1, 2, 3].map(() => ({ missing: [], old: [] })));
  });

  it("Medium's one box: drawn again only for what stands in it", () => {
    const near = new Thing('near', 5, 4);
    const far = new Thing('far', 40, 0);
    const w = world([wall(), near, far], 1);
    w.settle();
    far.to(41, 0);
    let redraws = 0;
    for (let i = 0; i < STILL + 10; i++) redraws += w.frame();
    expect(redraws).toBe(0);
    near.to(5, 5);
    for (let i = 0; i < STILL + 10; i++) {
      redraws += w.frame();
      expect(w.wrong()).toEqual([{ missing: [], old: [] }]);
    }
    expect(redraws).toBe(1);
    expect(w.cache.stats.adds).toBe(1);
  });

  it('a crowd of them, moving, stopping, going and coming back as the camera walks: never a shadow missing, old ones two frames at most', () => {
    let seed = 7;
    const random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
    const doors = Array.from({ length: 40 }, (_, i) => new Thing(`door${i}`, random() * 240 - 120, random() * 240 - 120, 0.5 + random() * 2));
    const shared = Array.from({ length: 12 }, (_, i) => new Thing(`copy${i}`, random() * 240 - 120, random() * 240 - 120));
    const part = new Thing('part', 0, 0);
    part.hasInstances = true;
    part.metadata = { stillCopies: shared };
    const w = world([wall(), part, ...doors]);
    const late = [0, 0, 0];
    let most = 0;
    const busy = new Map<Thing, number>();
    for (let f = 0; f < 6000; f++) {
      const m = random() < 0.02 ? [...doors, ...shared][Math.floor(random() * 52)]! : null;
      if (m) busy.set(m, f + 1 + Math.floor(random() * 90));
      for (const [t, end] of busy) {
        const [x, z] = t.at();
        t.to(x + random() - 0.5, z + random() - 0.5);
        if (f >= end) busy.delete(t);
      }
      if (random() < 0.004) {
        const d = doors[Math.floor(random() * 40)]!;
        d.isVisible = !d.isVisible;
      }
      if (f % 900 > 600) w.eye.x += 0.09;
      const n = w.frame();
      if (f < 200) continue;
      if (f % 900 <= 600) most = Math.max(most, n);
      w.wrong().forEach((x, L) => {
        expect(x.missing, `frame ${f} layer ${L}`).toEqual([]);
        late[L] = x.old.length ? late[L]! + 1 : 0;
        // (More may begin to move while the first waits: the longest waiting goes first, so each layer has its turn within three frames.)
        expect(late[L], `frame ${f} layer ${L}: ${x.old}`).toBeLessThanOrEqual(2);
      });
    }
    // Standing, the light still: one for doors, and at most one more that was due anyway.
    expect(most).toBeLessThanOrEqual(2);
  });
});
