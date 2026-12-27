import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { shieldWearStage, type WeaponDefinition } from '@tiletrigger/shared';
import type { SoundId } from '../audio/audio.ts';
import { freshWorld } from './freshWorld.ts';
import { SHIELD_INSIDE_BACK } from './shieldView.ts';
import { scaleWeaponModel } from './weaponScale.ts';

// Shields wear down and break (docs/GUNPLAY_SPEC.md, "Shields wear down and break"; owner, 2026-12-04): how a worn
// shield looks (dents and cracks under half, splintered near the end), what it sounds like as it weakens and breaks,
// and the colour of its debris. Only a match draws these (docs/LOADING.md, "The budget").

/** The stage a shield is drawn at from the snapshot's `sw` (whole percent left; absent: whole). */
export const wearStageOf = (left: number | undefined): 0 | 1 | 2 => (left === undefined ? 0 : shieldWearStage(left / 100));

/** Whether a shield is wood or hide (its cracks and breaks sound as wood; the rest as plate and polymer). */
const WOODEN = new Set(['core.zulu_shield', 'core.gladiator_shield']);

/** The sound of a shield cracking (`k` 1 or 2) or breaking (3): approved sounds already in the game, nothing new. */
export function shieldWearSound(def: WeaponDefinition | undefined, k: 1 | 2 | 3): { id: SoundId; gain: number; rate?: number }[] {
  const wood = !!def && WOODEN.has(def.id);
  if (k === 3) return wood ? [{ id: 'break.crate', gain: 1.1 }] : [{ id: 'break.crate', gain: 0.7, rate: 1.25 }, { id: 'impact.metal', gain: 0.9 }];
  // Cracking: a short snap, sharper (and a little louder) as it splinters.
  return wood ? [{ id: 'break.crate', gain: k === 2 ? 0.55 : 0.4, rate: k === 2 ? 1.15 : 1.3 }] : [{ id: 'glass.crack', gain: k === 2 ? 1.2 : 0.9 }];
}

/**
 * A round or a blow on a shield's face, where it lands (docs/GUNPLAY_SPEC.md, "Shields that block"): a hide one's as wood,
 * the rest's as metal, as its sparks are (view.ts landRound). `gain`: as loud as a hit on a body; a wall's strikes are
 * background, and metal's are mixed 18 dB under that.
 */
export function shieldStrikeSound(def: WeaponDefinition | undefined): { id: SoundId; gain: number } {
  return def?.id === 'core.zulu_shield' ? { id: 'impact.wood', gain: 0.8 } : { id: 'impact.metal', gain: 5 };
}

/** The colour of a broken shield's debris (cosmetic chunks: view.debris), by shield. */
export function shieldDebrisColour(def: WeaponDefinition | undefined): string {
  switch (def?.id) {
    case 'core.riot_shield':
      return '#2e3338';
    case 'core.gladiator_shield':
      return '#8a6838';
    case 'core.zulu_shield':
      return '#cbbda3';
    default:
      return '#8d96a3';
  }
}

/** Whether a shield's face is dark (its cracks drawn pale). */
const paleFace = (def: WeaponDefinition | undefined): boolean => !!def && !WOODEN.has(def.id);

/** The name of a shield's wear marks (a child of the shield's node). */
export const SHIELD_WEAR_MESH = 'shieldWear';

