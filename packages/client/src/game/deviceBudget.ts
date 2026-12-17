import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import { KhronosTextureContainer2 } from '@babylonjs/core/Misc/khronosTextureContainer2';
import type { GraphicsQuality } from './graphicsSettings.ts';

/**
 * The device's memory cap (docs/LOADING.md, "Small-memory devices"; QUEUE Bugs "St. Jasper's on an iPad, High",
 * 2026-11-28). An iPad's Safari gives a tab and its WebGL far less memory than a desktop: on High a big map asked for
 * every texture at its full size (characters' 2048 px maps, the guns in your hands at 2048, the kit's and props' own),
 * loads failed and the map came in half-built. So iPads, iPhones and any browser that says it has little memory
 * (`navigator.deviceMemory` 4 GB or less) get:
 *
 * - **the 1024 texture tier**: every texture a model brings is put on the card at 1024 px at most (a KTX2 map drops
 *   its sharper mip levels, a JPEG or PNG is drawn down once); the guns in your hands take their Medium copy on High;
 * - **only the match's own guns** loaded with the map (a desktop warms every gun the game has: about 200 MB);
 * - **a GPU memory budget**: once the card's textures pass it, textures loaded from then on step down to 512 px
 *   (calmly: nothing already drawn changes, nothing goes missing), and a lost context comes back at 512.
 *
 * Desktops are untouched. `?texcap=1024|512|off` forces the cap either way (tests, and trying a desktop at an iPad's).
 * Match code only (GameView): the menu's first load carries none of this.
 */

export type DeviceKind = 'ipad' | 'iphone' | 'small-memory' | 'desktop';

export interface DeviceInfo {
  userAgent: string;
  /** Touch points (an iPad's Safari says "Macintosh" in its user agent; only its touch points tell it from a Mac). */
  maxTouchPoints: number;
  /** `navigator.deviceMemory` (GB, Chromium only; rounded down to 0.25, 0.5, 1, 2, 4, 8), or undefined. */
  deviceMemory?: number;
  /** `?texcap=`: '1024', '512' or 'off'. */
  force?: string | null;
}

export interface DeviceBudget {
  kind: DeviceKind;
  /** Largest texture side put on the card (px), or null for no cap. */
  textureCap: number | null;
  /** The card's textures (MB, at their real size) past which new textures step down to STEP_DOWN_CAP; null: none. */
  gpuBudgetMB: number | null;
}

/** The tier small devices get, and the one they step down to past their budget. */
export const DEVICE_TEXTURE_CAP = 1024;
export const STEP_DOWN_CAP = 512;
/** GPU texture budgets (MB, render targets included): an iPad's Safari kept to well under its tab's limit; a phone's less. */
export const IPAD_BUDGET_MB = 900;
export const IPHONE_BUDGET_MB = 450;

export function deviceKind(d: DeviceInfo): DeviceKind {
  const ua = d.userAgent;
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && d.maxTouchPoints > 1)) return 'ipad';
  if (d.deviceMemory !== undefined && d.deviceMemory > 0 && d.deviceMemory <= 4) return 'small-memory';
  return 'desktop';
}

/** What this device gets. */
export function deviceBudget(d: DeviceInfo): DeviceBudget {
  const kind = deviceKind(d);
  const small = kind === 'iphone' || (kind === 'small-memory' && (d.deviceMemory ?? 4) <= 2);
  let budget: DeviceBudget = kind === 'desktop' ? { kind, textureCap: null, gpuBudgetMB: null } : { kind, textureCap: DEVICE_TEXTURE_CAP, gpuBudgetMB: small ? IPHONE_BUDGET_MB : IPAD_BUDGET_MB };
  if (d.force === 'off') budget = { kind, textureCap: null, gpuBudgetMB: null };
  else if (d.force === '1024' || d.force === '512') budget = { kind, textureCap: Number(d.force), gpuBudgetMB: budget.gpuBudgetMB ?? IPAD_BUDGET_MB };
  return budget;
}

