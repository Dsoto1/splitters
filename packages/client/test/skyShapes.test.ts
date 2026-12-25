import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { SKIES, buildMapGeometry, type MapDocument, type MapWeather } from '@tiletrigger/shared';
import { BackdropVisuals } from '../src/backdrop.ts';
import { CloudLayer } from '../src/game/cloudLayer.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import { makeMap } from '../../shared/test/helpers.ts';

// The sky and the clouds stand round the camera itself, so a corner of theirs often lies exactly beside the picture: the
// clouds' middle at every level look, a corner of the sky at every look along a diagonal (40 fixed starts face that way).
// A software renderer draws a triangle wrongly that runs from such a corner into the picture: large flat pieces of sky
// over the ground and the houses, the clouds gone (docs/LOOK.md, "The sky's shape"). None can where every triangle is
// narrow, seen from the camera: the widest picture (a 32:9 screen, at full speed in a vehicle) reaches 74.4 degrees from
// its middle to its corners, and a corner exactly beside it lies 90 degrees away.
const WIDEST = 15;

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 2, 0), s);
  return s;
}

function sky(s: Scene, id: string, hours?: number, cycling = false): void {
  const styler = { groundMaterial: () => new StandardMaterial('g', s), groundScale: () => 8, surfaceMaterial: () => new StandardMaterial('s', s) } as unknown as MapStyler;
  const map = { ...makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]), timeOfDay: hours, backdrop: { sky: id, scenery: 'none', ground: 'none', haze: 0 } } as unknown as MapDocument;
  const backdrop = new BackdropVisuals(s, styler);
  backdrop.cycling = cycling;
  backdrop.build(map, buildMapGeometry(map));
}

/** Of what goes with the camera: the widest triangle as the camera sees it (degrees between two corners), and how far its corners are. */
function shape(m: AbstractMesh): { widest: number; near: number; far: number } {
  const p = m.getVerticesData('position')!;
  const ix = m.getIndices()!;
  const at = (i: number) => new Vector3(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!).add(m.position);
  const apart = (a: Vector3, b: Vector3) => (Math.acos(Math.min(1, Vector3.Dot(a, b) / (a.length() * b.length()))) * 180) / Math.PI;
  let widest = 0;
  let [near, far] = [Infinity, 0];
  for (let i = 0; i < ix.length; i += 3) {
    const [a, b, c] = [at(ix[i]!), at(ix[i + 1]!), at(ix[i + 2]!)];
    widest = Math.max(widest, apart(a, b), apart(b, c), apart(c, a));
    for (const v of [a, b, c]) [near, far] = [Math.min(near, v.length()), Math.max(far, v.length())];
  }
  return { widest, near, far };
}

const goesAlong = (s: Scene) => s.meshes.filter((m) => m.infiniteDistance);

describe('the shapes of the sky and the clouds', () => {
  it('every sky: no triangle can reach into the picture from beside it', () => {
    let seen = 0;
    for (const [id, k] of SKIES) {
      if (!k.file && id !== 'space') continue;
      const s = scene();
      sky(s, id);
      const all = goesAlong(s);
      expect(all.map((m) => m.name), id).toEqual(['backdrop_sky']);
      expect(shape(all[0]!).widest, id).toBeLessThan(WIDEST);
      seen++;
    }
    expect(seen).toBeGreaterThan(3);
  });

  it('two skies blended at dusk, the day cycle\'s too: the second one nearer everywhere, both the same all round', () => {
    for (const cycling of [false, true]) {
      const s = scene();
      sky(s, 'clear', 18.5, cycling);
      const [under, over] = ['backdrop_sky', 'backdrop_sky_blend'].map((n) => shape(s.getMeshByName(n)!)) as [ReturnType<typeof shape>, ReturnType<typeof shape>];
      for (const k of [under, over]) {
        expect(k.widest).toBeLessThan(WIDEST);
        // (Corners equally far, or the picture would bend: its place is worked out at the corners and shared out between them.)
        expect(k.far - k.near).toBeLessThan(0.01);
      }
      expect(under.near - over.far).toBeGreaterThan(5);
    }
  });

  it('the clouds: none of their triangles either, and the layer lies inside the sky', () => {
    const s = scene();
    sky(s, 'clear');
    const clouds = new CloudLayer(s, 'low');
    clouds.set({ clouds: 0.6, wind: 0.3 } as unknown as MapWeather);
    const layer = s.getMeshByName('cloud_layer')!;
    expect(layer.infiniteDistance).toBe(true);
    expect(shape(layer).widest).toBeLessThan(WIDEST);
    expect(goesAlong(s).map((m) => m.name).sort()).toEqual(['backdrop_sky', 'cloud_layer']);
    // (A round shape's flat pieces lie a little inside its corners: a cell of 10 degrees at most 0.8 %.)
    expect(shape(layer).far).toBeLessThan(shape(s.getMeshByName('backdrop_sky')!).near * 0.99);
    clouds.dispose();
  });
});
