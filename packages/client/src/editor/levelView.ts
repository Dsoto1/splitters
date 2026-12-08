import type { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { DROP_LINE_MIN, LEVEL_GLIDE_SECONDS, dashSegments, glideAt, outlineCentre, terrainHeightAt, type FloorSegment, type TerrainData } from '@tiletrigger/shared';
import { testMode } from '../testMode.ts';

/** The preview's outline: green where it can go, red where it's refused (the Build tool's ghost colours). */
const OK = [0.62, 1, 0.74] as const;
const BAD = [1, 0.55, 0.5] as const;
/** The drop line's colour (the level grid's green, lighter). */
const DROP = [0.75, 1, 0.85] as const;
/** The outline in view, and its hidden parts drawn over everything, dashed and dimmer. */
const SEEN_ALPHA = 0.95;
const HIDDEN_ALPHA = 0.4;

/**
 * MapMaker's level view, its marks (docs/STRUCTURE_DESIGNER.md section 17; QUEUE plan item 1.5, "Part B scope" (3)):
 * the preview's outline on the active floor (where it is hidden behind something, drawn over it dashed and dimmer),
 * a drop line from it to the ground on an upper level, the level's name by the pointer, and PgUp / PgDn's glide of
 * the camera a storey. Steady lines and a label: nothing blinks (Reduce flashing). The maths: shared editor/levelView.ts.
 */
export class LevelMarks {
  /** Photo mode hides it. */
  readonly root: TransformNode;
  private seen: LinesMesh | null = null;
  private hidden: LinesMesh | null = null;
  private key = '';
  /** The preview shown now (its key), or '' (MapMaker 2c: the wall card's mark clears only its own). */
  get previewKey(): string {
    return this.key;
  }
  private tag: HTMLElement | null = null;
  /** The glide in progress: the camera's height from and to, and when it started (seconds). */
  private glide: { from: number; to: number; t0: number } | null = null;
  /** How long a storey's glide takes (seconds): none in test mode unless a flow asks for it, so clicks land as aimed. */
  glideSeconds = testMode() ? 0 : LEVEL_GLIDE_SECONDS;

  constructor(private readonly scene: Scene) {
    this.root = new TransformNode('edLevelMarks', scene);
  }

  /** What is drawn now (for tests): the outline's lines seen and hidden, the drop line's foot, gliding. */
  state: { segments: number; dashes: number; drop: { x: number; z: number; top: number; ground: number } | null; ok: boolean } = { segments: 0, dashes: 0, drop: null, ok: true };

  /**
   * The preview's outline (`segs`, on the floor at height `y`), green or red; with a drop line to the ground when the
   * floor stands over it. `key` names what it shows: the lines are made again only when it changes. Null: none.
   */
  setPreview(key: string | null, segs: readonly FloorSegment[], y: number, ok: boolean, ground: TerrainData | null): void {
    if (!key || !segs.length) {
      this.clear();
      return;
    }
    if (key === this.key) return;
    this.clear();
    this.key = key;
    const c = ok ? OK : BAD;
    const yy = y + 0.06;
    const seenLines = segs.map(([ax, az, bx, bz]) => [new Vector3(ax, yy, az), new Vector3(bx, yy, bz)]);
    const dashes = dashSegments(segs);
    const hiddenLines = dashes.map(([ax, az, bx, bz]) => [new Vector3(ax, yy, az), new Vector3(bx, yy, bz)]);
    const seenCol: Color4[][] = seenLines.map((l) => l.map(() => new Color4(c[0], c[1], c[2], SEEN_ALPHA)));
    const hidCol: Color4[][] = hiddenLines.map((l) => l.map(() => new Color4(c[0], c[1], c[2], HIDDEN_ALPHA)));
    // The drop line: from the outline's middle down to the ground (the terrain, else the map's ground level 0), with a
    // cross at its foot; only where the floor stands over the ground.
    const mid = outlineCentre(segs)!;
    const g = ground ? terrainHeightAt(ground, mid[0], mid[1]) : 0;
    const groundY = g ?? 0;
    let drop: LevelMarks['state']['drop'] = null;
    if (y - groundY > DROP_LINE_MIN) {
      drop = { x: mid[0], z: mid[1], top: yy, ground: groundY };
      const d = new Color4(DROP[0], DROP[1], DROP[2], SEEN_ALPHA);
      const dh = new Color4(DROP[0], DROP[1], DROP[2], HIDDEN_ALPHA);
      const foot = groundY + 0.05;
      const line = [new Vector3(mid[0], yy, mid[1]), new Vector3(mid[0], foot, mid[1])];
      const cross = [
        [new Vector3(mid[0] - 0.6, foot, mid[1]), new Vector3(mid[0] + 0.6, foot, mid[1])],
        [new Vector3(mid[0], foot, mid[1] - 0.6), new Vector3(mid[0], foot, mid[1] + 0.6)],
      ];
      seenLines.push(line, ...cross);
      seenCol.push([d, d], [d, d], [d, d]);
      // Hidden: the drop line dashed through the floors under it.
      for (let h = yy; h > foot; h -= 1) {
        hiddenLines.push([new Vector3(mid[0], h, mid[1]), new Vector3(mid[0], Math.max(foot, h - 0.6), mid[1])]);
        hidCol.push([dh, dh]);
      }
      hiddenLines.push(...cross);
      hidCol.push([dh, dh], [dh, dh]);
    }
    this.seen = CreateLineSystem('edPreviewOutline', { lines: seenLines, colors: seenCol, useVertexAlpha: true }, this.scene);
    this.hidden = CreateLineSystem('edPreviewHidden', { lines: hiddenLines, colors: hidCol, useVertexAlpha: true }, this.scene);
    // The hidden parts: drawn after everything, through it (the seen lines over them where nothing is in the way).
    this.hidden.renderingGroupId = 1;
    for (const m of [this.seen, this.hidden]) {
      m.isPickable = false;
      m.parent = this.root;
    }
    this.state = { segments: segs.length, dashes: dashes.length, drop, ok };
  }

  private clear(): void {
    this.seen?.dispose();
    this.hidden?.dispose();
    this.seen = this.hidden = null;
    this.key = '';
    this.state = { segments: 0, dashes: 0, drop: null, ok: true };
  }

  /** The level's name by the pointer (client x, y), or hidden (null). */
  showTag(at: { x: number; y: number } | null, name: string): void {
    if (!this.tag) {
      const el = document.createElement('div');
      el.id = 'ed-level-tag';
      el.hidden = true;
      (document.getElementById('editor') ?? document.body).append(el);
      this.tag = el;
    }
    const el = this.tag;
    if (!at) {
      if (!el.hidden) el.hidden = true;
      return;
    }
    if (el.textContent !== name) el.textContent = name;
    el.style.transform = `translate(${Math.round(at.x + 16)}px, ${Math.round(at.y - 30)}px)`;
    if (el.hidden) el.hidden = false;
  }

  /** PgUp / PgDn: glide the camera `dy` metres (a storey), eased; again before it ends goes on from where it is. */
  glideBy(camera: Camera, dy: number): void {
    const now = performance.now() / 1000;
    const from = camera.position.y;
    const to = (this.glide ? this.glide.to : from) + dy;
    if (this.glideSeconds <= 0) {
      camera.position.y = to;
      this.glide = null;
      return;
    }
    this.glide = { from, to, t0: now };
  }

  get gliding(): boolean {
    return !!this.glide;
  }

  /** Each frame before drawing: the camera's height along the glide. */
  step(camera: Camera): void {
    const g = this.glide;
    if (!g) return;
    const k = glideAt(performance.now() / 1000 - g.t0, this.glideSeconds);
    camera.position.y = g.from + (g.to - g.from) * k;
    if (k >= 1) this.glide = null;
  }
}
