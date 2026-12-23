import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import '@babylonjs/core/Meshes/instancedMesh';
import type { Vec3 } from '@tiletrigger/shared';
import { cloudReady } from './cloudShadows.ts';

/**
 * The Barrier Foam Cannon's wall as it is seen (docs/weapons/2026-12-22-group2-choices.md; the look:
 * docs/ARSENAL.md, "Barrier Foam Cannon"): eight pillow cells, four across and two high, off-white with dark seams, in
 * nobody's colour. One cell crazes for every 15 damage, so the smooth ones count what is left. A crazed cell dents and
 * darkens but never opens: the wall stops shots until it is gone, and looks it. Nothing here glows or blinks.
 */
export const FOAM_CELLS = [4, 2] as const;
const CELLS = FOAM_CELLS[0] * FOAM_CELLS[1];
/** Foam's colour, for its glob, its crumbs and its debris. */
export const FOAM_COLOR = '#ddd8c9';
/** The skin stands at its full height and width after this long, the cells are fat after the second (s). */
export const SKIN_SECONDS = 0.15;
export const SWELL_SECONDS = 0.4;
/** An oldest wall that makes room for a third sinks this long (s). */
export const SLUMP_SECONDS = 0.5;

/** How many cells are still smooth at `percent` of its health (the snapshot's, rounded up): eight whole, one at the last. */
export function smoothCells(percent: number): number {
  return Math.max(1, Math.min(CELLS, Math.ceil(((percent - 0.5) / 100) * CELLS)));
}

