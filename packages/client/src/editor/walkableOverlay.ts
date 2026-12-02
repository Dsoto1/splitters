import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import type { PrebuiltNav } from '@tiletrigger/shared/match';

/**
 * View → Walkable (MapMaker phase 0): where players and bots can walk, from the navmesh the map's checks already build
 * (mapChecks.ts `prebuilt`, the one Test plays; shared nav/walkable.ts): the main area in green, ground cut off from it
 * (no way there from the spawns, or no way back) in orange. MapMaker only; redrawn when the checks bring a new navmesh.
 * Steady colours, no animation (docs/LOOK.md, "Reduce flashing").
 */
/** How far over the navmesh the overlay is drawn (m). */
const LIFT = 0.12;

export class WalkableOverlay {
  private meshes: Mesh[] = [];
  private shownFor: PrebuiltNav | null = null;
  private timer: number | undefined;
  on = false;
  /** What the last drawing found (polygons in and out of the main area), for the toast. */
  counts: { main: number; cut: number } | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly prebuilt: () => PrebuiltNav | null,
    private readonly drawn: (counts: { main: number; cut: number } | null) => void,
  ) {}

  setOn(on: boolean): void {
    this.on = on;
    clearInterval(this.timer);
    this.timer = undefined;
    if (!on) {
      this.clear();
      return;
    }
    void this.refresh();
    // The checks run a moment after each edit: pick up their new navmesh.
    this.timer = window.setInterval(() => void this.refresh(), 1000);
  }

  private clear(): void {
    for (const m of this.meshes) m.dispose();
    this.meshes = [];
    this.shownFor = null;
    this.counts = null;
  }

  private busy = false;

  private async refresh(): Promise<void> {
    const p = this.prebuilt();
    if (!this.on || this.busy || p === this.shownFor) return;
    this.busy = true;
    try {
      if (!p) {
        this.clear();
        this.drawn(null);
        return;
      }
      const { initNavigation, NavWorld, walkableAreas } = await import('@tiletrigger/shared/match');
      await initNavigation();
      const nav = NavWorld.import(p.nav);
      const w = walkableAreas(nav);
      nav.destroy();
      if (!this.on) return;
      this.clear();
      this.shownFor = p;
      this.counts = w.polys;
      // Two meshes, one colour each (unlit: emissive), a little over the navmesh and pulled toward the camera so the
      // floors under it don't hide it.
      this.meshes = ([1, 0] as const).map((want) => {
        const idx: number[] = [];
        for (let t = 0; t < w.main.length; t++) if (w.main[t] === want) idx.push(t);
        const positions = new Float32Array(idx.length * 9);
        idx.forEach((t, j) => {
          for (let k = 0; k < 9; k++) positions[j * 9 + k] = w.positions[t * 9 + k]! + (k % 3 === 1 ? LIFT : 0);
        });
        const mesh = new Mesh(want ? 'edWalkable' : 'edWalkableCut', this.scene);
        const vd = new VertexData();
        vd.positions = positions;
        vd.indices = Uint32Array.from({ length: idx.length * 3 }, (_, i) => i);
        vd.applyToMesh(mesh);
        const mat = new StandardMaterial(want ? 'edWalkableMat' : 'edWalkableCutMat', this.scene);
        mat.diffuseColor = Color3.Black();
        mat.specularColor = Color3.Black();
        mat.emissiveColor = want ? Color3.FromHexString('#3ee08a') : Color3.FromHexString('#ff8c1f');
        mat.disableLighting = true;
        mat.backFaceCulling = false;
        mat.alpha = 0.5;
        mat.zOffset = -4;
        mesh.material = mat;
        mesh.isPickable = false;
        return mesh;
      });
      this.drawn(w.polys);
    } catch {
      this.drawn(null);
    } finally {
      this.busy = false;
    }
  }
}
