import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import '@babylonjs/core/Shaders/ShadersInclude/lightsFragmentFunctions';
import '@babylonjs/core/Shaders/ShadersInclude/pbrClusteredLightingFunctions';
import '@babylonjs/core/Shaders/lightProxy.vertex';
import type { ShadowLight } from '@babylonjs/core/Lights/shadowLight';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { isTouchDevice } from '../touchDevice.ts';
import { perfOn } from './perfSwitches.ts';

/**
 * Map lights' tile mask, sized to the map (docs/MOBILE_AUDIT.md, "Dark blocks on lit walls", proposal 1).
 *
 * Babylon's clustered lights mark which lamps reach each of 64 × 64 screen tiles by adding one bit per lamp
 * (1, 2, 4 … 128) into a float render target, eight lamps to a layer on phones, the layers stacked in one texture
 * (64 tiles tall each). Some phone GPUs report a 32-bit float target and make a less precise one (Babylon's own note
 * names Samsung Galaxy): the sums lose bits and whole screen tiles drop a lamp, a dark block square to the screen on
 * a lit wall.
 *
 * Phones get fewer lamps to a layer (PHONE_LAMPS_PER_LAYER, 4): a tile's sum is then at most 15, exact in any float
 * target down to the 10-bit floats (8 lamps' 255 needs 8 bits of mantissa, more than an 11- or 10-bit float has).
 * One lamp to a layer would be exact even in an 8-bit target, but a pixel reads a layer for every lamp near its depth:
 * on Flatpack Depot's 138 lamps that was 4-10 times the frame time of 8 to a layer in a software renderer, so it's only
 * `?lampbatch=1` (to try on the owner's phone; `?lampbatch=8` is Babylon's own).
 *
 * More layers stack a taller mask (tiles × layers): one lamp a layer on Flatpack Depot at 64 tiles was 8,832 texels,
 * past the texture limit (often 4,096 on phones), and every lamp went out (the first try, reverted). So the mask gets
 * fewer rows of tiles where it must, to fit the device's limit (a tile a little taller, still exact); only past
 * MIN_TILES rows do more lamps share a layer, as few as fit. Desktops keep Babylon's batches (their masks only ever
 * shrink to fit, which none of our maps needs). Phones on Low draw no lamp light at all (dropLamps).
 */
export const MASK_TILES = 64;
/** The fewest rows of tiles a mask gets before more lamps share a layer. */
export const MIN_TILES = 8;
/** Lamps to a mask layer on a phone (see above). */
export const PHONE_LAMPS_PER_LAYER = 4;

export interface LightMaskPlan {
  /** Lamps to a layer of the mask (Babylon's batch). */
  perLayer: number;
  /** Rows of screen tiles (Babylon's verticalTiles). */
  verticalTiles: number;
}

/**
 * How the mask is laid out for `lamps` lamps on a device whose largest render texture is `maxTexture` texels a side.
 * `babylonBatch`: the lamps to a layer Babylon picks (0: no clustered lights); `phoneLayer`: the fewest lamps to a
 * layer wanted (phones; 0 keeps Babylon's).
 */
export function lightMaskPlan(lamps: number, maxTexture: number, babylonBatch: number, phoneLayer: number): LightMaskPlan {
  if (babylonBatch <= 0) return { perLayer: 0, verticalTiles: MASK_TILES };
  const n = Math.max(1, lamps);
  let perLayer = babylonBatch;
  if (phoneLayer > 0) {
    perLayer = Math.min(phoneLayer, babylonBatch);
    while (perLayer < babylonBatch && Math.ceil(n / perLayer) * MIN_TILES > maxTexture) perLayer++;
  }
  return { perLayer, verticalTiles: maskRows(n, perLayer, maxTexture) };
}

/** Rows of tiles for `lamps` lamps at `perLayer` to a layer, within `maxTexture` (at most MASK_TILES, at least 1). */
export function maskRows(lamps: number, perLayer: number, maxTexture: number): number {
  const layers = Math.max(1, Math.ceil(Math.max(1, lamps) / Math.max(1, perLayer)));
  return Math.max(1, Math.min(MASK_TILES, Math.floor(maxTexture / layers)));
}

type BatchEngine = { isWebGPU?: boolean; version?: number; hostInformation?: { isMobile?: boolean }; getCaps(): { maxTextureSize?: number; maxRenderTextureSize?: number } };
type BatchSizer = { _GetEngineBatchSize(engine: BatchEngine): number };

