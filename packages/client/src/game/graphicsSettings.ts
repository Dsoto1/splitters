import type { Scene } from '@babylonjs/core/scene';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';
import { isTablet, isTouchDevice } from '../touchDevice.ts';

// The graphics settings and the game's tone mapping: what the menu and the Options screen need,
// without the shadow and post-process code of atmosphere.ts (which re-exports all of this).

/**
 * How good the world looks, against how hard the machine works:
 *   low     tone mapping only (cheap colour and contrast)
 *   medium  + sharp sun shadows in a box that follows you
 *   high    + shadows that reach far (cascades), ambient occlusion in corners and bloom on bright spots
 */
export type GraphicsQuality = 'low' | 'medium' | 'high';
export const GRAPHICS_QUALITIES: readonly GraphicsQuality[] = ['low', 'medium', 'high'];
const KEY = 'tiletrigger.graphics';

export function loadGraphicsQuality(): GraphicsQuality {
  // (The live choice first, then storage: a choice that couldn't be stored still holds for the visit; DS04.)
  const q = readSetting(KEY) as GraphicsQuality | null;
  if (q && GRAPHICS_QUALITIES.includes(q)) return q;
  // Phones start on Low (their GPUs and batteries); tablets and computers on Medium. Options can change it.
  return isTouchDevice() && !isTablet() ? 'low' : 'medium';
}

/** True when stored; false when it lasts for this visit only. */
export function saveGraphicsQuality(q: GraphicsQuality): boolean {
  return writeSetting(KEY, q);
}

/**
 * The menu's colour: ACES tone mapping with a touch more exposure and
 * contrast, and a vignette. The main menu's lineup and the Character
 * Designer use it: characters shown on their own stay bright and saturated.
 * The world (matches, MapMaker) uses `applyWorldGrade` instead.
 */
export function applyToneMapping(scene: Scene, o: { vignette?: boolean } = {}): void {
  const ip = scene.imageProcessingConfiguration;
  ip.toneMappingEnabled = true;
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  ip.exposure = 1.15;
  ip.contrast = 1.12;
  ip.colorCurvesEnabled = false;
  ip.vignetteEnabled = o.vignette ?? true;
  ip.vignetteWeight = 1.2;
  ip.vignetteStretch = 0.6;
}

/**
 * The world's grade (docs/LOOK.md): filmic ACES a little below the menu's exposure (whites roll off instead of
 * glowing), firm contrast, and colour curves that take the edge off saturated paint, most in the highlights, so
 * props and tiles read as materials, not toys. Hues are kept (no tint), so every part stays recognisable. Applied
 * per scene through Babylon's image processing (the materials' own shaders, or the post-process on high): no
 * extra pass, the same on WebGPU and WebGL2. HTML (HUD, menus) and the portrait scenes don't go through it.
 */
export const WORLD_GRADE = {
  exposure: 1.05,
  contrast: 1.15,
  /** -100..100: the whole picture, then highlights on top of it. */
  saturation: -12,
  highlightsSaturation: -20,
  vignetteWeight: 1.0,
} as const;

export function applyWorldGrade(scene: Scene, o: { vignette?: boolean } = {}): void {
  const g = WORLD_GRADE;
  const ip = scene.imageProcessingConfiguration;
  ip.toneMappingEnabled = true;
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  ip.exposure = g.exposure;
  ip.contrast = g.contrast;
  const c = new ColorCurves();
  c.globalSaturation = g.saturation;
  c.highlightsSaturation = g.highlightsSaturation;
  ip.colorCurves = c;
  ip.colorCurvesEnabled = true;
  ip.vignetteEnabled = o.vignette ?? true;
  ip.vignetteWeight = g.vignetteWeight;
  ip.vignetteStretch = 0.6;
}

/**
 * Split screen on Low and Medium (the grade in the materials): the darkened edge round this view (`v`, its share of the
 * `width` by `height` page) as round a page of its size, not round the whole page. Numbers the materials are given
 * anyway, no shader of its own. High darkens each view's own picture after it is drawn: left alone here.
 */
export function edgeOfView(ip: ImageProcessingConfiguration, v: { x: number; y: number; width: number; height: number }, width: number, height: number): void {
  if (ip.applyByPostProcess) return;
  ip.outputTextureWidth = width * v.width;
  ip.outputTextureHeight = height * v.height;
  ip.vignetteCenterX = (2 * v.x) / v.width;
  ip.vignetteCenterY = (2 * v.y) / v.height;
}

/** The edge round the whole page again (one view, and between the views). */
export function edgeOfPage(ip: ImageProcessingConfiguration): void {
  if (ip.applyByPostProcess) return;
  ip.outputTextureWidth = ip.outputTextureHeight = 0;
  ip.vignetteCenterX = ip.vignetteCenterY = 0;
}

// ---------------------------------------------------------------- performance settings

/**
 * How many pixels to draw per CSS pixel. Retina screens have two, so drawing at
 * "native" is four times the work of "sharp"; "auto" draws 1.25 (sharp enough
 * that edges don't look soft, much cooler on laptops).
 */
