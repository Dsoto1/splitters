import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Meshes/instancedMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { doorHardware, doorLeafModel, doorMotion, kitModelFile, type LeafMotion, type MapEntity } from '@tiletrigger/shared';
import { madeLater } from '../content/retryLoad.ts';
import { cloudReady } from './cloudShadows.ts';

type Door = Extract<MapEntity, { kind: 'door' }>;
/** Where the leaves' models come from: a static model's shared meshes, parked out of sight (ModelLibrary.staticSources). */
export interface LeafModels {
  staticSources(path: string): Promise<Mesh[] | null>;
}

/**
 * Doors made of parts (shared map/doorMakes.ts; docs/design/2026-12-28-modular-doors.md): each leaf and its hardware are
 * copies of the kit's pieces, hung on a node that moves as the table says the leaf's body does (sim/scenarioDefs.ts
 * doorMotion, leafBox). Every leaf of a kind on the map is one draw, and so is every handle of a kind, each with its
 * model's levels of detail; the lining and the threshold are the wall's (map/doorTrim.ts).
 */
export class MadeDoors {
  /** The nodes waiting for their model, by its file. */
  private readonly waiting = new Map<string, TransformNode[]>();
  private readonly plates: NumberPlates;
  /** One build of the map: what comes in for an older one is dropped. */
  private build = 0;
  private spare: StandardMaterial | null = null;

  constructor(private readonly scene: Scene) {
    this.plates = new NumberPlates(scene);
  }

  /** A door's leaves under `root`, shut or open as it starts. Returns how to set them: 0 shut, 1 open, and the side one that opens away from people goes to (leafBox's `side`). */
  door(name: string, root: TransformNode, e: Door): (open: number, side: 1 | -1) => void {
    const [model, variant] = doorLeafModel(e)!;
    const hardware = doorHardware(e);
    const leaves = doorMotion(e).map((m, k) => {
      const hinge = new TransformNode(`${name}_leaf${k}`, this.scene);
      hinge.parent = root;
      // From the hinge to the other edge along +x, as the kit has its pieces: turned half round, it hangs on the other post.
      const side = new TransformNode(`${name}_side${k}`, this.scene);
      side.parent = hinge;
      side.rotation.y = m.way === 1 ? 0 : Math.PI;
      const put = (what: string, piece: string, look: number, x: number): TransformNode => {
        const node = new TransformNode(`${name}_${what}${k}`, this.scene);
        node.parent = side;
        node.position.x = x;
        const file = kitModelFile(piece, look);
        if (!file) return node;
        const list = this.waiting.get(file);
        if (list) list.push(node);
        else this.waiting.set(file, [node]);
        return node;
      };
      // (The kit's leaf is centred on its width.)
      const hung = put('hung', model, variant, m.width / 2);
      hung.metadata = { leaf: [m.width, m.height, m.thick] };
      for (const h of hardware) put(h.edge === 'hinge' ? 'straps' : 'handle', h.model, h.variant, h.edge === 'hinge' ? 0 : m.width);
      const plate = e.parts?.number && k === 0 ? this.plates.add(e.parts.number, hung) : null;
      return { hinge, m, plate };
    });
    let at = NaN;
    let to = 0;
    const place = (open: number, side: 1 | -1): void => {
      // (Only what differs is set again: atRest.ts. Shut, the side is the same place.)
      if (open === at && (side === to || open === 0)) return;
      at = open;
      to = side;
      for (const { hinge, m, plate } of leaves) {
        placeLeaf(hinge, m, open, side);
        plate?.();
      }
    };
    place(e.startOpen ? 1 : 0, 1);
    return place;
  }

  /**
   * Once the map's doors are made: their models in, and their numbers on. `alone` (MapMaker): one door made by itself, which
   * is moved and taken down by itself, so its number is its own; told when a model is in.
   */
  hang(models: LeafModels | null, alone?: () => void): void {
    const build = this.build;
    this.plates.make(!!alone);
    for (const [file, nodes] of this.waiting) {
      const make = async (): Promise<void> => {
        const sources = await models!.staticSources(file);
        if (build !== this.build || this.scene.isDisposed) return;
        const there = nodes.filter((n) => !n.isDisposed());
        for (const n of there) for (const c of n.getChildMeshes(true)) if (!c.metadata?.doorNumber) c.dispose();
        for (const src of sources ?? []) {
          const copies: InstancedMesh[] = [];
          for (const n of there) {
            const leaf = src.createInstance(`${n.name}_${src.name}`);
            // An instance starts at its source's place (parked far below).
            leaf.position.setAll(0);
            leaf.parent = n;
            leaf.isPickable = false;
            copies.push(leaf);
          }
          // Its copies by name, so the kept shadows hold all of a layer's that rest (stillCasters.ts).
          if (!alone) src.metadata = { ...(src.metadata as object | null), stillCopies: copies };
        }
        alone?.();
      };
      if (!models) {
        this.standIns(nodes);
        continue;
      }
      const first = make();
      // A model that doesn't come leaves a plain leaf in the doorway, which stops you all the same; it is asked for again.
      first.catch(() => build === this.build && !this.scene.isDisposed && this.standIns(nodes));
      madeLater((n) => (n ? make() : first), () => build === this.build && !this.scene.isDisposed && nodes.some((n) => !n.isDisposed())).catch(() => undefined);
    }
    this.waiting.clear();
  }