/** The cap for textures loaded now: the device's, stepped down once the card's textures are past the budget. */
export function capFor(b: DeviceBudget, usedMB: number, steppedDown: boolean): number | null {
  if (b.textureCap === null) return null;
  if (steppedDown || (b.gpuBudgetMB !== null && usedMB > b.gpuBudgetMB)) return Math.min(b.textureCap, STEP_DOWN_CAP);
  return b.textureCap;
}

/** The copy of a gun held in your own hands (docs/ARSENAL.md, "Texture tiers"): High's 2048 px copy is Medium's 1024 under a cap. */
export function heldQuality(q: GraphicsQuality, cap: number | null): GraphicsQuality {
  return q === 'high' && cap !== null && cap < 2048 ? 'medium' : q;
}

/** How many of a mip chain's top levels to drop so its largest side is at most `cap` (the last level always stays). */
export function mipsToDrop(sizes: readonly { width: number; height: number }[], cap: number | null): number {
  if (cap === null || sizes.length < 2) return 0;
  let k = 0;
  while (k < sizes.length - 1 && Math.max(sizes[k]!.width, sizes[k]!.height) > cap) k++;
  return k;
}

/** The size an image is drawn down to under `cap` (its shape kept), or null when it fits. */
export function scaledSize(width: number, height: number, cap: number | null): { width: number; height: number } | null {
  if (cap === null || Math.max(width, height) <= cap) return null;
  const k = cap / Math.max(width, height);
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** Bytes a texel of the compressed formats the KTX2 transcoder picks (GL enums: ASTC 4x4, BC7, BC1/3, ETC1/2, PVRTC). */
const COMPRESSED_BPT: Readonly<Record<number, number>> = { 0x93b0: 1, 0x93d0: 1, 0x8e8c: 1, 0x8e8d: 1, 0x83f0: 0.5, 0x83f1: 0.5, 0x83f3: 1, 0x9274: 0.5, 0x9275: 0.5, 0x9278: 1, 0x9279: 1, 0x8d64: 0.5, 0x8c00: 0.5, 0x8c02: 0.5 };

/** A texture's bytes on the card: compressed formats at their own size, mip chains and cube faces counted. */
export function textureBytes(t: { width: number; height: number; depth?: number; format?: number; type?: number; generateMipMaps?: boolean; isCube?: boolean; is3D?: boolean; is2DArray?: boolean }): number {
  const texel = COMPRESSED_BPT[t.format ?? -1] ?? (t.type === 1 ? 16 : t.type === 2 ? 8 : 4);
  const layers = t.isCube ? 6 : t.is3D || t.is2DArray ? Math.max(1, t.depth ?? 1) : 1;
  return t.width * t.height * texel * layers * (t.generateMipMaps ? 4 / 3 : 1);
}

/**
 * High's screen-sized render targets (crash reports 2026-12-02: "Unable to create texture" from a MultiRenderTarget, an
 * iPad's Safari on High; it loaded to black, then assets vanished; Medium was fine). High adds over Medium a
 * post-process pipeline (half-float, 4x multisampled where WebGL2 has it, plus bloom) and ambient occlusion, whose
 * pre-pass draws the scene into three more screen-sized targets (colour, camera depth as 32-bit float, normals) at the
 * pipeline's sample count: on an iPad about 350 MB of render targets on top of the textures, past what its Safari
 * gives a tab, so the context was lost mid-load.
 *
 * A device with a GPU budget (iPads, iPhones, small-memory browsers) keeps High's render targets within
 * RENDER_TARGET_SHARE of it: no ambient occlusion (its pre-pass), and fewer samples if even the pipeline is past it.
 * A device without multiple draw buffers gets no ambient occlusion either. Desktops are as before.
 */
export const RENDER_TARGET_SHARE = 0.25;

export interface HighEffects {
  /** Ambient occlusion (SSAO2 and its pre-pass, a MultiRenderTarget). */
  ssao: boolean;
  /** The pipeline's multisampling (1: none, FXAA instead). */
  samples: number;
  /** The render targets' estimate (MB): the pipeline's, and the pre-pass's when ssao. */
  estimateMB: number;
}

/** Bytes a pixel of High's targets: the pipeline's half-float colour (8) and depth-stencil (4); the pre-pass's three attachments (8 + 16 + 8). */
const PIPELINE_BPP = 12;
const PREPASS_BPP = 32;

/** High's render targets (MB) for a drawing buffer of `pixels`: each multisampled target also has its resolved copy. */
export function highTargetsMB(pixels: number, samples: number, ssao: boolean): number {
  const copies = samples > 1 ? samples + 1 : 1;
  return (pixels * copies * (PIPELINE_BPP + (ssao ? PREPASS_BPP : 0))) / (1024 * 1024);
}

/**
 * What High draws on this device, for a drawing buffer of `pixels`.
 *
 * `supported`: the sample counts the card gives exactly for both of the pipeline's formats (half-float colour and
 * depth-stencil; supportedSamples). A driver rounds a count it doesn't have up to one it does: asked for 2 where only
 * 4 exists, it allocated 4 and the budget counted 2 (GPT audit DS02: 71 MiB estimated, 119 MiB made). So only a
 * supported count is chosen, the largest within the budget, else 1 (FXAA smooths the edges instead). Without the list
 * (WebGPU, tests), every count up to the card's most counts as supported, as before.
 */
export function highEffects(b: DeviceBudget, gl: { pixels: number; maxSamples: number; drawBuffers: boolean; webgl2: boolean; webgpu: boolean; supported?: readonly number[] }): HighEffects {
  const most = gl.webgpu ? 4 : gl.webgl2 ? Math.max(1, Math.min(4, gl.maxSamples || 4)) : 1;
  let ssao = !gl.webgpu && gl.drawBuffers;
  const room = b.gpuBudgetMB !== null ? b.gpuBudgetMB * RENDER_TARGET_SHARE : Infinity;
  if (b.gpuBudgetMB !== null) ssao = false;
  const counts = gl.supported ? [...gl.supported].filter((n) => n > 1 && n <= most) : [...new Set([most, 2])].filter((n) => n > 1 && n <= most);
  counts.sort((x, y) => y - x);
  let samples = 1;
  for (const n of counts) {
    if (highTargetsMB(gl.pixels, n, ssao) <= room) {
      samples = n;
      break;
    }
  }
  return { ssao, samples, estimateMB: Math.round(highTargetsMB(gl.pixels, samples, ssao)) };
}

/**
 * The multisample counts this WebGL2 card gives exactly for both of High's pipeline formats (RGBA16F colour and
 * DEPTH24_STENCIL8): each count it lists, tried on a 1×1 renderbuffer and read back (RENDERBUFFER_SAMPLES), kept only
 * when both formats got that count. Null where it can't be asked (WebGL1, WebGPU).
 */
export function supportedSamples(gl: WebGL2RenderingContext | null | undefined): number[] | null {
  if (!gl || typeof (gl as { getInternalformatParameter?: unknown }).getInternalformatParameter !== 'function') return null;
  const formats = [gl.RGBA16F, gl.DEPTH24_STENCIL8];
  const exact = (format: number, n: number): boolean => {
    const rb = gl.createRenderbuffer();
    if (!rb) return false;
    const was = gl.getParameter(gl.RENDERBUFFER_BINDING) as WebGLRenderbuffer | null;
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, format, 1, 1);
    const got = gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_SAMPLES) as number;
    gl.bindRenderbuffer(gl.RENDERBUFFER, was);
    gl.deleteRenderbuffer(rb);
    return got === n;
  };
  let common: number[] | null = null;
  for (const f of formats) {
    const listed = [...((gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES) as Int32Array | null) ?? [])];
    common = common ? common.filter((n) => listed.includes(n)) : listed;
  }
  return (common ?? []).filter((n) => formats.every((f) => exact(f, n)));
}

