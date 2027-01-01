import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CORE_WEAPONS, THROWABLE_DEFS, type ThrowableKind, type Vec3 } from '@tiletrigger/shared';
import { cloudReady } from './cloudShadows.ts';

/**
 * The EMP Pulse Disruptor's one sign, the broken ring (docs/weapons/2026-12-26-emp-plan.md, step 3), in four places:
 * - before the muzzle, three arcs that slide shut as it charges: closed means charged;
 * - round the orb in flight, small or wide with the charge;
 * - along the ground as it bursts, dashes running out to its true reach and standing there a moment;
 * - over whatever is switched off, dashes that go out one after the other, clockwise, until its power is back.
 * Told by shape, never by colour alone. It is calm by itself: no white, no flash, nothing that blinks, its light under
 * a cap and eased in, so it is the same with Reduce flashing on and off (docs/LOOK.md, "Reduce flashing").
 */
const EMP = CORE_WEAPONS['core.emp']!.projectile!.emp!;
export const EMP_CYAN = '#4fb4d8';
/** How much of its colour it gives as light of its own: read at night, and well under a flash. */
const GLOW = 0.72;
/** The burst: out to its reach in this long (eased), then standing there, then gone (ms). */
export const BURST = { spread: 500, stand: 250, fade: 350 } as const;
const BURST_ALPHA = 0.8;
const HALO_DASHES = 12;

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** How far out the burst's ring is (a share of its reach) and how strongly drawn, `ms` after it burst. */
export function burstAt(ms: number): { out: number; alpha: number } {
  const out = 1 - (1 - clamp(ms / BURST.spread)) ** 3;
  const leaving = clamp((ms - BURST.spread - BURST.stand) / BURST.fade);
  return { out, alpha: BURST_ALPHA * clamp(ms / 120) * (1 - leaving) };
}

/** The muzzle ring's three arcs at a charge of `f`: each from and to, in radians; at 1 they meet, one closed ring. */
export function arcSpans(f: number): [number, number][] {
  const third = (Math.PI * 2) / 3;
  const half = (third / 2) * (0.62 + 0.38 * clamp(f));
  return [0, 1, 2].map((i) => [Math.PI / 2 + i * third - half, Math.PI / 2 + i * third + half]);
}

/** `n` even dashes round a circle, clockwise from the top as seen from in front, each `fill` of its place. */
export function dashSpans(n: number, fill: number): [number, number][] {
  const step = (Math.PI * 2) / n;
  return Array.from({ length: n }, (_, i) => [Math.PI / 2 - (i + fill) * step, Math.PI / 2 - i * step]);
}

/** How many of a halo's dashes still stand with `share` (1 to 0) of its time left: the last one until the very end. */
export const dashesLeft = (share: number, n = HALO_DASHES): number => Math.min(n, Math.max(0, Math.ceil(clamp(share) * n - 1e-6)));

/**
 * How long each thing stays off, by what the bursts say (a mount's index, a mine's id): hit again, its time starts anew
 * and doesn't add up. One nobody told of (it was off before you came) has no time known: its ring stays whole.
 */
export class OffTimes {
  private readonly of = new Map<string, { from: number; ms: number }>();

  hit(key: string, seconds: number, now: number): void {
    this.of.set(key, { from: now, ms: seconds * 1000 });
  }

  /** What is left of its time, 1 to 0. */
  share(key: string, now: number): number {
    const t = this.of.get(key);
    return t ? clamp(1 - (now - t.from) / t.ms) : 1;
  }

  /** Whether it is known to be off still (a mine: no snapshot says so). */
  on(key: string, now: number): boolean {
    const t = this.of.get(key);
    return !!t && now - t.from < t.ms;
  }

  drop(key: string): void {
    this.of.delete(key);
  }

  clear(): void {
    this.of.clear();
  }
}

