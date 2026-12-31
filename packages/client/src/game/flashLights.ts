import type { Scene } from '@babylonjs/core/scene';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { reduceFlashing } from './reduceFlashing.ts';
import { loadGraphicsQuality } from './graphicsSettings.ts';
import { perfOn } from './perfSwitches.ts';
import { FLASH_LIGHT, FlashLightPlan, lampsWanted } from './flashLightPlan.ts';
import type { Eyes } from './viewSeats.ts';

/**
 * Muzzle flashes and explosions light the world (docs/LOOK.md, "Light from shots and blasts"): the plan's lamps
 * (flashLightPlan.ts) as point lights in the map's clustered light container, put in through its own addLight as the
 * burning patches' lights are (patchFire.ts): a light in it changes no material's shader, so the first shot recompiles
 * nothing. The lamps are made once (at the first frame a container is there), parked out of sight and dark when idle,
 * and only as many as the container's tile mask has room for (`room`: beyond the map's lamps and the fire's).
 * No container (a map without lamps, phones on Low, Room lights off): no light; the flashes still glow.
 */
export class FlashLights {
  readonly plan = new FlashLightPlan();
  /** The map's clustered light container (scenarioVisuals.ts), or null. */
  host: (() => ClusteredLightContainer | null) | null = null;
  /** Lamps the container's mask has room for (flashLightPlan.ts maskRoom). */
  room: () => number = () => 0;
  /** Lamps lighting something this frame, and the most at once (tests, the flicker check). */
  readonly stats = { lit: 0, peak: 0, made: 0, shots: 0, blasts: 0 };
  private readonly lights: PointLight[] = [];
  private hostUsed: ClusteredLightContainer | null = null;
  private last = -1;
  private readonly muzzleColor = Color3.FromHexString(FLASH_LIGHT.muzzle.color);
  private readonly blastColor = Color3.FromHexString(FLASH_LIGHT.blast.color);

  constructor(private readonly scene: Scene) {}

  private get on(): boolean {
    return perfOn('flashlights');
  }

  /** A shot from `key` (a player's gun) at `at`, `gain` 0..1 (a suppressor's flash, a flash hider's none). */
  muzzle(key: string, at: { x: number; y: number; z: number }, gain = 1): void {
    if (!this.on || !this.hostUsed) return;
    this.stats.shots++;
    this.plan.muzzle(key, at.x, at.y, at.z, performance.now() / 1000, gain);
  }

  /** A blast of `radius` m at `at`, `gain` 0..1. */
  blast(at: { x: number; y: number; z: number }, radius: number, gain = 1): void {
    if (!this.on || !this.hostUsed) return;
    this.stats.blasts++;
    // (A little over the ground, so it lights the floor round it and the walls.)
    this.plan.blast(at.x, at.y + 0.6, at.z, radius, performance.now() / 1000, gain);
  }

  /** A new match: everything dark. */
  clear(): void {
    this.plan.clear();
    for (const l of this.lights) this.park(l);
    this.stats.peak = 0;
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
    const host = this.on ? (this.host?.() ?? null) : null;
    if (host !== this.hostUsed) {
      // A new view, or no container: the old lamps go with the old container.
      const old = this.hostUsed;
      for (const l of this.lights) {
        if (old && !old.isDisposed()) old.removeLight(l);
        l.dispose();
      }
      this.lights.length = 0;
      this.plan.clear();
      this.plan.lamps.length = 0;
      this.hostUsed = host && !host.isDisposed() ? host : null;
    }
    if (!this.hostUsed) return;
    const cap = lampsWanted(loadGraphicsQuality(), this.room());
    // Made up to the cap once (more if the tier goes up), parked dark: no light added in the middle of a fight.
    while (this.lights.length < cap) {
      const l = new PointLight(`flashLight${this.lights.length}`, new Vector3(0, -1000, 0), this.scene, true);
      l.intensity = 0;
      l.range = FLASH_LIGHT.muzzle.reach;
      if (!ClusteredLightContainer.IsLightSupported(l)) {
        l.dispose();
        break;
      }
      this.hostUsed.addLight(l);
      this.lights.push(l);
      this.stats.made++;
    }
    if (!this.plan.sources.size && !this.stats.lit) return;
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
      const color = p.kind === 'muzzle' ? this.muzzleColor : this.blastColor;
      l.diffuse.copyFrom(color);
      l.specular.copyFrom(color).scaleInPlace(0.25);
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