/**
 * An error from making a render target or texture on the card: WebGL's createTexture/createFramebuffer handing back
 * nothing (a lost context, out of memory: Babylon's "Unable to create texture"), or a framebuffer it won't complete.
 */
export function isRenderTargetFailure(e: unknown): boolean {
  const m = e instanceof Error ? e.message : String(e);
  return /Unable to create (?:texture|render ?buffer|(?:multi sampled )?framebuffer)|framebuffer is not complete|FRAMEBUFFER_INCOMPLETE/i.test(m);
}

// ---------------------------------------------------------------- the engine's side

interface CapState {
  budget: DeviceBudget;
  steppedDown: boolean;
  usedMB: number;
  /** Textures drawn down (JPEG/PNG) or cut to smaller mips (KTX2), for the report. */
  capped: number;
}

let state: CapState | null = null;

function info(): DeviceInfo {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & { deviceMemory?: number };
  const force = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('texcap') : null;
  return { userAgent: nav.userAgent ?? '', maxTouchPoints: nav.maxTouchPoints ?? 0, deviceMemory: nav.deviceMemory, force };
}

/** The cap now (null: none). */
export function currentCap(): number | null {
  return state ? capFor(state.budget, state.usedMB, state.steppedDown) : null;
}

/** The device's own budget (the cap it starts at), installing nothing. */
export function thisDevice(): DeviceBudget {
  return state?.budget ?? deviceBudget(info());
}