/** Seconds a mine of this kind is off by an EMP: the EMP's own time, then its arming anew. */
export const mineOffSeconds = (kind: ThrowableKind): number => EMP.mine + (THROWABLE_DEFS[kind].projectile.mine?.armSeconds ?? 0);
/** Seconds a vehicle or a turret is off. */
export const mountOffSeconds = (kind: string): number => (kind === 'vehicle' ? EMP.vehicle : EMP.turret);

// ---------------------------------------------------------------- shapes

const STEPS = 6;
/** Arcs of a ring in the XY plane, facing Z: a flat band `wide` across and `deep` through, each arc of STEPS pieces. */
export function arcPositions(spans: readonly (readonly [number, number])[], r: number, wide: number, deep: number): number[] {
  const out: number[] = [];
  for (const [a, b] of spans)
    for (let s = 0; s <= STEPS; s++) {
      const t = a + ((b - a) * s) / STEPS;
      const c = Math.cos(t);
      const n = Math.sin(t);
      for (const [q, z] of [[r - wide / 2, -deep / 2], [r + wide / 2, -deep / 2], [r + wide / 2, deep / 2], [r - wide / 2, deep / 2]] as const) out.push(c * q, n * q, z);
    }
  return out;
}

/** Their faces: the band's four sides along the arc and its two ends. The same number for every arc, one arc after another. */
function arcIndices(arcs: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < arcs; k++) {
    const at = k * (STEPS + 1) * 4;
    for (let s = 0; s < STEPS; s++)
      for (let e = 0; e < 4; e++) {
        const a = at + s * 4 + e;
        const b = at + s * 4 + ((e + 1) % 4);
        out.push(a, b, b + 4, a, b + 4, a + 4);
      }
    const end = at + STEPS * 4;
    out.push(at, at + 2, at + 1, at, at + 3, at + 2, end, end + 1, end + 2, end, end + 2, end + 3);
  }
  return out;
}
const PER_ARC = STEPS * 4 * 6 + 12;

function arcMesh(scene: Scene, name: string, spans: readonly (readonly [number, number])[], r: number, wide: number, deep: number, material: StandardMaterial, moving = false): Mesh {
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = arcPositions(spans, r, wide, deep);
  data.indices = arcIndices(spans.length);
  data.normals = [];
  VertexData.ComputeNormals(data.positions, data.indices, data.normals);
  data.applyToMesh(mesh, moving);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.metadata = { castsNoShadow: true };
  return mesh;
}

const materials = new WeakMap<Scene, Map<string, StandardMaterial>>();
/** One material a look for the scene. Exported for the start of a match and test/lateShaders.test.ts. */
export function empMaterial(scene: Scene, name: 'line' | 'metal'): StandardMaterial {
  let of = materials.get(scene);
  if (!of) materials.set(scene, (of = new Map()));
  let m = of.get(name);
  if (!m) {
    m = new StandardMaterial(`emp_${name}`, scene);
    if (name === 'metal') m.diffuseColor = Color3.FromHexString('#2b3036');
    else {
      // (All its light is its own: the same by day and by night, and it lights nothing round it.)
      m.diffuseColor = Color3.Black();
      m.emissiveColor = Color3.FromHexString(EMP_CYAN).scale(GLOW);
    }
    m.specularColor = Color3.Black();
    m.backFaceCulling = false;
    cloudReady(m);
    of.set(name, m);
  }
  return m;
}

/**
 * The orb in flight: the gun's own broken ring let go. A dark core with a lit belt, the dashed ring going round it (wide
 * for a well charged one) and three thin arcs across that.
 */
