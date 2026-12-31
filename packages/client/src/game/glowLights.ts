import type { Scene } from '@babylonjs/core/scene';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { reduceFlashing } from './reduceFlashing.ts';
import { loadGraphicsQuality } from './graphicsSettings.ts';
import { perfOn } from './perfSwitches.ts';
import { GLOW_LIGHT, GlowLightPlan, glowLampsWanted, type GlowPiece } from './glowLightPlan.ts';
import type { Eyes } from './viewSeats.ts';

/**
 * Glowing surfaces light what's round them (docs/LOOK.md, "Light from glowing surfaces"): the plan's steady lamps
 * (glowLightPlan.ts) as point lights in the map's clustered light container, put in through its own addLight as the
 * burning patches' and the flash lamps' are (patchFire.ts, flashLights.ts): a light in it changes no material's shader.
 * The lamps are made once (at the first frame a container is there), parked out of sight and dark when idle, and only
 * as many as the container's tile mask has room for (`room`: beyond the map's lamps, the fire's and the flash lamps').
 * No container (a map without lamps, phones on Low, Room lights off): no light; the pieces still glow.
 */
export class GlowLights {
  readonly plan = new GlowLightPlan();
  /** The map's clustered light container (scenarioVisuals.ts), or null. */
  host: (() => ClusteredLightContainer | null) | null = null;
  /** Lamps the container's mask has room for (flashLightPlan.ts maskRoom). */
  room: () => number = () => 0;
  /** Lamps lighting something this frame, the most at once, and the map's pieces (tests, the perf note). */
  readonly stats = { lit: 0, peak: 0, made: 0, pieces: 0 };
  private readonly lights: PointLight[] = [];
  private hostUsed: ClusteredLightContainer | null = null;
  private last = -1;

  constructor(private readonly scene: Scene) {}

  private get on(): boolean {
    return perfOn('glowlights');
  }

  /** A new map's glowing pieces (glowLightPlan.ts glowPieces). */
  setPieces(pieces: GlowPiece[]): void {
    this.plan.setPieces(pieces);
    this.stats.pieces = pieces.length;
    this.stats.peak = 0;
    for (const l of this.lights) this.park(l);
  }

  /** Day cycle: 0 by day, 1 at night (outdoor pieces dim by day). */
  setNight(k: number): void {
    this.plan.night = k;
  }

  private park(l: PointLight): void {
    l.intensity = 0;
    l.position.set(0, -1000, 0);
  }

  /** Each frame, beside the fires' update. */
  update(cam: Eyes): void {
    const now = performance.now() / 1000;
    const dt = this.last < 0 ? 0 : Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    const host = this.on && this.plan.pieces.length ? (this.host?.() ?? null) : null;
    if (host !== this.hostUsed) {
      // A new view, or no container: the old lamps go with the old container.
      const old = this.hostUsed;
      for (const l of this.lights) {
        if (old && !old.isDisposed()) old.removeLight(l);
        l.dispose();
      }
      this.lights.length = 0;
      this.plan.setPieces(this.plan.pieces);
      this.hostUsed = host && !host.isDisposed() ? host : null;
    }
    if (!this.hostUsed) {
      this.stats.lit = 0;
      return;
    }
    const cap = glowLampsWanted(loadGraphicsQuality(), this.room());
    // Made up to the cap once (more if the tier goes up), parked dark.
    while (this.lights.length < cap) {
      const l = new PointLight(`glowLight${this.lights.length}`, new Vector3(0, -1000, 0), this.scene, true);
      l.intensity = 0;
      l.range = GLOW_LIGHT.reach.min;
      if (!ClusteredLightContainer.IsLightSupported(l)) {
        l.dispose();
        break;
      }
      this.hostUsed.addLight(l);
      this.lights.push(l);
      this.stats.made++;
    }
    const lit = this.plan.update(cam, now, dt, Math.min(cap, this.lights.length), reduceFlashing());
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i]!;
      const p = this.plan.lamps[i];
      if (!p || p.intensity <= 0) {
        if (l.intensity !== 0) this.park(l);
        continue;
      }
      l.position.set(p.x, p.y, p.z);
      l.range = p.reach;
      l.diffuse.set(p.r, p.g, p.b);
      l.specular.set(p.r * 0.2, p.g * 0.2, p.b * 0.2);
      l.intensity = p.intensity;
    }
    this.stats.lit = lit;
    this.stats.peak = Math.max(this.stats.peak, lit);
  }

  dispose(): void {
    const host = this.hostUsed;
    for (const l of this.lights) {
      if (host && !host.isDisposed()) host.removeLight(l);
      l.dispose();
    }
    this.lights.length = 0;
    this.hostUsed = null;
  }
}