/** A phone or tablet drawing with WebGL 2 (its mask is the float target; WebGPU writes it with exact integer atomics). */
export function phoneMask(scene: Scene): boolean {
  const engine = scene.getEngine() as unknown as BatchEngine;
  return !engine.isWebGPU && (engine.version ?? 1) > 1 && (!!engine.hostInformation?.isMobile || isTouchDevice());
}

const param = (k: string) => (typeof window !== 'undefined' ? new URLSearchParams(window.location?.search ?? '').get(k) : null);

/**
 * Phones on Low graphics draw no lamp light at all (the fixtures glow; indoorFill.ts lights rooms brighter instead):
 * no mask that can lose a lamp, and half the frame time of Babylon's lamps in a software renderer. Medium and High
 * keep the lamps (4 to a layer). `?lamps=1` (or any `?lampbatch=`) keeps them on Low, to compare on the owner's phone.
 */
export function dropLamps(scene: Scene, quality: string, lamps: number): boolean {
  return lamps > 0 && quality === 'low' && phoneMask(scene) && param('lamps') !== '1' && !param('lampbatch');
}

/** Lamps to a layer wanted on this device: PHONE_LAMPS_PER_LAYER on a phone, `?lampbatch=N` to try another, 0: Babylon's. */
export function phoneLayer(scene: Scene): number {
  const forced = Number(param('lampbatch'));
  if (forced >= 1 && forced <= 32) return Math.floor(forced);
  return phoneMask(scene) ? PHONE_LAMPS_PER_LAYER : 0;
}

/** A clustered container for a map of `lamps` lamps, laid out by lightMaskPlan (null: no clustered lights here). */
export function makeLightContainer(scene: Scene, lamps: number): { container: ClusteredLightContainer; plan: LightMaskPlan; maxTexture: number } | null {
  const sizer = ClusteredLightContainer as unknown as BatchSizer;
  const engine = scene.getEngine() as unknown as BatchEngine;
  const babylon = sizer._GetEngineBatchSize.bind(sizer);
  const batch = babylon(engine);
  const caps = engine.getCaps();
  const maxTexture = Math.min(caps.maxTextureSize || 4096, caps.maxRenderTextureSize || caps.maxTextureSize || 4096);
  const plan = lightMaskPlan(lamps, maxTexture, batch, phoneLayer(scene));
  lampsPerView(ShaderStore.IncludesShadersStore);
  exactLampBounds(ShaderStore.ShadersStore);
  sizer._GetEngineBatchSize = (e) => {
    const size = babylon(e);
    return size > 0 && plan.perLayer > 0 ? Math.min(size, plan.perLayer) : size;
  };
  let c: ClusteredLightContainer;
  try {
    c = new ClusteredLightContainer('map_lights', [], scene);
  } finally {
    sizer._GetEngineBatchSize = babylon;
  }
  if (!c.isSupported) {
    c.dispose();
    return null;
  }
  c.verticalTiles = plan.verticalTiles;
  if (perfOn('lightready')) readyOncePerRender(c, scene);
  return { container: c, plan, maxTexture };
}

/**
 * Babylon asks every lit material, for every mesh it draws, whether the container is ready, and the container answers by
 * checking its light proxy mesh in full (its material, every shadow generator of every light) each time: about 3 % of a
 * 63-player St. Jasper's frame on the owner's M1 (docs/PERF_DRAWS_2026-11-23.md). Once it has said yes, the answer holds
 * for the rest of that render (Babylon's render id: each frame and each render target pass has its own); the first ask
 * of every render still does the full check, so nothing it would catch (a light added, the batches grown) is missed.
 */
export function readyOncePerRender(c: ClusteredLightContainer, scene: Scene): void {
  const inner = c as unknown as { _isReady: () => boolean };
  const full = inner._isReady.bind(c);
  let readyAt = -1;
  inner._isReady = () => {
    const id = scene.getRenderId();
    if (readyAt === id) return true;
    const ok = full();
    readyAt = ok ? id : -1;
    return ok;
  };
}

/** What Babylon notes on a node whose place was set since its matrix was last worked out. */
interface Placed {
  _isDirty: boolean;
  _position: { _isDirty: boolean };
  _rotation: { _isDirty: boolean };
  _scaling: { _isDirty: boolean };
}

/**
 * A map lamp hangs where it was put for the whole match, but the container asks each lamp for its place in the world twice in
 * every picture, each time through its fixture's matrix: two thirds of what sorting St. Jasper's 225 lamps costs. Now its
 * place is worked out once, and again only after its fixture was moved.
 */