export function buildOrb(scene: Scene, parent: TransformNode, id: number, wide: boolean): void {
  const line = empMaterial(scene, 'line');
  const metal = empMaterial(scene, 'metal');
  const r = wide ? 0.12 : 0.08;
  const core = CreateSphere(`pulseCore_${id}`, { diameter: r * 2, segments: 8 }, scene);
  core.material = metal;
  const belt = arcMesh(scene, `pulseBelt_${id}`, [[0, Math.PI * 2]], r * 1.01, r * 0.12, r * 0.5, line);
  const ring = arcMesh(scene, `pulseRing_${id}`, dashSpans(wide ? 9 : 5, 0.6), wide ? 0.36 : 0.2, wide ? 0.026 : 0.02, 0.026, line);
  const across = arcMesh(scene, `pulseArcs_${id}`, arcSpans(0.35), wide ? 0.24 : 0.14, 0.014, 0.02, line);
  ring.rotation.x = 1.1;
  belt.rotation.x = 1.1;
  across.rotation.set(-0.5, 0, 0.6);
  for (const m of [core, belt, ring, across]) {
    m.isPickable = false;
    m.parent = parent;
  }
}

/** The ring before an EMP's muzzle (`at`, in the gun's space): dark arcs, a cyan line along their inner edge. */
export class MuzzleRing {
  readonly root: TransformNode;
  private readonly arcs: { mesh: Mesh; r: number; wide: number; deep: number }[];
  private f = 0;
  private drawn = -1;
  private at = 0;

  constructor(scene: Scene, gun: TransformNode, muzzle: { x: number; y: number; z: number }, group = 0) {
    this.root = new TransformNode('empMuzzle', scene);
    this.root.parent = gun;
    this.root.position.set(muzzle.x, muzzle.y, muzzle.z + 0.03);
    const spans = arcSpans(0);
    this.arcs = ([['metal', 0.064, 0.014, 0.022], ['line', 0.055, 0.005, 0.024]] as const).map(([look, r, wide, deep]) => {
      const mesh = arcMesh(scene, `empArcs_${look}`, spans, r, wide, deep, empMaterial(scene, look), true);
      mesh.parent = this.root;
      mesh.renderingGroupId = group;
      return { mesh, r, wide, deep };
    });
  }

  /** How far its arcs have closed (0 to 1). */
  get shut(): number {
    return this.f;
  }

  /** The charge now (0 to 1): the arcs follow it as it rises, and spring open again once it is let go. */
  update(charge: number, now: number): void {
    const dt = Math.max(0, now - this.at);
    this.at = now;
    this.f = charge >= this.f ? charge : Math.max(charge, this.f - dt / 160);
    if (Math.abs(this.f - this.drawn) < 0.004 && !(this.f === 0 && this.drawn !== 0)) return;
    this.drawn = this.f;
    const spans = arcSpans(this.f);
    for (const { mesh, r, wide, deep } of this.arcs) mesh.updateVerticesData('position', arcPositions(spans, r, wide, deep));
  }
}

interface Halo {
  mesh: Mesh;
  left: number;
  seen: number;
}

/** What the EMP draws in the world besides guns and orbs: bursts, and the halos over what is off. */
export class EmpFx {
  readonly times = new OffTimes();
  private bursts: { mesh: Mesh; r: number; born: number }[] = [];
  private readonly halos = new Map<string, Halo>();
  private readonly rings = new Map<TransformNode, MuzzleRing>();
  private frame = 0;
  /** Counted for the browser tests and the flicker check. */
  readonly counts = { bursts: 0, halos: 0 };

  constructor(private readonly scene: Scene) {}

  /** Its materials made with the match, not by the first shot of a fight. */
  warm(): void {
    empMaterial(this.scene, 'line');
    empMaterial(this.scene, 'metal');
  }

  /**
   * The loading gate's warm-up (GameView.warmBatches): a burst's ring as it fades, the one thing here drawn see-through.
   * A speck on `stage`, near invisible, until the returned end.
   */
  warmDraw(stage: TransformNode): () => void {
    const ring = this.burstRing();
    ring.parent = stage;
    ring.scaling.setAll(0.002);
    ring.visibility = 0.01;
    ring.alwaysSelectAsActiveMesh = true;
    return () => ring.dispose();
  }