/** The order wall `id`'s cells craze in: its own, the same on every page. */
export function crazeOrder(id: number): number[] {
  const order = Array.from({ length: CELLS }, (_, i) => i);
  let s = (id * 2654435761) >>> 0;
  for (let i = CELLS - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** A setting wall's size `t` seconds in, across, up and in depth: a thin skin over the whole face first, then it fattens. */
export function swell(t: number): [number, number, number] {
  const ease = (k: number) => 1 - (1 - Math.max(0, Math.min(1, k))) ** 2;
  const skin = ease(t / SKIN_SECONDS);
  return [0.6 + 0.4 * skin, 0.45 + 0.55 * skin, 0.35 + 0.65 * ease((t - SKIN_SECONDS / 2) / (SWELL_SECONDS - SKIN_SECONDS / 2))];
}

/** An oldest wall going: it sinks and spreads a little. */
export function slump(t: number): [number, number, number] {
  const k = Math.max(0, Math.min(1, t / SLUMP_SECONDS)) ** 2;
  return [1 + 0.08 * k, 1 - 0.95 * k, 1 + 0.3 * k];
}

/** The deepest dent, and how far behind the broad faces the dark core lies (shares of the depth): a dent never reaches it, so no cell looks open. */
export const DENT = 0.07;
export const CORE_IN = 0.11;

interface Kit {
  smooth: Mesh;
  crazed: Mesh;
  core: Mesh;
}
const kits = new WeakMap<Scene, Kit>();

const noise = (x: number, y: number, seed: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The two surfaces: fine pores; and the same grubby, torn by cracks that branch out from where it was hit. Drawn here once a scene, `n` px a cell. */
function foamTexture(scene: Scene, crazed: boolean, n = 128): RawTexture {
  const px = new Uint8Array(n * n * 4);
  // How deep the crack is at each point, 0 to 1.
  const torn = new Float32Array(crazed ? n * n : 0);
  let draw = 0;
  const rnd = () => noise(draw++, 7, 9);
  const tear = (x: number, y: number, heading: number, length: number, width: number) => {
    let h = heading;
    for (let at = 0; at < length; at++) {
      // Jagged: it keeps its way and jerks to one side now and then; it thins to its end.
      if (at % 5 === 0) h = heading + (rnd() - 0.5) * 1.5;
      x += Math.cos(h);
      y += Math.sin(h);
      const w = width * (1 - 0.75 * (at / length));
      for (let j = Math.floor(y - w - 1); j <= y + w + 1; j++)
        for (let i = Math.floor(x - w - 1); i <= x + w + 1; i++) {
          if (i < 0 || j < 0 || i >= n || j >= n) continue;
          torn[j * n + i] = Math.max(torn[j * n + i]!, Math.min(1, w + 0.8 - Math.hypot(i - x, j - y)));
        }
      if (width > 1.2 && at > 8 && rnd() < 0.045) tear(x, y, h + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.6), length * 0.45, width * 0.6);
    }
  };
  if (crazed)
    for (const [cx, cy, rays] of [[0.42, 0.55, 7], [0.78, 0.24, 4]] as const)
      for (let k = 0; k < rays; k++) tear(cx * n, cy * n, ((k + 0.6 * rnd()) / rays) * Math.PI * 2, n * (0.3 + 0.3 * rnd()), 2.2);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const pore = noise(x, y, 3);
      const soft = noise(x >> 3, y >> 3, 4);
      let k = 1 - 0.05 * soft - (pore > 0.93 ? 0.14 : 0.04 * pore);
      if (crazed) k = k * (0.93 - 0.08 * soft) * (1 - 0.62 * Math.max(0, torn[y * n + x]!));
      const i = (y * n + x) * 4;
      px[i] = 232 * k;
      px[i + 1] = 226 * k;
      px[i + 2] = 210 * k;
      px[i + 3] = 255;
    }
  const tex = RawTexture.CreateRGBATexture(px, n, n, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = crazed ? 'foamCrazed' : 'foamSmooth';
  return tex;
}

/** Foam's materials (made mid-match). Exported for test/cloudReadyModes.test.ts. */
export function foamMaterial(scene: Scene, kind: 'smooth' | 'crazed' | 'seam'): StandardMaterial {
  const m = new StandardMaterial(`foam_${kind}`, scene);
  m.specularColor = new Color3(0.03, 0.03, 0.03);
  if (kind === 'seam') m.diffuseColor = Color3.FromHexString('#4d4943');
  else m.diffuseTexture = foamTexture(scene, kind === 'crazed');
  cloudReady(m);
  return m;
}

/** A pillow of size 1 in each direction (a cube with its edges rounded); `dented`: its broad faces pushed in, its rim whole. */
function pillow(scene: Scene, dented: boolean): Mesh {
  const N = 6;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const weld = new Map<string, number[]>();
  // Each side: the axis it faces, its sign, and the two axes across it.
  for (const [axis, u, v] of [[0, 2, 1], [1, 0, 2], [2, 0, 1]] as const)
    for (const sign of [-1, 1]) {
      const first = pos.length / 3;
      for (let j = 0; j <= N; j++)
        for (let i = 0; i <= N; i++) {
          const c = [0, 0, 0];
          c[axis] = sign;
          c[u] = (i / N) * 2 - 1;
          c[v] = (j / N) * 2 - 1;
          const r = (Math.abs(c[0]!) ** 6 + Math.abs(c[1]!) ** 6 + Math.abs(c[2]!) ** 6) ** (1 / 6);
          const p = c.map((q) => (q / r) * 0.5);
          if (axis === 2) {
            // Broad faces: a little lumpy, or beaten in towards the middle.
            const rim = Math.max(Math.abs(c[0]!), Math.abs(c[1]!));
            const lump = noise(i, j, sign + 5);
            p[2]! -= sign * (dented ? (1 - rim ** 3) * (DENT * (0.4 + 0.6 * lump)) : (1 - rim ** 3) * 0.02 * lump);
          }
          const at = pos.length / 3;
          pos.push(p[0]!, p[1]!, p[2]!);
          uv.push(i / N, j / N);
          const key = p.map((q) => q.toFixed(4)).join(',');
          (weld.get(key) ?? weld.set(key, []).get(key)!).push(at);
        }
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const a = first + j * (N + 1) + i;
          const quad = [a, a + 1, a + N + 2, a, a + N + 2, a + N + 1];
          // Outward: turned round where the two axes across run the other way.
          const flip = axis === 2 ? sign > 0 : sign < 0;
          idx.push(...(flip ? quad.reverse() : quad));
        }
    }
  const normals: number[] = [];
  VertexData.ComputeNormals(pos, idx, normals);
  // One normal where two sides meet, so an edge is round.
  for (const same of weld.values()) {
    const n = [0, 0, 0];
    for (const i of same) for (let k = 0; k < 3; k++) n[k]! += normals[i * 3 + k]!;
    const l = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
    for (const i of same) for (let k = 0; k < 3; k++) normals[i * 3 + k] = n[k]! / l;
  }
  const data = new VertexData();
  data.positions = pos;
  data.indices = idx;
  data.normals = normals;
  data.uvs = uv;
  const mesh = new Mesh(dented ? 'foamCrazed' : 'foamSmooth', scene);
  data.applyToMesh(mesh);
  return mesh;
}

/** The scene's shared cells and core: a wall is instances of them (three draws for all walls there are). */
export function foamKit(scene: Scene): Kit {
  let kit = kits.get(scene);
  if (kit && !kit.smooth.isDisposed()) return kit;
  kit = { smooth: pillow(scene, false), crazed: pillow(scene, true), core: CreateBox('foamCore', { size: 1 }, scene) };
  kit.smooth.material = foamMaterial(scene, 'smooth');
  kit.crazed.material = foamMaterial(scene, 'crazed');
  kit.core.material = foamMaterial(scene, 'seam');
  for (const m of [kit.smooth, kit.crazed, kit.core]) {
    m.isPickable = false;
    // Never seen itself (scaled to nothing) but always drawn, so its copies are; and one copy kept with it, so what a
    // wall is drawn with is compiled before the first one stands.
    m.alwaysSelectAsActiveMesh = true;
    m.scaling.setAll(0);
    const kept = m.createInstance(`${m.name}Kept`);
    kept.isPickable = false;
    kept.alwaysSelectAsActiveMesh = true;
    kept.scaling.setAll(0);
  }
  kits.set(scene, kit);
  return kit;
}

/** One wall. `half` is its box (the host's); `node` its middle at the ground, turned as it stands. */
export class FoamWall {
  private readonly cells: InstancedMesh[] = [];
  private readonly order: number[];
  private smooth = CELLS;
  private born = 0;
  private going = 0;
  private watch: { remove(): void } | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly id: number,
    private readonly node: TransformNode,
    private readonly half: readonly [number, number, number],
    percent: number,
    /** Just shot: it swells. (A wall that stood when you came in is simply there.) */
    fresh: boolean,
  ) {
    this.order = crazeOrder(id);
    const kit = foamKit(scene);
    const core = kit.core.createInstance(`foamcore_${id}`);
    core.isPickable = false;
    core.parent = node;
    core.scaling.set(half[0] * 2 - 0.05, half[1] * 2 - 0.05, half[2] * 2 * (1 - 2 * CORE_IN));
    core.position.y = half[1];
    this.smooth = smoothCells(percent);
    for (let i = 0; i < CELLS; i++) this.cells.push(this.cell(i, this.order.indexOf(i) < CELLS - this.smooth));
    if (fresh) {
      this.born = performance.now();
      this.run();
    }
  }

  /** Where cell `i`'s middle is, from the wall's foot. */
  private place(i: number): Vec3 {
    const [across, up] = FOAM_CELLS;
    const [hx, hy] = this.half;
    return { x: -hx + ((i % across) + 0.5) * ((hx * 2) / across), y: (Math.floor(i / across) + 0.5) * ((hy * 2) / up), z: 0 };
  }

  private cell(i: number, crazed: boolean): InstancedMesh {
    const kit = foamKit(this.scene);
    const m = (crazed ? kit.crazed : kit.smooth).createInstance(`foamcell_${this.id}`);
    m.isPickable = false;
    m.parent = this.node;
    const p = this.place(i);
    m.position.set(p.x, p.y, p.z);
    m.scaling.set((this.half[0] * 2) / FOAM_CELLS[0], (this.half[1] * 2) / FOAM_CELLS[1], this.half[2] * 2);
    // Half of them the other way round, so no two beside each other are the same.
    if ((i + this.id) % 2) m.rotation.z = Math.PI;
    return m;
  }

  /** Its health now: the cells that craze with it, by their middles in the world (crumbs fall there). */
  damaged(percent: number): Vec3[] {
    const left = smoothCells(percent);
    const out: Vec3[] = [];
    for (; this.smooth > left; this.smooth--) {
      const i = this.order[CELLS - this.smooth]!;
      this.cells[i]!.dispose();
      this.cells[i] = this.cell(i, true);
      const p = this.place(i);
      const yaw = this.node.rotation.y;
      out.push({ x: this.node.position.x + p.x * Math.cos(yaw), y: this.node.position.y + p.y, z: this.node.position.z - p.x * Math.sin(yaw) });
    }
    return out;
  }

  /** How many cells are smooth. */
  get left(): number {
    return this.smooth;
  }

  /** It made room for its owner's third: it sinks, then is gone. */
  slump(): void {
    this.going = performance.now();
    this.run();
  }

  private run(): void {
    this.watch?.remove();
    const step = () => {
      if (this.node.isDisposed()) return this.watch?.remove();
      const now = performance.now();
      if (this.going) {
        const t = (now - this.going) / 1000;
        this.node.scaling.set(...slump(t));
        if (t >= SLUMP_SECONDS) this.node.dispose();
        return;
      }
      const t = (now - this.born) / 1000;
      this.node.scaling.set(...swell(t));
      if (t >= SWELL_SECONDS) {
        this.node.scaling.setAll(1);
        this.watch?.remove();
      }
    };
    const o = this.scene.onBeforeRenderObservable.add(step);
    this.watch = { remove: () => void this.scene.onBeforeRenderObservable.remove(o) };
    step();
  }
}