export function hangStill(light: ShadowLight): void {
  const fixture = light.parent as TransformNode | null;
  if (!fixture) return;
  const set = fixture as unknown as Placed;
  const workOut = light.computeTransformedInformation.bind(light);
  let known = false;
  light.computeTransformedInformation = () => {
    if (known && light.parent === fixture && !fixture.parent && !fixture.rotationQuaternion && !set._isDirty && !set._position._isDirty && !set._rotation._isDirty && !set._scaling._isDirty) return true;
    return (known = workOut());
  };
}

/**
 * Split screen (docs/SPLIT_SCREEN.md, "Lamps in a split view"): Babylon finds a pixel's tile of the lamp mask from where
 * it sits on the whole canvas (gl_FragCoord × tiles / the canvas size), but the mask is drawn for one camera's view. In
 * a view that doesn't start at the canvas's corner (the top half on WebGL, whose rows count up from the bottom), pixels
 * read the wrong rows: lamps light the wrong rectangles of the walls, and the rectangles slide as the player looks up
 * and down (the owner's St. Jasper's dorm pictures, 2026-12-13).
 *
 * So, on WebGL 2, the lamps' tile scale comes from the viewport being drawn (the engine's own record of it: a view
 * drawn straight to the canvas has its offset there, one drawn into its own effect texture none), and the view's
 * corner, in tiles, rides in the uniform's fourth slot (the mask's layer count, which the GLSL lamp functions don't
 * read), packed as x × 4096 + y; both GLSL lamp functions take it off the tile. A single full-screen view sends 0 there (always: lampViewRect)
 * and lights exactly as before. WebGPU (opt-in, `?renderer=webgpu`) reads that slot and is left as Babylon has it.
 *
 * And the mask itself is drawn over its whole texture for every camera (`ignoreCameraViewport`, as Babylon's own depth
 * renderer does): it kept the camera's viewport, so the top view's mask went into the top half of the texture, whose
 * lamp layers are stacked one above the other, and the lamps read the wrong layers there (hard-edged lit and dark
 * blocks). A full-screen camera's viewport is the whole texture anyway.
 */
const TILE_FROM = 'ivec2 tilePosition=ivec2(gl_FragCoord.xy*lightData.xy);';
const TILE_TO = 'ivec2 tilePosition=ivec2(gl_FragCoord.xy*lightData.xy-vec2(floor(lightData.w/4096.),lightData.w-floor(lightData.w/4096.)*4096.));';
/** The GLSL includes holding Babylon's clustered lamp functions (Standard and PBR materials). */
export const LAMP_INCLUDES = ['lightsFragmentFunctions', 'pbrClusteredLightingFunctions'] as const;

/** The view's corner in tiles, packed for the shader (x × 4096 + y; whole tiles, as the seats' halves are). */
export function packTileCorner(x: number, y: number, hscale: number, vscale: number): number {
  return Math.round(x * hscale) * 4096 + Math.round(y * vscale);
}

/** `source` with the tile lookup taking the view's corner off (unchanged if it holds no lookup, or already has). */
export function viewTileShader(source: string): string {
  return source.split(TILE_FROM).join(TILE_TO);
}

type LampMask = { ignoreCameraViewport: boolean };
/** Babylon's mask maker, wrapped so the mask it hands back is drawn over its whole texture for any camera (above). */
export function wholeTextureMask<M extends LampMask>(update: (this: unknown, camera?: unknown) => M | null): (this: unknown, camera?: unknown) => M | null {
  return function (this: unknown, camera?: unknown) {
    const mask = update.call(this, camera);
    if (mask) mask.ignoreCameraViewport = true;
    return mask;
  };
}

type TileContainer = {
  _horizontalTiles: number;
  _verticalTiles: number;
  _tileMaskBatches: number;
  _sliceScale: number;
  _sliceBias: number;
  _sliceRanges: Float32Array | number[];
  _uniformBuffer: { updateFloat4(n: string, x: number, y: number, z: number, w: number, s: string): void; updateFloat2(n: string, x: number, y: number, s: string): void; updateFloatArray(n: string, a: Float32Array | number[], s: string): void };
  _lastBoundLightIndex: string;
  _scene?: { activeCamera?: { viewport?: CameraViewport } | null };
  getEngine(): { isWebGPU?: boolean; _viewportCached?: ViewRect; _currentRenderTarget?: { width: number; height: number } | null; getRenderWidth(): number; getRenderHeight(): number };
};

type ViewRect = { x: number; y: number; z: number; w: number };
type CameraViewport = { x: number; y: number; width: number; height: number };