type Prepare = (texture: InternalTexture, extension: string, scene: unknown, img: { width: number; height: number }, ...rest: unknown[]) => void;
type Ktx2Data = { mipmaps: { width: number; height: number; data: unknown }[] };

/**
 * Put the cap on the engine (once; a desktop installs nothing): images a texture is made from are drawn down to the
 * cap before they go to the card, a KTX2 map skips the mip levels over it. Then once a couple of seconds, the card's
 * textures are added up against the budget.
 */
export function installDeviceBudget(engine: AbstractEngine): void {
  const budget = deviceBudget(info());
  (globalThis as { __deviceBudget?: unknown }).__deviceBudget = () => ({ ...budget, cap: currentCap(), usedMB: state?.usedMB ?? 0, steppedDown: state?.steppedDown ?? false, capped: state?.capped ?? 0 });
  if (budget.textureCap === null || state) return;
  const s: CapState = (state = { budget, steppedDown: false, usedMB: 0, capped: 0 });
  const e = engine as unknown as { _prepareWebGLTexture?: Prepare };
  const prepare = e._prepareWebGLTexture;
  // (WebGPU has no such step: there the KTX2 side alone applies.)
  if (typeof prepare === 'function') {
    e._prepareWebGLTexture = function (this: unknown, texture, extension, scene, img, ...rest) {
      const to = img && typeof img.width === 'number' ? scaledSize(img.width, img.height, currentCap()) : null;
      if (to && typeof document !== 'undefined') {
        const c = document.createElement('canvas');
        c.width = to.width;
        c.height = to.height;
        const g = c.getContext('2d');
        if (g) {
          g.imageSmoothingQuality = 'high';
          g.drawImage(img as CanvasImageSource, 0, 0, to.width, to.height);
          s.capped++;
          return prepare.call(this, texture, extension, scene, c, ...rest);
        }
      }
      return prepare.call(this, texture, extension, scene, img, ...rest);
    };
  }
  const proto = KhronosTextureContainer2.prototype as unknown as { _createTexture: (data: Ktx2Data, ...rest: unknown[]) => void };
  const create = proto._createTexture;
  proto._createTexture = function (this: unknown, data, ...rest) {
    const k = mipsToDrop(data.mipmaps, currentCap());
    if (k > 0) {
      data.mipmaps = data.mipmaps.slice(k);
      s.capped++;
    }
    return create.call(this, data, ...rest);
  };
  const tally = () => {
    let bytes = 0;
    for (const t of engine.getLoadedTexturesCache()) bytes += textureBytes(t);
    s.usedMB = Math.round(bytes / 104857.6) / 10;
    if (!s.steppedDown && budget.gpuBudgetMB !== null && s.usedMB > budget.gpuBudgetMB) {
      s.steppedDown = true;
      console.info(`textures past this device's budget (${s.usedMB} of ${budget.gpuBudgetMB} MB): new ones load at ${STEP_DOWN_CAP} px`);
    }
  };
  setInterval(tally, 2000);
  // A lost context (out of video memory, most likely) comes back lighter.
  engine.onContextLostObservable.add(() => (s.steppedDown = true));
}
