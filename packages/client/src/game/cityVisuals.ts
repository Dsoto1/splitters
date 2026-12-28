import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { buildFacades, tileModels, type MapDocument } from '@tiletrigger/shared';
import type { ModelLibrary } from '../content/models.ts';
import { madeLater } from '../content/retryLoad.ts';
import { thinCopies } from '../content/thinCopies.ts';
import { perfOn } from './perfSwitches.ts';
import { tellThinCopies } from './sideCopies.ts';

/**
 * The city kit in a map: facade pieces on rooms with a `facade` option (one
 * GPU-instanced mesh per piece and material, however many bays use it; the
 * city kit's and the Style Packs' facade files alike) and the models of
 * model-backed tiles (city buildings and streets, Neon Megacity towers). Rebuilt whenever the map changes;
 * `ready` settles once the latest build is done: in the scene, superseded, or failed (`error`); it never rejects, so a
 * loading screen waiting on it always moves on.
 */
export class CityVisuals {
  ready: Promise<void> = Promise.resolve();
  /** Why the latest build failed (a file that didn't load), or null: it built, or is still building. */
  error: unknown = null;
  private meshes: Mesh[] = [];
  private nodes: TransformNode[] = [];
  /**
   * The copies of the build in progress as they come in: disabled until every one is in and placed. They belong to the
   * build from the moment they exist, so a failed sibling, a newer map or `dispose` takes them away (never left in the
   * scene at the origin, owned by nobody).
   */
  private staged: TransformNode[] = [];
  private build = 0;

  constructor(
    private readonly models: ModelLibrary,
    private readonly name = 'city',
  ) {}

  setMap(doc: MapDocument): Promise<void> {
    const build = ++this.build;
    this.retireStaged();
    this.error = null;
    const first = this.make(doc, build);
    // A file that didn't come: the whole build is made again later, as long as it is the latest (retryLoad.ts). Whoever
    // waits for `ready` waits for the first tries alone.
    madeLater((n) => (n ? this.make(doc, build).then(() => void (build === this.build && (this.error = null))) : first), () => build === this.build && !this.models.over).catch(() => undefined);
    this.ready = first.catch((e: unknown) => {
      // A failed build keeps the previous map (the copies it made are gone); a superseded one changes nothing.
      if (build !== this.build) return;
      this.error = e;
      console.warn(`city: the map's models didn't all load (${(e as Error)?.message ?? e})`);
    });
    return this.ready;
  }

  dispose(): void {
    this.build++;
    this.retireStaged();
    this.clear();
  }

  private retireStaged(): void {
    for (const n of this.staged) n.dispose();
    this.staged = [];
  }

  private clear(): void {
    for (const m of this.meshes) m.dispose();
    for (const n of this.nodes) n.dispose();
    this.meshes = [];
    this.nodes = [];
  }

  private async make(doc: MapDocument, build: number): Promise<void> {
    const pieces = buildFacades(doc);
    const tiles = tileModels(doc);
    const byFile = new Map<string, typeof pieces>();
    for (const p of pieces) (byFile.get(p.file) ?? byFile.set(p.file, []).get(p.file)!).push(p);
    const files = [...byFile.keys()];
    const facadeFiles = await Promise.all(files.map((f) => this.models.load(f)));
    if (build !== this.build) return;
    // Each copy is the build's as it comes in: placed, but hidden until all are in (a late one of a build that is no
    // longer the latest goes at once).
    const settled = await Promise.allSettled(
      tiles.map((t) =>
        this.models.instantiate(t.file, `${this.name}_${t.id}`, true).then((node) => {
          if (build !== this.build) return node.dispose();
          node.setEnabled(false);
          node.position.set(...t.at);
          node.rotation.y = t.yaw;
          this.staged.push(node);
        }),
      ),
    );
    if (build !== this.build) return;
    const failed = settled.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failed) {
      this.retireStaged();
      throw failed.reason;
    }
    this.clear();
    this.nodes = this.staged;
    this.staged = [];
    for (const n of this.nodes) n.setEnabled(true);
    files.forEach((f, k) => this.instanceFacades(facadeFiles[k]!, byFile.get(f)!));
  }

  /** One file's facade pieces: each piece's meshes become thin instances, one per bay. */
  private instanceFacades(facades: Awaited<ReturnType<ModelLibrary['load']>>, pieces: ReturnType<typeof buildFacades>): void {
    const inst = facades.instantiateModelsToScene((n) => `${this.name}_${n}`, false, { doNotInstantiate: true });
    const byPiece = new Map<string, typeof pieces>();
    for (const p of pieces) (byPiece.get(p.piece) ?? byPiece.set(p.piece, []).get(p.piece)!).push(p);
    const roots = inst.rootNodes as TransformNode[];
    for (const root of roots) root.computeWorldMatrix(true);
    for (const root of roots) {
      for (const node of root.getChildTransformNodes(false)) {
        const list = byPiece.get(node.name.replace(`${this.name}_`, ''));
        const meshes = node.getChildMeshes(false) as Mesh[];
        if (node.getClassName() === 'Mesh') meshes.push(node as Mesh);
        for (const mesh of meshes) {
          if (!list) continue;
          // The piece's own transform (the glTF axis change) comes first, then each bay's.
          const places = thinCopies(
            mesh,
            list.map((p) => Matrix.Compose(new Vector3(p.sx, p.sy, 1), Quaternion.RotationAxis(Vector3.Up(), p.yaw), new Vector3(...p.at))),
          );
          mesh.alwaysSelectAsActiveMesh = false;
          // Placed for good, as the border's fronts are (borderVisuals.ts): their shadow is merged with the level's
          // (shadowProxy.ts), or, too many to merge, kept while nothing changes (stillCasters.ts).
          mesh.freezeWorldMatrix();
          if (perfOn('frontshadows')) mesh.metadata = { ...(mesh.metadata as object | null), staticThin: true, thinVersion: 0 };
          tellThinCopies(mesh, places);
          this.meshes.push(mesh);
        }
      }
    }
    // Pieces with no bays and the empty import roots go.
    for (const m of inst.rootNodes.flatMap((r) => r.getChildMeshes(false))) if (!this.meshes.includes(m as Mesh)) m.dispose();
    for (const r of inst.rootNodes) r.dispose();
  }
}