export const RENDER_SCALES = ['auto', 'native', 'sharp', 'performance'] as const;
export type RenderScale = (typeof RENDER_SCALES)[number];
export const RENDER_SCALE_LABELS: Record<RenderScale, string> = {
  auto: 'Auto (crisp, cooler on Retina screens)',
  native: 'Native (full Retina, hottest)',
  sharp: 'Standard (1 pixel per point)',
  performance: 'Performance (75%)',
};
/** Frames per second at most (0: as fast as the screen refreshes, 120 on ProMotion displays). */
export const FRAME_CAPS = [60, 30, 120, 0] as const;
export type FrameCap = (typeof FRAME_CAPS)[number];

/**
 * The live choices of this visit, over what is stored (GPT audit DS04): a setting is read from here first, so a choice
 * whose write to storage failed (a private window, a full or blocked store) still applies for the visit instead of
 * the stored one coming back on the next read. `unsaved` holds the keys whose last write didn't reach storage.
 * First launch's choices (firstLaunch.ts, lane A's LD05) can write through `writeSetting` too.
 */
const live = new Map<string, string>();
const unsaved = new Set<string>();

/** Sets a setting for this visit and tries to store it: true when it was stored, false when it lasts for this visit only. */
export function writeSetting(key: string, value: string): boolean {
  live.set(key, value);
  try {
    localStorage.setItem(key, value);
    unsaved.delete(key);
    return true;
  } catch {
    unsaved.add(key);
    return false;
  }
}
/** A setting as this visit has it: the live choice, else what is stored, else null. */
export function readSetting(key: string): string | null {
  const v = live.get(key);
  if (v !== undefined) return v;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
/** Settings whose last change couldn't be stored (kept for this visit only). */
export const unsavedSettings = (): string[] => [...unsaved];

function load<T>(key: string, ok: readonly T[], fallback: T, parse: (s: string) => T): T {
  const raw = readSetting(key);
  if (raw !== null && ok.includes(parse(raw))) return parse(raw);
  return fallback;
}
const save = (key: string, value: string): boolean => writeSetting(key, value);
/** Phones start at Performance (75%): their screens are small and dense, their GPUs run hot. Tablets start at Auto (isTablet). */
export const loadRenderScale = (): RenderScale => load('tiletrigger.renderScale', RENDER_SCALES, isTouchDevice() && !isTablet() ? 'performance' : 'auto', (s) => s as RenderScale);
/** True when stored; false when it applies for this visit only (Options says so). Applied at once either way. */
export const saveRenderScale = (s: RenderScale): boolean => {
  const stored = save('tiletrigger.renderScale', s);
  // Applied at once by the app (main.ts listens; it reads the live choice, so a failed write still applies).
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('tiletrigger:render-scale'));
  return stored;
};
export const loadFrameCap = (): FrameCap => load('tiletrigger.frameCap', FRAME_CAPS, 60, (s) => Number(s) as FrameCap);
let frameCap: FrameCap | null = null;
export const saveFrameCap = (c: FrameCap): boolean => {
  frameCap = c;
  return save('tiletrigger.frameCap', String(c));
};
/** The frame cap, read from storage once (it is checked every frame). */
export const currentFrameCap = (): FrameCap => (frameCap ??= loadFrameCap());

/**
 * First person: your whole character seen from its eyes (look down and see your body and feet), or only arms
 * holding the gun (the view before full body). Either way the gun is placed the same (bob, recoil, ADS).
 */
export const FIRST_PERSON_MODES = ['body', 'arms'] as const;
export type FirstPersonMode = (typeof FIRST_PERSON_MODES)[number];
export const FIRST_PERSON_LABELS: Record<FirstPersonMode, string> = { body: 'Full body', arms: 'Arms only' };
export const loadFirstPersonMode = (): FirstPersonMode => load('tiletrigger.firstPerson', FIRST_PERSON_MODES, 'body', (s) => s as FirstPersonMode);
export const saveFirstPersonMode = (m: FirstPersonMode): void => {
  void save('tiletrigger.firstPerson', m);
  // Applied at once in a match (session.ts listens).
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('tiletrigger:first-person'));
};

/** A cap on the pixels drawn per CSS pixel while a split match needs it (floorScale.ts), or null: the setting's. */
let ratioCap: number | null = null;
/** Caps (or with null frees) the render ratio, applied at once (main.ts listens for the same event as a new setting). */
export function setRenderRatioCap(cap: number | null): void {
  if (cap === ratioCap) return;
  ratioCap = cap;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('tiletrigger:render-scale'));
}
/** The pixels drawn per CSS pixel now: the setting's, under the split match's cap when there is one. */
export function effectiveRenderRatio(scale: RenderScale, dpr?: number): number {
  const r = renderRatio(scale, dpr);
  return ratioCap === null ? r : Math.min(r, ratioCap);
}

/** Pixels drawn per CSS pixel for a setting on this screen. */
export function renderRatio(scale: RenderScale, dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1): number {
  switch (scale) {
    case 'native':
      return dpr;
    case 'sharp':
      return 1;
    case 'performance':
      return 0.75;
    default:
      return Math.min(dpr, 1.25);
  }
}
