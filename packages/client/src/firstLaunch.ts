import { isTablet, isTouchDevice } from './touchDevice.ts';

/**
 * First-launch auto-setup (owner's request, 2026-11-29; docs/FEATURES.md, "First launch"): the first time the game
 * runs in a browser with nothing saved, it picks graphics quality and render scale for the device (a phone, a tablet
 * or a computer, and how strong its graphics chip looks) and keeps them, so the next visit starts the same; the
 * controls follow the device as always (touch controls on a phone or tablet, keyboard and mouse or a controller on a
 * computer). No questions: one small line on the menu says so, with Options to change it. Saved settings are never
 * touched: a browser that has any of them already counts as set up. Browser tests skip it (`&firstlaunch=1` asks).
 */

export type GpuTier = 'low' | 'mid' | 'high';
export type DeviceKind = 'phone' | 'tablet' | 'computer';

export interface DeviceSetup {
  kind: DeviceKind;
  gpu: GpuTier;
  quality: 'low' | 'medium' | 'high';
  scale: 'performance' | 'auto' | 'native';
  controls: 'touch' | 'keyboard';
}

const DONE_KEY = 'tiletrigger.setup';
const QUALITY_KEY = 'tiletrigger.graphics';
const SCALE_KEY = 'tiletrigger.renderScale';

/**
 * A graphics chip's tier from the name the browser gives it (WebGL's renderer): software renderers low, the big
 * discrete cards and Apple's Pro / Max chips high, everything else (integrated, phone and tablet chips) mid.
 */
export function gpuTier(renderer: string): GpuTier {
  const r = renderer.toLowerCase();
  if (!r || r === 'unknown') return 'mid';
  if (/swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/.test(r)) return 'low';
  if (/geforce (rtx|gtx (9[6-9]0|10[5-8]0|16[5-6]0))|rtx [2-9]0[5-9]0|radeon (rx [5-7][5-9]00|rx 6[6-9]00|rx 7[6-9]00|pro w)|quadro rtx|apple m[1-9] (pro|max|ultra)/.test(r)) return 'high';
  return 'mid';
}

/** The settings a device starts with: phones light, tablets Medium at Auto (owner, 2026-11-28), computers by their chip. */
export function setupFor(kind: DeviceKind, gpu: GpuTier): DeviceSetup {
  const controls = kind === 'computer' ? 'keyboard' : 'touch';
  if (kind === 'phone') return { kind, gpu, quality: 'low', scale: 'performance', controls };
  if (gpu === 'low') return { kind, gpu, quality: 'low', scale: 'performance', controls };
  if (kind === 'tablet') return { kind, gpu, quality: 'medium', scale: 'auto', controls };
  return { kind, gpu, quality: gpu === 'high' ? 'high' : 'medium', scale: 'auto', controls };
}

/** The graphics chip's name, from a throwaway WebGL context (the unmasked renderer where the browser gives it). */
function rendererName(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return 'unknown';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || 'unknown';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return 'unknown';
  }
}

/**
 * Run once at boot, before the engine reads its settings: on a first launch (nothing saved), work out and save this
 * device's graphics quality and render scale. Returns what it chose (the menu's line), or null: set up already,
 * something saved by the player, no storage, or a browser test that didn't ask.
 */
export function firstLaunchSetup(o: { automated: boolean; asked: boolean; store?: Pick<Storage, 'getItem' | 'setItem'> | null; renderer?: () => string; kind?: DeviceKind } = { automated: false, asked: false }): DeviceSetup | null {
  let store: Pick<Storage, 'getItem' | 'setItem'> | null;
  try {
    store = o.store === undefined ? localStorage : o.store;
  } catch {
    store = null;
  }
  if (!store || (o.automated && !o.asked)) return null;
  try {
    if (store.getItem(DONE_KEY)) return null;
    // Anything the player saved: set up already (by them). Mark it, change nothing.
    if (store.getItem(QUALITY_KEY) !== null || store.getItem(SCALE_KEY) !== null) {
      store.setItem(DONE_KEY, JSON.stringify({ at: Date.now(), kept: true }));
      return null;
    }
    const kind: DeviceKind = o.kind ?? (isTouchDevice() ? (isTablet() ? 'tablet' : 'phone') : 'computer');
    const name = kind === 'phone' ? '' : (o.renderer ?? rendererName)();
    const setup = setupFor(kind, kind === 'phone' ? 'mid' : gpuTier(name));
    store.setItem(QUALITY_KEY, setup.quality);
    store.setItem(SCALE_KEY, setup.scale);
    store.setItem(DONE_KEY, JSON.stringify({ at: Date.now(), ...setup }));
    return setup;
  } catch {
    // Storage refused mid-way: the computed defaults still apply this visit.
    return null;
  }
}

/** This visit's first-launch setup, for the menu's line (null: none, or the line was closed). */
let shown: DeviceSetup | null = null;
export const firstLaunchNote = (): DeviceSetup | null => shown;
export const dismissFirstLaunchNote = (): void => void (shown = null);
/** At boot (main.ts): the setup, and its line kept for the menu. */
export function runFirstLaunch(o: { automated: boolean; asked: boolean }): DeviceSetup | null {
  return (shown = firstLaunchSetup(o));
}

/** The menu's line for a setup: "Set up for this computer: High graphics · keyboard and mouse". */
export function setupLine(s: DeviceSetup): string {
  const q = { low: 'Low', medium: 'Medium', high: 'High' }[s.quality];
  const c = s.controls === 'touch' ? 'touch controls' : 'keyboard and mouse or a controller';
  return `Set up for this ${s.kind === 'computer' ? 'computer' : s.kind}: ${q} graphics · ${c}`;
}