/** A small repeatable random series (the same cracks on the same shield every time). */
function series(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/** A shield's surface in its node's own space: its thin axis and, on a grid across the other two, its front and back. */
interface Surface {
  thin: 0 | 1 | 2;
  a: 0 | 1 | 2;
  b: 0 | 1 | 2;
  min: number[];
  max: number[];
  n: number;
  front: Float32Array;
  back: Float32Array;
}

const GRID = 28;

function surfaceOf(node: TransformNode): Surface | null {
  // (Third person's copies are often instances of a shared model: their source's vertices, at their own place.)
  const meshes = node.getChildMeshes(false).filter((m) => m.name !== SHIELD_WEAR_MESH && !m.name.endsWith('_inside') && m.name !== 'shieldWindowMask' && m.getTotalVertices() > 0);
  const lods = new Set<unknown>();
  for (const m of meshes) if (m instanceof Mesh) for (const l of m.getLODLevels()) if (l.mesh) lods.add(l.mesh);
  const toNode = freshWorld(node).clone().invert();
  // Every triangle of the shield, in the node's own space.
  const tris: number[] = [];
  const v = new Vector3();
  for (const m of meshes) {
    if (lods.has(m)) continue;
    const pos = m.getVerticesData(VertexBuffer.PositionKind);
    if (!pos) continue;
    const k = freshWorld(m).multiply(toNode);
    const local: number[] = [];
    for (let i = 0; i < pos.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(pos[i]!, pos[i + 1]!, pos[i + 2]!, k, v);
      local.push(v.x, v.y, v.z);
    }
    const idx = m.getIndices() ?? Array.from({ length: local.length / 3 }, (_, i) => i);
    for (const i of idx) tris.push(local[i * 3]!, local[i * 3 + 1]!, local[i * 3 + 2]!);
  }
  if (tris.length < 27) return null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tris.length; i += 3) for (let j = 0; j < 3; j++) {
    min[j] = Math.min(min[j]!, tris[i + j]!);
    max[j] = Math.max(max[j]!, tris[i + j]!);
  }
  const ext = [0, 1, 2].map((j) => max[j]! - min[j]!);
  const thin = (ext[0]! <= ext[1]! && ext[0]! <= ext[2]! ? 0 : ext[1]! <= ext[2]! ? 1 : 2) as 0 | 1 | 2;
  const [a, b] = ([0, 1, 2] as const).filter((j) => j !== thin) as [0 | 1 | 2, 0 | 1 | 2];
  const front = new Float32Array(GRID * GRID).fill(-Infinity);
  const back = new Float32Array(GRID * GRID).fill(Infinity);
  const du = (max[a]! - min[a]!) / GRID, dv = (max[b]! - min[b]!) / GRID;
  // Each triangle laid flat across the shield: the cells whose middles it covers take its depth there.
  for (let i = 0; i + 8 < tris.length; i += 9) {
    const x0 = tris[i + a]!, y0 = tris[i + b]!, z0 = tris[i + thin]!;
    const x1 = tris[i + 3 + a]!, y1 = tris[i + 3 + b]!, z1 = tris[i + 3 + thin]!;
    const x2 = tris[i + 6 + a]!, y2 = tris[i + 6 + b]!, z2 = tris[i + 6 + thin]!;
    const det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(det) < 1e-12) continue;
    const u0 = Math.max(0, Math.floor((Math.min(x0, x1, x2) - min[a]!) / du - 0.5));
    const u1 = Math.min(GRID - 1, Math.ceil((Math.max(x0, x1, x2) - min[a]!) / du - 0.5));
    const w0 = Math.max(0, Math.floor((Math.min(y0, y1, y2) - min[b]!) / dv - 0.5));
    const w1 = Math.min(GRID - 1, Math.ceil((Math.max(y0, y1, y2) - min[b]!) / dv - 0.5));
    for (let w = w0; w <= w1; w++) for (let u = u0; u <= u1; u++) {
      const px = min[a]! + (u + 0.5) * du, py = min[b]! + (w + 0.5) * dv;
      const l0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / det;
      const l1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / det;
      const l2 = 1 - l0 - l1;
      if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue;
      const z = l0 * z0 + l1 * z1 + l2 * z2;
      const c = w * GRID + u;
      front[c] = Math.max(front[c]!, z);
      back[c] = Math.min(back[c]!, z);
    }
  }
  return { thin, a, b, min, max, n: GRID, front, back };
}

function cell(x: number, y: number, min: number[], max: number[], a: number, b: number): number {
  const u = Math.max(0, Math.min(GRID - 1, Math.floor(((x - min[a]!) / Math.max(1e-6, max[a]! - min[a]!)) * GRID)));
  const w = Math.max(0, Math.min(GRID - 1, Math.floor(((y - min[b]!) / Math.max(1e-6, max[b]! - min[b]!)) * GRID)));
  return w * GRID + u;
}

/** A point at (u, v) across the shield (-1..1 each way) on its front (`side` 1) or back (-1), or null off the shield. */
function onSurface(s: Surface, u: number, v: number, side: 1 | -1, lift: number, lined = true): Vector3 | null {
  if (Math.abs(u) > 0.97 || Math.abs(v) > 0.97) return null;
  const x = s.min[s.a]! + ((u + 1) / 2) * (s.max[s.a]! - s.min[s.a]!);
  const y = s.min[s.b]! + ((v + 1) / 2) * (s.max[s.b]! - s.min[s.b]!);
  const c = cell(x, y, s.min, s.max, s.a, s.b);
  const d = side > 0 ? s.front[c]! : s.back[c]!;
  if (!Number.isFinite(d)) return null;
  // Off the shield's outline (a cell beside an empty one is its rim): the marks stop just short of the edge.
  const cu = c % GRID, cw = Math.floor(c / GRID);
  for (const [du, dw] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const nu = cu + du, nw = cw + dw;
    if (nu < 0 || nw < 0 || nu >= GRID || nw >= GRID || !Number.isFinite(s.front[nw * GRID + nu]!)) return null;
  }
  // The cell's highest point stands for it: a little proud of it so the mark never sinks into the face. On the inside,
  // proud of the plain lining first person draws there too (shieldView.ts SHIELD_INSIDE_BACK).
  const t = d + side * (lift + (side < 0 && lined ? SHIELD_INSIDE_BACK + 0.002 : 0));
  const p = [0, 0, 0];
  p[s.a] = x;
  p[s.b] = y;
  p[s.thin] = t;
  return new Vector3(p[0], p[1], p[2]);
}

