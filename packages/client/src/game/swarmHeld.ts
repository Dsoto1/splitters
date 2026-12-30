import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { cloudReady } from './cloudShadows.ts';

/**
 * The Swarm Launcher in your own hands (owner, 2026-12-29; docs/ARSENAL.md, "Swarm Launcher"): a short shove back as a
 * volley leaves, and its four lights, one for each volley in it: one goes out as a volley leaves, and the reload fills
 * them again. A picture only: the camera, the crosshair and the aim are never touched.
 *
 * The lights are the model's own cyan lights. What is drawn here is dark covers over the spent ones, one small mesh for
 * all; a full launcher draws nothing. Nothing blinks: a cover comes and goes smoothly, slower with Reduce flashing on.
 */
export const SWARM_HELD = {
  /** The shove: how long it takes to come and to go (s), how far back (m) and up (rad) at its height. */
  inS: 0.035,
  outS: 0.26,
  back: 0.035,
  up: 0.045,
  /** How fast a light may change (its whole range a second), and with Reduce flashing on. */
  rate: 5,
  calmRate: 2,
  /** How dark a spent light is (1: gone). */
  dark: 0.92,
} as const;

/** The model's four lights, one above the other behind its receiver (m, in the held gun's own space): the lowest goes out last; both sides alike. */
const BARS = [0.0722, 0.0785, 0.0849, 0.0914] as const;
const [HALF_Y, BACK_Z, FRONT_Z, OUT_X] = [0.0033, -0.2376, -0.2228, 0.0343] as const;
/** They slant: the topmost's glow reaches this much higher. */
const TOP_MORE = 0.0035;
const COVER = [0.012, 0.014, 0.017] as const;

/** How far the shove has come `s` seconds after a volley (0..1): in at once, out softly, never past its rest. */
export function swarmShove(s: number): number {
  const { inS, outS } = SWARM_HELD;
  if (s < 0 || s >= inS + outS) return 0;
  if (s < inS) return s / inS;
  const left = 1 - (s - inS) / outS;
  return left * left * (3 - 2 * left);
}

/** How lit each light is to be (0..1) with `rounds` of `magazine` in the gun, and `done` of a reload gone (0..1, null: none under way). */
export function swarmLights(rounds: number, magazine: number, done: number | null, into: number[] = [0, 0, 0, 0]): number[] {
  const full = done === null ? rounds : rounds + (magazine - rounds) * Math.min(1, Math.max(0, done));
  const lit = (Math.max(0, full) / Math.max(1, magazine)) * BARS.length;
  for (let k = 0; k < BARS.length; k++) into[k] = Math.min(1, Math.max(0, lit - k));
  return into;
}

export interface SwarmHeldNow {
  rounds: number;
  magazine: number;
  /** How much of a reload is done (0..1); null while none is. */
  done: number | null;
  /** The gun's kick as the view has it (it jumps up as a shot leaves), and how much of the shove to draw (less aiming, larger pictures). */
  kick: number;
  share: number;
  calm: boolean;
  /** In view (not while you are dead, or it is put aside for a scope), and when (ms). */
  seen: boolean;
  at: number;
}

/** One seat's launcher. */
export class SwarmHeld {
  private mesh: Mesh | null = null;
  /** One a seat: a gun that is dropped takes its mesh along, never its material. */
  private mat: StandardMaterial | null = null;
  private on: TransformNode | null = null;
  private readonly lit = [1, 1, 1, 1];
  private readonly want = [1, 1, 1, 1];
  private readonly drawn = [1, 1, 1, 1];
  private since = Infinity;
  private kick = 0;
  /** When it was last in view. */
  private last = -Infinity;