  get active(): number {
    return this.bursts.length;
  }

  /** Guns whose ring is shut now, or as good as (for the browser tests): yours and everybody's you see. */
  get ringsShut(): number {
    return [...this.rings.values()].filter((r) => r.shut > 0.9).length;
  }

  /** How many things wear a halo now. */
  get halosShown(): number {
    return this.halos.size;
  }

  /** The burst's ring, 1 m in radius, flat: its dashes stand up a little so a bump in the ground doesn't hide them. */
  private burstRing(): Mesh {
    const ring = arcMesh(this.scene, 'empBurst', dashSpans(24, 0.58), 1, 0.012, 0.03, empMaterial(this.scene, 'line'));
    ring.rotation.x = Math.PI / 2;
    // From its first frame, not a frame later (the atmosphere's sweep of new meshes): one program, not two.
    ring.receiveShadows = true;
    return ring;
  }

  /** An EMP burst: its ring at `at` (on the ground under it, or in the air where it is), out to `r` metres. */
  burst(at: Vec3, r: number, now = performance.now()): void {
    this.counts.bursts++;
    const mesh = this.burstRing();
    mesh.position.set(at.x, at.y, at.z);
    mesh.scaling.setAll(0.01);
    mesh.visibility = 0;
    this.bursts.push({ mesh, r, born: now });
  }

  /** The halo over a thing that is off, this frame: `at` its middle, `r` its radius. Not asked for in a frame: gone. */
  halo(key: string, at: Vec3, r: number, now: number): void {
    const left = dashesLeft(this.times.share(key, now));
    if (left <= 0) return;
    let h = this.halos.get(key);
    if (!h) {
      const mesh = arcMesh(this.scene, `empHalo_${key}`, dashSpans(HALO_DASHES, 0.7), 1, 0.2, 0.08, empMaterial(this.scene, 'line'));
      mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
      this.counts.halos++;
      this.halos.set(key, (h = { mesh, left: HALO_DASHES, seen: 0 }));
    }
    h.seen = this.frame;
    h.mesh.position.set(at.x, at.y, at.z);
    h.mesh.scaling.setAll(r);
    if (h.left !== left) {
      // The first dashes in the list are the first to go, clockwise from the top.
      h.left = left;
      const sub = h.mesh.subMeshes[0]!;
      sub.indexStart = (HALO_DASHES - left) * PER_ARC;
      sub.indexCount = left * PER_ARC;
    }
  }

  /** The ring before an EMP in somebody's hands, at its charge (0 to 1), each frame. */
  muzzle(gun: TransformNode, at: { x: number; y: number; z: number }, charge: number, now: number, group = 0): void {
    let ring = this.rings.get(gun);
    if (!ring) {
      this.rings.set(gun, (ring = new MuzzleRing(this.scene, gun, at, group)));
      gun.onDisposeObservable.addOnce(() => this.rings.delete(gun));
    }
    ring.update(charge, now);
  }

  /** Each frame, once everything has asked for its halo. */
  update(now: number): void {
    this.bursts = this.bursts.filter((b) => {
      const ms = now - b.born;
      if (ms >= BURST.spread + BURST.stand + BURST.fade) {
        b.mesh.dispose();
        return false;
      }
      const { out, alpha } = burstAt(ms);
      b.mesh.scaling.setAll(Math.max(0.01, out * b.r));
      b.mesh.visibility = alpha;
      return true;
    });
    for (const [key, h] of this.halos)
      if (h.seen !== this.frame) {
        h.mesh.dispose();
        this.halos.delete(key);
      }
    this.frame++;
  }

  /** Everything runs again (a round over or begun), or the map goes. */
  clear(): void {
    this.times.clear();
    for (const b of this.bursts) b.mesh.dispose();
    for (const h of this.halos.values()) h.mesh.dispose();
    this.bursts = [];
    this.halos.clear();
  }
}