/** Crack lines (in -1..1 across the shield) and dents (centre and radius) for a stage, from a seed. */
export function wearPattern(stage: 1 | 2, seed: number): { cracks: [number, number][][]; dents: [number, number, number][]; width: number } {
  const rnd = series(seed * 7919 + stage);
  const cracks: [number, number][][] = [];
  const dents: [number, number, number][] = [];
  const hubs: [number, number][] = [[(rnd() - 0.5) * 0.6, (rnd() - 0.3) * 0.6]];
  if (stage === 2) hubs.push([(rnd() - 0.5) * 0.9, -0.2 - rnd() * 0.5], [(rnd() - 0.5) * 0.8, 0.3 + rnd() * 0.4]);
  for (const [hx, hy] of hubs) {
    const spokes = stage === 1 ? 4 : 6;
    for (let i = 0; i < spokes; i++) {
      const ang = (i / spokes) * Math.PI * 2 + rnd() * 0.8;
      const reach = (stage === 1 ? 0.45 : 0.75) + rnd() * 0.35;
      const steps = 6 + Math.floor(rnd() * 3);
      const line: [number, number][] = [[hx, hy]];
      let a = ang;
      for (let k = 1; k <= steps; k++) {
        a += (rnd() - 0.5) * 0.7;
        const r = (reach * k) / steps;
        line.push([hx + Math.cos(ang) * r * 0.7 + Math.cos(a) * r * 0.3, hy + Math.sin(ang) * r * 0.7 + Math.sin(a) * r * 0.3]);
        // Splintered: short branches off the main cracks.
        if (stage === 2 && k > 2 && rnd() < 0.35) {
          const [bx, by] = line[line.length - 1]!;
          const ba = a + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.6);
          cracks.push([[bx, by], [bx + Math.cos(ba) * 0.12, by + Math.sin(ba) * 0.12], [bx + Math.cos(ba + 0.3) * 0.22, by + Math.sin(ba + 0.3) * 0.22]]);
        }
      }
      cracks.push(line);
    }
    dents.push([hx, hy, stage === 1 ? 0.07 : 0.1]);
  }
  for (let i = 0; i < (stage === 1 ? 2 : 5); i++) dents.push([(rnd() - 0.5) * 1.3, (rnd() - 0.5) * 1.4, 0.04 + rnd() * 0.04]);
  return { cracks, dents, width: stage === 1 ? 0.016 : 0.022 };
}

function markMaterial(scene: Scene, name: string, colour: Color3, alpha: number): StandardMaterial {
  const found = scene.getMaterialByName(name);
  if (found instanceof StandardMaterial) return found;
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = colour;
  m.emissiveColor = colour;
  m.specularColor = new Color3(0, 0, 0);
  m.disableLighting = true;
  m.backFaceCulling = false;
  m.alpha = alpha;
  m.zOffset = -2;
  return m;
}

/**
 * Draw a shield's wear on its model (`node`, the shield's root): nothing when whole; dents and cracks (stage 1); more,
 * longer, wider cracks with splinters off them (stage 2). The marks lie on its face and its inside (both are seen: the
 * face by others, the inside in first person), following its curve, as a child of the node (gone with it). Drawing
 * again replaces the earlier marks. Returns how many marks it drew. Dark, unlit and still: nothing flashes.
 */