  /** Once a picture while it is in hand, after its own place is set: `root` is what the gun hangs on, `gun` its model. */
  step(dt: number, root: TransformNode, gun: TransformNode | undefined, now: SwarmHeldNow): void {
    this.since = now.kick > this.kick + 0.05 ? 0 : this.since + dt;
    this.kick = now.kick;
    const shove = swarmShove(this.since) * now.share;
    if (shove > 0) {
      root.position.z -= SWARM_HELD.back * shove;
      root.rotation.x -= SWARM_HELD.up * shove;
    }
    if (!gun) return;
    swarmLights(now.rounds, now.magazine, now.done, this.want);
    // (Taken in hand, also again, or a new life: the true count at once, with no play. Its sharper copy coming is neither.)
    const fresh = now.at - this.last > dt * 1000 + 100;
    if (now.seen) this.last = now.at;
    const most = (now.calm ? SWARM_HELD.calmRate : SWARM_HELD.rate) * dt;
    for (let k = 0; k < 4; k++) this.lit[k] = fresh ? this.want[k]! : this.lit[k]! + Math.min(most, Math.max(-most, this.want[k]! - this.lit[k]!));
    if (this.on !== gun) this.hang(gun);
    this.draw();
  }

  /** How lit each is drawn, and whether anything is (tests). */
  shown(): { lit: number[]; drawn: boolean } {
    return { lit: [...this.lit], drawn: !!this.mesh && !this.mesh.isDisposed() && this.mesh.isEnabled(false) };
  }

  dispose(): void {
    this.mesh?.dispose();
    this.mat?.dispose();
    this.mesh = this.mat = this.on = null;
  }

  private hang(gun: TransformNode): void {
    this.on = gun;
    if (!this.mesh || this.mesh.isDisposed()) this.mesh = covers(gun, (this.mat ??= coverPaint(gun)));
    this.mesh.parent = gun;
    // Drawn as the gun is: by the same cameras, in the same turn.
    const like = gun.getChildMeshes().find((m) => m !== this.mesh && m.getTotalVertices() > 0);
    if (like) {
      this.mesh.layerMask = like.layerMask;
      this.mesh.renderingGroupId = like.renderingGroupId;
    }
    this.drawn.fill(-1);
  }

  private draw(): void {
    const mesh = this.mesh!;
    let same = true;
    let any = false;
    for (let k = 0; k < 4; k++) {
      if (this.lit[k] !== this.drawn[k]) same = false;
      if (this.lit[k]! < 1) any = true;
    }
    if (same) return;
    const c = mesh.getVerticesData(VertexBuffer.ColorKind)!;
    for (let k = 0; k < 4; k++) {
      this.drawn[k] = this.lit[k]!;
      // (Eight corners a bar: four on each side.)
      for (let v = k * 8; v < k * 8 + 8; v++) c[v * 4 + 3] = SWARM_HELD.dark * (1 - this.lit[k]!);
    }
    mesh.updateVerticesData(VertexBuffer.ColorKind, c);
    mesh.setEnabled(any);
  }
}

function covers(gun: TransformNode, mat: StandardMaterial): Mesh {
  const scene = gun.getScene();
  const mesh = new Mesh('swarmLights', scene);
  const data = new VertexData();
  const [positions, colors, indices]: [number[], number[], number[]] = [[], [], []];
  for (const y of BARS) {
    const high = HALF_Y + (y === BARS[3] ? TOP_MORE : 0);
    for (const side of [-1, 1]) {
      const v = positions.length / 3;
      for (const [z, dy] of [[BACK_Z, -HALF_Y], [FRONT_Z, -HALF_Y], [FRONT_Z, high], [BACK_Z, high]] as const) {
        positions.push(side * OUT_X, y + dy, z);
        colors.push(...COVER, 0);
      }
      indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
  }
  Object.assign(data, { positions, colors, indices });
  data.applyToMesh(mesh, true);
  mesh.hasVertexAlpha = true;
  mesh.isPickable = false;
  mesh.applyFog = false;
  mesh.metadata = { effect: true };
  mesh.material = mat;
  mesh.setEnabled(false);
  return mesh;
}

/** (Set up as swarmFx.ts's is: the same shader, built behind the loading screen.) */
function coverPaint(gun: TransformNode): StandardMaterial {
  const scene = gun.getScene();
  const mat = new StandardMaterial('swarmLights', scene);
  mat.disableLighting = true;
  mat.diffuseColor = Color3.Black();
  mat.specularColor = Color3.Black();
  mat.emissiveColor = Color3.White();
  mat.backFaceCulling = false;
  mat.disableDepthWrite = true;
  cloudReady(mat);
  return mat;
}
