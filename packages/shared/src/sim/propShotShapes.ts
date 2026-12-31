import RAPIER from '@dimforge/rapier3d-compat';
import type { MapDocument, MapEntity } from '../map/schema.ts';
import { CORE_PROPS, getProp } from '../content/props.ts';
import { isEnvModel } from '../content/environment.ts';
import { kitModelFile } from '../content/kitProps.ts';

/**
 * Bullets against props' real shape, one shared shape per model (QUEUE Features, owner 2026-12-04; the check and the
 * numbers: docs/perf/2026-12-04-prop-trimesh-check.md and docs/perf/2026-12-04-prop-shot-shapes.md).
 *
 * A solid prop still collides as its boxes (movement, the navmesh, sight lines). For shots only, PhysicsWorld tests a
 * prop box the ray strikes against the triangles the prop is drawn with (its open flame left out: `flameMaterials`): the ray is moved into the placement's own
 * frame (its position, yaw and scale undone) and cast at its model's one trimesh, made here once per model for the
 * map (level of detail 0, query-only, in a Rapier world of its own that never steps). A ray that goes through the box
 * but misses the triangles goes on to whatever is behind it.
 *
 * The triangles come from the built model files (`packages/client/public/<file>`): read from disk by a server, fetched
 * by a browser host; `PropShotShapes.build` takes a reader so the shared code reads no files itself.
 */

/** A model's triangles in the prop's own frame as the game draws it (metres at scale 1; x mirrored, see below). */
export interface ShotMesh {
  positions: Float32Array;
  indices: Uint32Array;
}

/** A model file's bytes (relative to the client's public folder), its triangles already read, or null (no shape). */
export type PropMeshReader = (file: string) => Uint8Array | ShotMesh | null;

/** The model file a solid prop placement is drawn with, or null when it has no shot shape (no collision, environment). */
export function propShotFile(e: Extract<MapEntity, { kind: 'prop' }>): string | null {
  if (!e.solid || isEnvModel(e.model)) return null;
  const def = getProp(e.model);
  if (!def?.collision) return null;
  return kitModelFile(e.model, e.variant) ?? def.file;
}

/** Every model file the map's solid props are drawn with (what a host loads before the match: `PropShotShapes.build`). */
export function propShotFiles(map: MapDocument): string[] {
  const out = new Set<string>();
  for (const e of map.entities) {
    if (e.kind !== 'prop') continue;
    const f = propShotFile(e);
    if (f) out.add(f);
  }
  return [...out].sort();
}

let flamesByFile: Map<string, readonly string[]> | null = null;
/**
 * The materials of a model that are its open flame (the catalogue's `flame.hide`): a shot flies through a flame and
 * stops only on what is solid, so both readers of the triangles (glbShotMesh here, the page's game/propShotModels.ts)
 * leave these out. Empty for every model without a flame of its own.
 */
export const flameMaterials = (file: string): readonly string[] =>
  (flamesByFile ??= new Map(CORE_PROPS.filter((p) => p.flame?.hide?.length).map((p) => [p.file, p.flame!.hide!]))).get(file) ?? [];

const COMPONENTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

interface Gltf {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: { children?: number[]; mesh?: number; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[]; extras?: { lod?: number } }[];
  meshes?: { primitives: { attributes: Record<string, number>; indices?: number; mode?: number; material?: number }[]; extras?: { lod?: number } }[];
  materials?: { name?: string }[];
  accessors?: { bufferView?: number; byteOffset?: number; componentType: number; normalized?: boolean; count: number; type: string }[];
  bufferViews?: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }[];
}

/** Read one accessor's elements as floats (quantized and normalized integers decoded as glTF says). */
function readAccessor(g: Gltf, bin: DataView, index: number): Float32Array {
  const a = g.accessors![index]!;
  const n = COMPONENTS[a.type] ?? 1;
  const out = new Float32Array(a.count * n);
  if (a.bufferView === undefined) return out;
  const v = g.bufferViews![a.bufferView]!;
  const size = a.componentType === 5126 || a.componentType === 5125 ? 4 : a.componentType === 5122 || a.componentType === 5123 ? 2 : 1;
  const stride = v.byteStride || size * n;
  const base = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  for (let i = 0; i < a.count; i++) {
    for (let k = 0; k < n; k++) {
      const at = base + i * stride + k * size;
      let x: number;
      switch (a.componentType) {
        case 5126: x = bin.getFloat32(at, true); break;
        case 5125: x = bin.getUint32(at, true); break;
        case 5123: x = bin.getUint16(at, true); if (a.normalized) x /= 65535; break;
        case 5122: x = bin.getInt16(at, true); if (a.normalized) x = Math.max(x / 32767, -1); break;
        case 5121: x = bin.getUint8(at); if (a.normalized) x /= 255; break;
        default: x = bin.getInt8(at); if (a.normalized) x = Math.max(x / 127, -1);
      }
      out[i * n + k] = x;
    }
  }
  return out;
}