  private standIns(nodes: readonly TransformNode[]): void {
    if (!this.spare) {
      const plain = new StandardMaterial('madeDoorPlain', this.scene);
      plain.diffuseColor = Color3.FromHexString('#6f5a44');
      plain.specularColor = new Color3(0.1, 0.1, 0.1);
      // (A model may fail to come in the middle of a match.)
      cloudReady(plain);
      this.spare = plain;
    }
    for (const n of nodes) {
      if (n.isDisposed()) continue;
      // (Hardware that doesn't come is left off.)
      const leaf = (n.metadata as { leaf: [number, number, number] } | null)?.leaf;
      if (!leaf) continue;
      const [width, height, depth] = leaf;
      const box = CreateBox(`${n.name}_plain`, { width, height, depth }, this.scene);
      box.position.y = height / 2;
      box.parent = n;
      box.material = this.spare;
      box.isPickable = false;
    }
  }

  /** The doors of the map are taken down (with their roots, by whoever made those). */
  clear(): void {
    this.build++;
    this.waiting.clear();
    this.plates.clear();
  }

  dispose(): void {
    this.clear();
    this.plates.dispose();
    this.spare?.dispose();
    this.spare = null;
  }
}

/** The node on a leaf's hinge or track, as its body stands at `open` (sim/scenarioDefs.ts leafBox). */
function placeLeaf(hinge: TransformNode, m: LeafMotion, open: number, side: 1 | -1): void {
  const go = open * m.travel;
  hinge.position.set(m.kind === 'slide' ? m.at - m.way * go : m.at, m.kind === 'rise' ? go : 0, 0);
  // (Gone up, it would stand over the roof of a low house.)
  if (m.kind === 'rise') hinge.setEnabled(open < 0.999);
  hinge.rotation.y = m.kind === 'swing' ? -m.way * (m.into === 'away' ? side : (m.into ?? 1)) * go : 0;
}

const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** Columns and rows of the sheet the plates are printed from: the glyphs, then an empty piece of plate. */
const [COLUMNS, ROWS] = [8, 5];
const CELL = 64;
/** A plate's middle above the leaf's foot, its letters' width and height, how far a plate reaches past them, metres. */
const PLATE = { y: 1.77, letter: 0.075, height: 0.13, margin: 0.03, out: 0.0425 } as const;

/**
 * The number plates of all doors as one mesh and one draw: brass, printed from one small sheet, on both faces of a leaf. A
 * plate's corners are set again only while its leaf moves.
 */
class NumberPlates {
  private readonly list: { node: TransformNode; text: string; at: number }[] = [];
  private positions = new Float32Array(0);
  private normals = new Float32Array(0);
  private corners: Vector3[] = [];
  private mesh: Mesh | null = null;
  private material: StandardMaterial | null = null;

  constructor(private readonly scene: Scene) {}

  /** A plate on a leaf's node; returns how to set it where the leaf is now. */
  add(text: string, node: TransformNode): () => void {
    const p = { node, text, at: this.corners.length };
    this.list.push(p);
    // Each face: an end, the letters, an end. (A leaf's own x runs from its hinge; on the back it is read the other way.)
    const wide = text.length * PLATE.letter;
    for (const face of [1, -1]) {
      const cuts = [-wide / 2 - PLATE.margin, ...Array.from({ length: text.length + 1 }, (_, k) => -wide / 2 + k * PLATE.letter), wide / 2 + PLATE.margin];
      for (let k = 0; k + 1 < cuts.length; k++)
        for (const [x, y] of [[cuts[k]!, 0], [cuts[k + 1]!, 0], [cuts[k + 1]!, 1], [cuts[k]!, 1]] as const) this.corners.push(new Vector3(-face * x, PLATE.y + (y - 0.5) * PLATE.height, face * PLATE.out));
    }
    const end = this.corners.length;
    return () => this.set(p.node, face(p.text), p.at, end, true);
  }