/**
 * The rectangle (pixels: corner x, y, width z, height w) the lamps are being bound for. The engine's record of the
 * viewport when it holds one. It doesn't always: Babylon wipes it (0, 0, 0, 0) and the first draws of a frame can bind
 * the lamps before a viewport is set again (every bind of a full-screen frame in the hallway pictures, 2026-12-14).
 * Then the render target being drawn (a view drawn into its own effect texture fills it), else the camera's viewport on
 * the canvas. Never Babylon's own fallback: it put the mask's layer count where the corner goes, and the patched
 * lookup took it for one, moving every tile 8 rows down; the bottom 8 rows of the view (a ninth of the screen) read
 * past the mask and lost every lamp, the dark band along the bottom of the view (the owner's pictures, 2026-12-14).
 */
export function lampViewRect(vp: ViewRect | undefined, target: { width: number; height: number } | null | undefined, camera: CameraViewport | undefined, width: number, height: number): ViewRect {
  if (vp && vp.z > 0 && vp.w > 0) return vp;
  if (target && target.width > 0 && target.height > 0) return { x: 0, y: 0, z: target.width, w: target.height };
  const c = camera ?? { x: 0, y: 0, width: 1, height: 1 };
  return { x: c.x * width, y: c.y * height, z: Math.max(1, c.width * width), w: Math.max(1, c.height * height) };
}

let viewTilesOn = false;
/**
 * Make clustered lamps light each split-screen view in its own place (above). Once; every container after it. `store`:
 * the shader includes (Babylon's ShaderStore.IncludesShadersStore), already holding the lamp functions.
 */
export function lampsPerView(store: Record<string, string>): void {
  if (viewTilesOn) return;
  viewTilesOn = true;
  for (const name of LAMP_INCLUDES) if (store[name]) store[name] = viewTileShader(store[name]);
  const proto = ClusteredLightContainer.prototype as unknown as { transferToEffect(effect: unknown, index: string): unknown; _updateBatches(this: unknown, camera?: unknown): LampMask | null };
  proto._updateBatches = wholeTextureMask(proto._updateBatches);
  const babylon = proto.transferToEffect;
  proto.transferToEffect = function (this: TileContainer, effect: unknown, index: string) {
    const engine = this.getEngine();
    if (engine.isWebGPU) return babylon.call(this, effect, index);
    const cam = this._scene?.activeCamera?.viewport;
    const vp = lampViewRect(engine._viewportCached, engine._currentRenderTarget, cam, engine.getRenderWidth(), engine.getRenderHeight());
    const hscale = this._horizontalTiles / vp.z;
    const vscale = this._verticalTiles / vp.w;
    const ub = this._uniformBuffer;
    ub.updateFloat4('vLightData', hscale, vscale, this._verticalTiles, packTileCorner(vp.x, vp.y, hscale, vscale), index);
    ub.updateFloat2('vSliceData', this._sliceScale, this._sliceBias, index);
    ub.updateFloatArray('vSliceRanges', this._sliceRanges, index);
    this._lastBoundLightIndex = index;
    return this;
  };
}

/**
 * The dark band (the owner's hallway and split-screen pictures, 2026-12-14): the floor nearest the player, along the
 * bottom of the view, went dark, and the ceiling along the top when looking up; the band moved and changed as the view
 * pitched. Babylon's mask finds each lamp's rectangle of screen tiles from the two lines through the camera that touch
 * its sphere of reach, one pair across and one pair up and down (the light proxy's vertex shader). That holds while the
 * sphere is all in front of the camera. A lamp behind and above the player, the camera just outside its reach, still
 * lights the floor at the player's feet, but its touching lines point behind the camera, and the rectangle Babylon
 * makes from them is the wrong strip of the screen (often in the middle): the edge of the view, where the lamp's light
 * really falls, never reads that lamp. Corridors, with lamps every few metres overhead, meet that all the time.
 *
 * So each lamp's span on each axis is the exact one: the touching points that lie in front of the camera, and, when the
 * sphere reaches behind the camera, where it crosses the plane just in front of the camera (that side of the span
 * runs off the screen's edge). A camera inside the sphere's circle still takes the whole screen, as Babylon does.
 * `lampSpan` is the same sum in TypeScript, for the unit test (test/lampBounds.test.ts).
 */
const LAMP_NEAR = 1e-3;

/**
 * A lamp's span on one screen axis, as the shader finds it: `a` its view position on that axis, `depth` its distance
 * ahead of the camera (negative: behind), `r` its reach, `ndc(a, depth)` the screen position (-1 to 1) of a point at
 * depth > 0. [lo, hi] within -1 to 1; [2, 2] when none of it is in front of the camera.
 */
