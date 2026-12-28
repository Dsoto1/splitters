import type { Scene } from '@babylonjs/core/scene';
import type { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Observer } from '@babylonjs/core/Misc/observable';
import type { PropEntity } from '@tiletrigger/shared';
import type { EnvironmentVisuals } from './environmentVisuals.ts';
import { loadGraphicsQuality } from '../game/graphicsSettings.ts';
import { perfOn } from '../game/perfSwitches.ts';

/** A decorative copy of a species: `model` is `env.<family>.<species>`, optionally `#<variant>`. */
export interface EnvCopy {
  model: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  /** Its crown hangs over the map's edge: with `shadowSets` 'first' it casts its full shape near by, not its lightest. */
  front?: boolean;
}

/** The map's own trees' renderer, for those outside to be drawn with (environmentVisuals.ts, "One wood"); null: they draw themselves. */
export type SharedWood = () => EnvironmentVisuals | null;

/**
 * Our species as scenery outside the map (Environment Phase 2: the border's forest and the backdrop's belt and far
 * trees, which were Kenney and Quaternius models): an EnvironmentVisuals of their own, so they get the levels of
 * detail, the far stand-ins, wind and per-square batches the map's own species get, updated from the players' cameras
 * before each frame. Nothing here collides (the border's collision is shared's borderBoxes). The renderer's code is
 * loaded only when a scatter is first made (never with the menu). In the game (`wood`) they join the map's own trees'
 * renderer instead, which the view keeps up to date.
 */
export class EnvScatter {
  private env: EnvironmentVisuals | null = null;
  private shared: EnvironmentVisuals | null = null;
  private observer: Observer<Scene> | null = null;
  private disposed = false;
  /** Its name in the wood it shares (`options.wood`). */
  private readonly id: string;
  private static made = 0;

  constructor(
    private readonly scene: Scene,
    /** `shadows` false: they cast none, however near. `shadowSets`: they cast through static batches made once, which the still-shadow cache keeps (environmentVisuals.ts), in squares of `shadowSquare` m at least. */
    private readonly options: { sector?: number; farOnly?: boolean; prefix: string; shadows?: boolean; shadowSets?: boolean | 'first'; shadowSquare?: number; wood?: SharedWood },
  ) {
    this.id = `${options.prefix}_${EnvScatter.made++}`;
  }

  /** Draw these copies (replaces any before). Resolves once their models are in. */
  async set(copies: readonly EnvCopy[]): Promise<void> {
    if (!copies.length || this.disposed) return;
    const wood = this.options.wood?.() ?? null;
    if (wood) {
      this.shared = wood;
      const { sector, shadows, shadowSets, shadowSquare, farOnly } = this.options;
      await wood.addSource(this.id, { sector: sector ?? 160, shadows, shadowSets, shadowSquare, farOnly }, this.entities(copies), null, this.front(copies));
      return;
    }
    const { EnvironmentVisuals } = await import('./environmentVisuals.ts');
    if (this.disposed) return;
    this.env ??= new EnvironmentVisuals(this.scene, loadGraphicsQuality(), { sector: this.options.sector ?? 160, shadows: this.options.shadows, shadowSets: this.options.shadowSets, shadowSquare: this.options.shadowSquare });
    if (this.options.farOnly) this.env.forceLevel(99);
    await this.env.setPlacements(this.entities(copies), null, this.front(copies));
    if (this.disposed) return;
    const env = this.env;
    const eyes: Vector3[] = [];
    this.observer ??= this.scene.onBeforeRenderObservable.add(() => {
      const cam = this.scene.activeCamera;
      if (!cam) return;
      // Split screen: by the nearest of every player's camera, as the map's own species are (view.ts). By the first
      // player's alone, a second player at the edge saw the far stand-ins from close by, without a shadow.
      const views = this.scene.activeCameras;
      if (!views || views.length < 2 || !perfOn('scatterseats')) return env.update(cam.globalPosition);
      eyes.length = views.length;
      for (let i = 0; i < views.length; i++) eyes[i] = views[i]!.globalPosition;
      env.update(eyes[0]!, eyes);
    });
  }

  private entities(copies: readonly EnvCopy[]): PropEntity[] {
    return copies.map((c, i): PropEntity => {
      const [model, v] = c.model.split('#');
      return { id: `${this.options.prefix}_${i}`, kind: 'prop', model: model!, position: [c.x, c.y, c.z], yaw: c.yaw, scale: c.scale, solid: false, tint: null, ...(v ? { variant: Number(v) } : {}) } as PropEntity;
    });
  }

  private front(copies: readonly EnvCopy[]): Set<string> {
    return new Set(copies.flatMap((c, i) => (c.front ? [`${this.options.prefix}_${i}`] : [])));
  }

  /** Copies were asked for and none stands: not one of their files could be loaded. */
  get bare(): boolean {
    return this.stats()?.copies === 0;
  }

  setVisible(on: boolean): void {
    this.env?.setVisible(on);
    this.shared?.setVisible(on, this.id);
  }

  /** Copies, batches and triangles drawn (diagnostics). */
  stats(): ReturnType<EnvironmentVisuals['stats']> | null {
    return this.shared?.stats(this.id) ?? this.env?.stats() ?? null;
  }

  dispose(): void {
    this.disposed = true;
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer);
    this.observer = null;
    this.env?.dispose();
    this.env = null;
    this.shared?.dropSource(this.id);
    this.shared = null;
  }
}