  private set(node: TransformNode, half: number, from: number, to: number, upload: boolean): void {
    if (!this.mesh) return;
    const world = node.computeWorldMatrix(true);
    const at = new Vector3();
    for (let i = from; i < to; i++) {
      Vector3.TransformCoordinatesToRef(this.corners[i]!, world, at);
      this.positions.set([at.x, at.y, at.z], i * 3);
      Vector3.TransformNormalFromFloatsToRef(0, 0, i - from < half ? 1 : -1, world, at);
      this.normals.set([at.x, at.y, at.z], i * 3);
    }
    if (!upload) return;
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions, false, false);
    this.mesh.updateVerticesData(VertexBuffer.NormalKind, this.normals, false, false);
  }

  /** The plates as one mesh in the map's frame; `alone`: one on the leaf it is for, that goes where the leaf goes. */
  make(alone = false): void {
    if (!this.list.length) return;
    this.mesh = new Mesh('doorNumbers', this.scene);
    this.positions = new Float32Array(this.corners.length * 3);
    this.normals = new Float32Array(this.corners.length * 3);
    const uvs: number[] = [];
    const indices: number[] = [];
    for (const { node, text, at } of this.list) {
      if (alone)
        for (let i = 0; i < 2 * face(text); i++) {
          this.positions.set(this.corners[at + i]!.asArray(), (at + i) * 3);
          this.normals[(at + i) * 3 + 2] = i < face(text) ? 1 : -1;
        }
      else this.set(node, face(text), at, at + 2 * face(text), false);
      for (let side = 0; side < 2; side++)
        for (const g of [-1, ...[...text].map((c) => GLYPHS.indexOf(c)), -1]) {
          const cell = g < 0 ? GLYPHS.length : g;
          // (A hair inside the cell, so nothing of its neighbour shows.)
          const [u, v] = [(cell % COLUMNS) / COLUMNS, 1 - (Math.floor(cell / COLUMNS) + 1) / ROWS];
          const [du, dv] = [1 / COLUMNS, 1 / ROWS];
          uvs.push(u + du * 0.02, v + dv * 0.02, u + du * 0.98, v + dv * 0.02, u + du * 0.98, v + dv * 0.98, u + du * 0.02, v + dv * 0.98);
        }
    }
    for (let i = 0; i < this.corners.length; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    const data = new VertexData();
    Object.assign(data, { positions: this.positions, normals: this.normals, uvs, indices });
    data.applyToMesh(this.mesh, true);
    this.mesh.material = this.printed();
    this.mesh.isPickable = false;
    // (Set in the map's own frame, a leaf at a time: its bounds would have to be worked out with every one.)
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.metadata = { castsNoShadow: true, doorNumber: true };
    if (!alone) return;
    this.mesh.alwaysSelectAsActiveMesh = false;
    this.mesh.parent = this.list[0]!.node;
    this.mesh = null;
    this.list.length = 0;
    this.corners = [];
  }

  private printed(): StandardMaterial {
    if (this.material) return this.material;
    const m = new StandardMaterial('doorNumbers', this.scene);
    m.specularColor = new Color3(0.35, 0.32, 0.22);
    const brass = '#b48a3a';
    if (typeof document === 'undefined' && typeof OffscreenCanvas === 'undefined') m.diffuseColor = Color3.FromHexString(brass);
    else {
      const sheet = new DynamicTexture('doorNumbers', { width: COLUMNS * CELL, height: ROWS * CELL }, this.scene, true, Texture.TRILINEAR_SAMPLINGMODE);
      const g = sheet.getContext() as unknown as CanvasRenderingContext2D;
      g.fillStyle = brass;
      g.fillRect(0, 0, COLUMNS * CELL, ROWS * CELL);
      g.fillStyle = '#2a2118';
      g.font = `bold ${CELL * 0.8}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      // (A letter is narrower than its cell is wide on the plate: 7.5 by 13 cm from a square.)
      for (const [i, c] of [...GLYPHS].entries()) g.fillText(c, ((i % COLUMNS) + 0.5) * CELL, (Math.floor(i / COLUMNS) + 0.54) * CELL, CELL * 0.86);
      sheet.update(true);
      m.diffuseTexture = sheet;
    }
    cloudReady(m);
    return (this.material = m);
  }

  clear(): void {
    this.mesh?.dispose(false, false);
    this.mesh = null;
    this.list.length = 0;
    this.corners = [];
  }

  dispose(): void {
    this.clear();
    this.material?.dispose(false, true);
    this.material = null;
  }
}

/** How many corners a plate has on one face. */
const face = (text: string): number => (text.length + 2) * 4;