export function lampSpan(a: number, depth: number, r: number, ndc: (a: number, depth: number) => number): [number, number] {
  const d2 = a * a + depth * depth;
  if (d2 <= (r * r) / 0.99) return [-1, 1];
  let lo = 2;
  let hi = -2;
  const take = (pa: number, pz: number) => {
    const v = Math.max(-1, Math.min(1, ndc(pa, pz)));
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  };
  const t = Math.sqrt(d2 - r * r);
  for (const s of [-1, 1]) {
    const ta = (t * (a * t - s * depth * r)) / d2;
    const tz = (t * (s * a * r + depth * t)) / d2;
    if (tz > LAMP_NEAR) take(ta, tz);
  }
  const h = r * r - (LAMP_NEAR - depth) * (LAMP_NEAR - depth);
  if (h > 0) {
    const q = Math.sqrt(h);
    take(a - q, LAMP_NEAR);
    take(a + q, LAMP_NEAR);
  }
  return hi >= lo ? [lo, hi] : [2, 2];
}

/** The light proxy's span functions (lampSpan above, in GLSL). */
const LAMP_SPAN_GLSL =
  'float lampNdc(float a,float depth,int axis){\n' +
  '#ifdef RIGHT_HANDED\nfloat zv=-depth;\n#else\nfloat zv=depth;\n#endif\n' +
  'vec4 p=projection*(axis==0?vec4(a,0.,zv,1.):vec4(0.,a,zv,1.));' +
  'return clamp((axis==0?p.x:p.y)/max(p.w,1e-6),-1.,1.);}' +
  'vec2 lampSpan(float a,float depth,float r,int axis){' +
  'float d2=a*a+depth*depth;if(d2<=r*r/0.99){return vec2(-1.,1.);}' +
  'float lo=2.,hi=-2.;float t=sqrt(d2-r*r);' +
  'for(int k=0;k<2;k++){float s=k==0?-1.:1.;float ta=t*(a*t-s*depth*r)/d2;float tz=t*(s*a*r+depth*t)/d2;' +
  `if(tz>${LAMP_NEAR.toExponential()}){float v=lampNdc(ta,tz,axis);lo=min(lo,v);hi=max(hi,v);}}` +
  `float h=r*r-(${LAMP_NEAR.toExponential()}-depth)*(${LAMP_NEAR.toExponential()}-depth);` +
  `if(h>0.){float q=sqrt(h);float v0=lampNdc(a-q,${LAMP_NEAR.toExponential()},axis);float v1=lampNdc(a+q,${LAMP_NEAR.toExponential()},axis);` +
  'lo=min(lo,min(v0,v1));hi=max(hi,max(v0,v1));}' +
  'return hi>=lo?vec2(lo,hi):vec2(2.);}\n';

const PROXY_SHADER = 'lightProxyVertexShader';
const PROXY_FROM = 'vec4 viewPositionSq=';
const PROXY_UNTIL = 'projPosition=mix(position.xy,projPosition,greaterThan(cosSq,vec2(0.01)));';
const PROXY_TO =
  'float lampDepth=viewPosition.z;\n#ifdef RIGHT_HANDED\nlampDepth=-lampDepth;\n#endif\n' +
  'vec2 spanX=lampSpan(viewPosition.x,lampDepth,range,0);vec2 spanY=lampSpan(viewPosition.y,lampDepth,range,1);' +
  'vec2 projPosition=mix(vec2(spanX.x,spanY.x),vec2(spanX.y,spanY.y),greaterThan(position.xy,vec2(0)));';

/** Babylon's light proxy vertex shader with the exact spans (unchanged if it isn't the source this was written for). */
export function lampProxyShader(source: string): string {
  const from = source.indexOf(PROXY_FROM);
  const until = source.indexOf(PROXY_UNTIL);
  const main = source.indexOf('void main(void)');
  if (from < 0 || until < from || main < 0 || main > from || source.includes('lampSpan(')) return source;
  const body = source.slice(0, from) + PROXY_TO + source.slice(until + PROXY_UNTIL.length);
  return body.slice(0, main) + LAMP_SPAN_GLSL + body.slice(main);
}

/** Give every lamp mask the exact spans (above). Once; `store`: Babylon's ShaderStore.ShadersStore. */
export function exactLampBounds(store: Record<string, string>): void {
  if (store[PROXY_SHADER]) store[PROXY_SHADER] = lampProxyShader(store[PROXY_SHADER]);
}
