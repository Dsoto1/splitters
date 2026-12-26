import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { cloudReady } from './cloudShadows.ts';
import { FOAM_COLOR } from './foamWall.ts';

/**
 * The Barrier Foam Cannon's charges on the gun in your hands: a gauge on its left side turned to you, four foam pucks
 * one over the other. A charge spent sinks into its dark hole from the top, one that comes back rises out of it, so a
 * full and an empty place differ in shape and in light and dark, not in colour. Only on your own gun: a page doesn't
 * know what others have left. (The model's own canister has no window.)
 */
const PUCKS = 4;
const PUCK = 0.027;
/** The gauge's middle in the gun's space (m; content/weapons/barrier_foam.json's model, +z forward). */
const AT = [-0.085, 0.07, -0.02] as const;
/** How long a puck takes to go or come (s). */
const MOVE_SECONDS = 0.25;

interface Gauge {
  pucks: Mesh[];
  /** How far out each puck stands now, 0 to 1. */
  out: number[];
  at: number;
}
const gauges = new WeakMap<TransformNode, Gauge>();
const materials = new WeakMap<Scene, Record<'plate' | 'hole' | 'foam', StandardMaterial>>();

/** The gauge's materials (made with the first cannon in hand, mid-match). Exported for test/cloudReadyModes.test.ts. */
export function puckMaterials(scene: Scene): Record<'plate' | 'hole' | 'foam', StandardMaterial> {
  let of = materials.get(scene);
  if (!of) {
    const make = (name: string, hex: string, own: number) => {
      const m = new StandardMaterial(`foamPuck_${name}`, scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(0.06, 0.06, 0.06);
      // (A little light of their own, steady, so they can be told apart at night too.)
      m.emissiveColor = m.diffuseColor.scale(own);
      cloudReady(m);
      return m;
    };
    materials.set(scene, (of = { plate: make('plate', '#3b4046', 0.05), hole: make('hole', '#0f1113', 0), foam: make('foam', FOAM_COLOR, 0.28) }));
  }
  return of;
}

function build(gun: TransformNode): Gauge {
  const scene = gun.getScene();
  const mats = puckMaterials(scene);
  const add = (m: Mesh, material: StandardMaterial, x: number, y: number, z: number) => {
    m.material = material;
    m.parent = gun;
    m.position.set(AT[0] + x, AT[1] + y, AT[2] + z);
    m.isPickable = false;
    // Over the world, like the gun (view.ts setViewmodel).
    m.renderingGroupId = 1;
    return m;
  };
  const step = PUCK + 0.004;
  add(CreateBox('foamGauge', { width: PUCK + 0.014, height: step * PUCKS + 0.012, depth: 0.018 }, scene), mats.plate, 0, 0, 0);
  add(CreateBox('foamGaugeArm', { width: 0.05, height: 0.03, depth: 0.014 }, scene), mats.plate, 0.04, -0.01, 0);
  const round = (name: string, d: number, h: number, material: StandardMaterial, y: number, z: number) => {
    const m = add(CreateCylinder(name, { diameter: d, height: h, tessellation: 20 }, scene), material, 0, y, z);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  const pucks: Mesh[] = [];
  for (let i = 0; i < PUCKS; i++) {
    const y = (i - (PUCKS - 1) / 2) * step;
    round('foamHole', PUCK, 0.002, mats.hole, y, -0.0095);
    pucks.push(round(`foamPuck_${i}`, PUCK * 0.86, 0.012, mats.foam, y, 0));
  }
  return { pucks, out: [], at: performance.now() };
}

/**
 * The gauge on `gun` (made at the first call) at `charges`; called every frame the cannon is in your hands. Null: dark,
 * telling nothing (an EMP has your display: empOut.ts); it is gone at once, and back at once as it then is.
 */
export function showCharges(gun: TransformNode, charges: number | null): void {
  let g = gauges.get(gun);
  if (!g) gauges.set(gun, (g = build(gun)));
  const now = performance.now();
  const step = Math.max(0, (now - g.at) / 1000) / MOVE_SECONDS;
  g.at = now;
  if (charges === null) {
    for (const p of g.pucks) p.setEnabled(false);
    g.out.length = 0;
    return;
  }
  g.pucks.forEach((p, i) => {
    const want = i < charges ? 1 : 0;
    const had = g.out[i] ?? want;
    const out = (g.out[i] = want > had ? Math.min(want, had + step) : Math.max(want, had - step));
    p.setEnabled(out > 0);
    p.position.z = AT[2] - 0.004 - 0.011 * out;
    p.scaling.x = p.scaling.z = 0.6 + 0.4 * out;
  });
}
