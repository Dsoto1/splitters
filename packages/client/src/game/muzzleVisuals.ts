import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh as MeshClass } from '@babylonjs/core/Meshes/mesh';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const textures = new WeakMap<Scene, DynamicTexture>();

/** A hot four-point star with a white core (drawn once per scene, in code). */
function flashTexture(scene: Scene): DynamicTexture {
  const cached = textures.get(scene);
  if (cached) return cached;
  const size = 128;
  const tex = new DynamicTexture('muzzleFlashTex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  const glow = ctx.createRadialGradient(c, c, 0, c, c, c);
  glow.addColorStop(0, 'rgba(255,255,240,1)');
  glow.addColorStop(0.18, 'rgba(255,220,120,0.95)');
  glow.addColorStop(0.45, 'rgba(255,140,40,0.45)');
  glow.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = glow;
  // Spikes: long thin diamonds at irregular angles, then a round core.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + (i % 2) * 0.3;
    const len = c * (i % 2 ? 0.65 : 0.98);
    const w = c * 0.1;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * len, c + Math.sin(a) * len);
    ctx.lineTo(c + Math.cos(a + Math.PI / 2) * w, c + Math.sin(a + Math.PI / 2) * w);
    ctx.lineTo(c - Math.cos(a) * w, c - Math.sin(a) * w);
    ctx.lineTo(c + Math.cos(a - Math.PI / 2) * w, c + Math.sin(a - Math.PI / 2) * w);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(c, c, c * 0.32, 0, Math.PI * 2);
  ctx.fill();
  tex.hasAlpha = true;
  tex.update();
  textures.set(scene, tex);
  return tex;
}

/**
 * A muzzle flash: an additive star sprite that always faces the camera. Call
 * `kickFlash` each shot to give it a new random turn and size.
 */
export function createStarFlash(scene: Scene, name: string, size: number): Mesh {
  const plane = CreatePlane(name, { size }, scene);
  const mat = new StandardMaterial(`${name}Mat`, scene);
  mat.diffuseTexture = flashTexture(scene);
  mat.emissiveTexture = mat.diffuseTexture;
  mat.opacityTexture = mat.diffuseTexture;
  mat.emissiveColor = new Color3(1, 0.85, 0.6);
  mat.disableLighting = true;
  mat.backFaceCulling = false;
  mat.alphaMode = Constants.ALPHA_ADD;
  plane.material = mat;
  plane.billboardMode = MeshClass.BILLBOARDMODE_ALL;
  plane.isPickable = false;
  plane.setEnabled(false);
  return plane;
}

/**
 * The loading gate's warm-up of a star flash (createStarFlash: a far player's flash past the pack's range or in a
 * crowd): a speck on the stage, kicked as a fired flash is. A kick turns the shared texture, so Babylon reads its UVs
 * through the texture's matrix, a program of its own; an unturned warm star built the other one (e2e warmvariants2).
 * `parentScale`: warmed under a node scaled so, as a star is drawn under it in play. Your own star hangs under the view
 * root, which the hip draws GUN_LENS larger across the view axis only (view.ts opticRoot): a non-uniform world matrix,
 * Babylon's NONUNIFORMSCALING define, another program (WARM-NUS; e2e warmvariants' hip shot).
 * The end takes it away; the texture is every flash's and stays.
 */
export function warmStarFlash(scene: Scene, stage: TransformNode, name: string, size: number, parentScale?: readonly [number, number, number]): () => void {
  const star = createStarFlash(scene, name, size);
  const holder = parentScale ? new TransformNode(`${name}_root`, scene) : null;
  if (holder && parentScale) {
    holder.parent = stage;
    holder.scaling.set(parentScale[0], parentScale[1], parentScale[2]);
  }
  star.parent = holder ?? stage;
  kickFlash(star, 1);
  star.scaling.setAll(0.002);
  star.alwaysSelectAsActiveMesh = true;
  star.setEnabled(true);
  return () => {
    star.material?.dispose(false, false);
    star.dispose();
    holder?.dispose();
  };
}

/** A new random look for the next flash; `opacity` scales how strongly it shows (Reduce flashing: dimmer). */
export function kickFlash(flash: Mesh, scale: number, opacity = 1): void {
  flash.scaling.setAll(scale * (0.75 + Math.random() * 0.5));
  const mat = flash.material as StandardMaterial;
  mat.alpha = opacity;
  const tex = mat.diffuseTexture as DynamicTexture | null;
  if (tex) tex.wAng = Math.random() * Math.PI * 2;
}

/** Frames a shot's star waits for its gun's muzzle before it is dropped (starFlashOn)... */
export const STAR_MUZZLE_WAIT = 3;
/** ...and the ms past its window it waits at least (a gun model swapping in at 60 FPS takes more than 3 frames). */
export const STAR_MUZZLE_WAIT_MS = 100;

/**
 * Whether a remote gun's plain star is drawn this frame: while `now < flashUntil`, and in any case
 * on the first drawn frame after a shot (`flashShown` false, cleared by the shot that kicks it), so a
 * frame longer than the star's 55 ms (Safari at 16 FPS) still shows it once rather than never. At
 * normal frame rates it is on for the same frames as before; never brighter or longer than one frame.
 * `hasMuzzle` false (the gun has no muzzle to put it on this frame: a model swapping or still loading): nothing is drawn
 * and the shot's sure frame isn't used up; it waits for the muzzle at least STAR_MUZZLE_WAIT drawn frames (so a long
 * frame can't drop it: R03-FAR-STAR) and STAR_MUZZLE_WAIT_MS past its window (so a model swapping in over several fast
 * frames can't either), then is dropped rather than lit long after the shot.
 */
export function starFlashOn(fx: { flashUntil?: number; flashShown?: boolean; flashWait?: number }, now: number, hasMuzzle = true): boolean {
  if (!hasMuzzle) {
    if (fx.flashShown === false && (fx.flashWait = (fx.flashWait ?? 0) + 1) > STAR_MUZZLE_WAIT && now > (fx.flashUntil ?? 0) + STAR_MUZZLE_WAIT_MS) fx.flashShown = true;
    return false;
  }
  const on = now < (fx.flashUntil ?? 0) || fx.flashShown === false;
  if (on) fx.flashShown = true;
  fx.flashWait = 0;
  return on;
}

/**
 * Your own gun's plain star (view.ts, one per gun and seat): lit by a shot for a moment, where the pack's flash isn't, and
 * in any case on the first frame after the shot, as another player's is (starFlashOn): a frame longer than its 45 to 80 ms
 * still shows it once.
 */
export class OwnStar {
  private readonly fx = { flashUntil: 0, flashShown: true };
  /** The shot shows the star, not the pack's flash. */
  private star = false;

  /** A shot at `now`: lit for `ms`. */
  shoot(now: number, ms: number, star: boolean): void {
    this.fx.flashUntil = now + ms;
    this.fx.flashShown = false;
    this.star = star;
  }

  /** Whether the star is drawn this frame (asked once a frame). */
  draws(now: number): boolean {
    return starFlashOn(this.fx, now) && this.star;
  }

  /** No gun drawn for it this frame (none in hand, the second gun away): what was lit is over. */
  none(): void {
    this.fx.flashUntil = 0;
    this.fx.flashShown = true;
  }
}