type Mat = number[];
const IDENTITY: Mat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** Column-major 4x4 product a·b. */
function mul(a: Mat, b: Mat): Mat {
  const o = new Array<number>(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!;
  return o;
}

/** A node's local matrix (column-major), from its matrix or its translation, rotation and scale. */
function nodeMatrix(n: NonNullable<Gltf['nodes']>[number]): Mat {
  if (n.matrix) return n.matrix;
  const [tx = 0, ty = 0, tz = 0] = n.translation ?? [];
  const [x = 0, y = 0, z = 0, w = 1] = n.rotation ?? [];
  const [sx = 1, sy = 1, sz = 1] = n.scale ?? [];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

/**
 * A built model's level-of-detail-0 triangles (glTF binary), in the prop's frame as the game draws it: node transforms
 * applied (quantized positions included), the lighter levels left out (nodes or meshes with `extras.lod` 1 or more,
 * and everything under them, as client content/models.ts takeLods), and x mirrored, as Babylon's import into its
 * left-handed space draws every glTF (tools/content/prepare-props.mjs mirrors the collision boxes the same way).
 * `without`: material names to leave out (`flameMaterials`). Null when the file is not a GLB or has no triangles.
 */
export function glbShotMesh(bytes: Uint8Array, without: readonly string[] = []): ShotMesh | null {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) return null;
  let json: Gltf | null = null;
  let bin: DataView | null = null;
  for (let at = 12; at + 8 <= bytes.byteLength; ) {
    const len = dv.getUint32(at, true);
    const type = dv.getUint32(at + 4, true);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(bytes.subarray(at + 8, at + 8 + len))) as Gltf;
    else if (type === 0x004e4942) bin = new DataView(bytes.buffer, bytes.byteOffset + at + 8, len);
    at += 8 + len + ((4 - (len % 4)) % 4);
  }
  if (!json || !bin) return null;
  const g = json;
  const positions: number[] = [];
  const indices: number[] = [];
  const walk = (index: number, parent: Mat): void => {
    const n = g.nodes?.[index];
    if (!n || (n.extras?.lod ?? 0) > 0) return;
    const m = mul(parent, nodeMatrix(n));
    const mesh = n.mesh !== undefined ? g.meshes?.[n.mesh] : undefined;
    if (mesh && !((mesh.extras?.lod ?? 0) > 0)) {
      for (const p of mesh.primitives) {
        if ((p.mode ?? 4) !== 4 || p.attributes.POSITION === undefined) continue;
        if (without.length && p.material !== undefined && without.includes(g.materials?.[p.material]?.name ?? '')) continue;
        const pos = readAccessor(g, bin!, p.attributes.POSITION);
        const first = positions.length / 3;
        for (let i = 0; i < pos.length; i += 3) {
          const x = pos[i]!;
          const y = pos[i + 1]!;
          const z = pos[i + 2]!;
          positions.push(-(m[0]! * x + m[4]! * y + m[8]! * z + m[12]!), m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!);
        }
        if (p.indices !== undefined) for (const i of readAccessor(g, bin!, p.indices)) indices.push(first + i);
        else for (let i = 0; i < pos.length / 3; i++) indices.push(first + i);
      }
    }
    for (const c of n.children ?? []) walk(c, m);
  };
  for (const root of g.scenes?.[g.scene ?? 0]?.nodes ?? []) walk(root, IDENTITY);
  if (indices.length < 3) return null;
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices.slice(0, indices.length - (indices.length % 3))) };
}

/** The map's prop shot shapes: one query-only trimesh per model file, in a Rapier world of their own (never stepped). */
export class PropShotShapes {
  private readonly world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  private readonly byFile = new Map<string, RAPIER.Collider>();
  /** Triangles in all the shapes (the memory they take is about 100 bytes each: docs/perf). */
  triangles = 0;
  /** Files that could not be read or had no triangles (their props stay boxes to shots). */
  readonly missing: string[] = [];
  private freed = false;

  /**
   * The shapes for every model the map's solid props are drawn with. `read` gives a model file's bytes (relative to
   * the client's public folder) or its triangles already read, or null when it can't (those props stay boxes).
   */
  static build(map: MapDocument, read: PropMeshReader): PropShotShapes {
    const s = new PropShotShapes();
    for (const f of propShotFiles(map)) {
      let mesh: ShotMesh | null = null;
      try {
        const got = read(f);
        mesh = !got ? null : got instanceof Uint8Array ? glbShotMesh(got, flameMaterials(f)) : got;
      } catch {
        mesh = null;
      }
      if (mesh) s.add(f, mesh);
      else s.missing.push(f);
    }
    return s;
  }

  /** Add one model's shape (tests, and `build`). */
  add(file: string, mesh: ShotMesh): void {
    if (this.freed || this.byFile.has(file)) return;
    const c = this.world.createCollider(RAPIER.ColliderDesc.trimesh(mesh.positions, mesh.indices));
    this.byFile.set(file, c);
    this.triangles += mesh.indices.length / 3;
  }

  /** A model file's shape, or undefined (no shape: its props stay boxes). */
  get(file: string): RAPIER.Collider | undefined {
    return this.byFile.get(file);
  }

  get models(): number {
    return this.byFile.size;
  }

  free(): void {
    if (this.freed) return;
    this.freed = true;
    this.byFile.clear();
    this.world.free();
  }
}