export function drawShieldWear(node: TransformNode, stage: 0 | 1 | 2, seed: number, scene: Scene, def?: WeaponDefinition): number {
  for (const m of node.getChildMeshes(false)) if (m.name === SHIELD_WEAR_MESH) m.dispose();
  if (!stage) return 0;
  const s = surfaceOf(node);
  if (!s) return 0;
  const { cracks, dents, width } = wearPattern(stage, seed);
  const span = Math.min(s.max[s.a]! - s.min[s.a]!, s.max[s.b]! - s.min[s.b]!);
  const lift = Math.max(0.004, (s.max[s.thin]! - s.min[s.thin]!) * 0.02);
  const groups = new Map<string, { pos: number[]; idx: number[] }>();
  const put = (key: string, quad: Vector3[]) => {
    const g = groups.get(key) ?? (groups.set(key, { pos: [], idx: [] }), groups.get(key)!);
    const base = g.pos.length / 3;
    for (const p of quad) g.pos.push(p.x, p.y, p.z);
    for (let i = 1; i + 1 < quad.length; i++) g.idx.push(base, base + i, base + i + 1);
  };
  let marks = 0;
  // A shield turned round (`faceFlip`, the Zulu's) has no plain lining in first person: its back is its own textured
  // side, so the marks there sit on it and look as the face's. (Its node's +z is still the side the enemy sees:
  // weaponScale.ts faceFlipModel turns its parts inside the node.)
  const lined = !def?.view.faceFlip;
  // Widths in -1..1 units: a crack's width in metres over the shield's span.
  const w = width / Math.max(0.05, span);
  for (const side of [1, -1] as const) {
    for (const line of cracks) {
      for (let i = 0; i + 1 < line.length; i++) {
        const [x0, y0] = line[i]!;
        const [x1, y1] = line[i + 1]!;
        const len = Math.hypot(x1 - x0, y1 - y0) || 1;
        // Tapering toward the crack's end.
        const t0 = w * (1 - (0.6 * i) / line.length), t1 = w * (1 - (0.6 * (i + 1)) / line.length);
        const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
        const q = [
          onSurface(s, x0 + nx * t0, y0 + ny * t0, side, lift, lined),
          onSurface(s, x1 + nx * t1, y1 + ny * t1, side, lift, lined),
          onSurface(s, x1 - nx * t1, y1 - ny * t1, side, lift, lined),
          onSurface(s, x0 - nx * t0, y0 - ny * t0, side, lift, lined),
        ];
        if (q.some((p) => !p)) continue;
        put(side > 0 || !lined ? 'crack' : 'crackIn', q as Vector3[]);
        marks++;
      }
    }
    for (const [cx, cy, r] of dents) {
      const ring: Vector3[] = [];
      const centre = onSurface(s, cx, cy, side, lift * 0.8, lined);
      if (!centre) continue;
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const p = onSurface(s, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85, side, lift * 0.8, lined);
        if (p) ring.push(p);
      }
      if (ring.length < 6) continue;
      put(side > 0 || !lined ? 'dent' : 'dentIn', [centre, ...ring]);
      marks++;
    }
  }
  const look: Record<string, StandardMaterial> = {
    // On a dark face (the riot shield's polymer, the space shield) the cracks show pale, as stressed polymer whitens;
    // on wood, bronze and hide, dark.
    crack: paleFace(def) ? markMaterial(scene, 'shieldWearCrackPale', new Color3(0.62, 0.64, 0.66), 1) : markMaterial(scene, 'shieldWearCrack', new Color3(0.035, 0.028, 0.022), 1),
    dent: paleFace(def) ? markMaterial(scene, 'shieldWearDentPale', new Color3(0.5, 0.52, 0.55), 0.35) : markMaterial(scene, 'shieldWearDent', new Color3(0.02, 0.02, 0.02), 0.4),
    // The inside (what you see in first person) is dark: its cracks show pale, as split wood and stressed polymer do.
    crackIn: markMaterial(scene, 'shieldWearCrackIn', new Color3(0.5, 0.46, 0.4), 1),
    dentIn: markMaterial(scene, 'shieldWearDentIn', new Color3(0.42, 0.4, 0.37), 0.35),
  };
  const group = node.getChildMeshes(false).find((m) => m.name !== SHIELD_WEAR_MESH)?.renderingGroupId ?? 0;
  for (const [key, g] of groups) {
    const mesh = new Mesh(SHIELD_WEAR_MESH, scene);
    const data = new VertexData();
    data.positions = g.pos;
    data.indices = g.idx;
    data.applyToMesh(mesh);
    mesh.parent = node;
    mesh.position.setAll(0);
    mesh.rotationQuaternion = null;
    mesh.rotation.setAll(0);
    mesh.scaling.setAll(1);
    mesh.material = look[key]!;
    mesh.isPickable = false;
    mesh.renderingGroupId = group;
    mesh.alwaysSelectAsActiveMesh = true;
  }
  return marks;
}

/** Scale a shield's model as its weapon says (`view.modelScale`: grown with its `guard.size`), once per node. */
export function scaleShieldModel(node: TransformNode, def: WeaponDefinition, firstPerson = false): void {
  scaleWeaponModel(node, def, firstPerson);
}
