import type { Scene } from '@babylonjs/core/scene';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { KhronosTextureContainer2 } from '@babylonjs/core/Misc/khronosTextureContainer2';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial';
import { uploadSpread } from '../game/charWarmup.ts';
import { currentCap, noteDeviceCapped } from '../game/deviceBudget.ts';
import { perfOn } from '../game/perfSwitches.ts';
import { Ktx2Gate, RestoreList, isHeldGunMap, ktx2Trim, uploadOther, type OtherUpload } from './ktx2Uploads.ts';

/**
 * Characters' textures by distance (Performance round 5, docs/perf/2026-12-03-perf-round5.md). A Meshy character's
 * base colour is a 2048 px KTX2 map; in a big match every look in it kept that map on the card, though a body more
 * than a few metres off never samples its sharpest level. So in a match:
 *
 * - **Every character map over 1024 px comes in at 1024** (its sharpest mip level dropped before it goes to the card:
 *   the same file's next level, so nothing else about it changes). A first visit transcodes and uploads a quarter.
 * - **Your own body and the bodies near you are sharpened**: the 2048 map is read again from the file (the browser's
 *   cache) and put on that body's own copy of the material; a body that goes far again gets the 1024 map back, and a
 *   sharp map nobody uses is freed a little later.
 * - **The swap never shows.** Both maps are the same picture: past SAME_MIPS metres (scaled by the view's zoom and the
 *   picture's height) a body
 *   is drawn from the levels both share, so a swap there changes no pixel. Nearer than that a swap waits until the
 *   body is out of view or about to be drawn for the first time. No fade is needed and nothing flickers (Reduce flashing).
 *
 * Devices under the memory cap (deviceBudget.ts: iPads, iPhones, small-memory browsers) stay at 1024 throughout.
 * `?perfoff=chartex` turns it off (every map at its full size, as before).
 */

/** Character maps come in at most this big in a match. */
export const CHARACTER_TEXTURE_FAR = 1024;
/** A body nearer than this (m, at the game's own zoom) is sharpened… */
export const SHARP_IN = 12;
/** …and keeps it until it is further than this. */
export const SHARP_OUT = 20;
/**
 * Past this (m, on a picture 1440 pixels tall) a body's map is sampled only from the levels the 1024 and 2048 copies
 * share, so a swap there changes nothing on screen. Measured (tools/perf/chartex-check.mjs, 2560 x 1440): a swap changed
 * 999 pixels of the body at 2.5 m, 1 pixel (by 3 levels) at 4 m, none from 5.5 m. A taller picture reads the sharp level
 * further off, in proportion (sameMips).
 */
export const SAME_MIPS = 6.5;
/** The picture height SAME_MIPS was measured at. */
export const SAME_MIPS_HEIGHT = 1440;

/** Where swaps stop showing on a picture `renderHeight` pixels tall (m). */
export function sameMips(renderHeight: number): number {
  return SAME_MIPS * Math.max(1, renderHeight / SAME_MIPS_HEIGHT);
}
/** A sharp copy made ahead (your own body's, with the warm-up) is kept this long (ms) before a body need use it. */
export const PREPARED_KEEP_MS = 90_000;
/** At most this many looks sharp at once (the nearest bodies first; your own always). */
export const MAX_SHARP = 8;
/** A sharp map no body uses is kept this long (ms) before it is freed (a body walking back in finds it ready). */
export const SHARP_LINGER_MS = 15000;

/** Whether a map of this size (its sharpest level) is brought down for distance. */
export function capsLevel(width: number, height: number): boolean {
  return Math.max(width, height) > CHARACTER_TEXTURE_FAR;
}

/** How many of a map's levels to drop so it is at most `cap` (CHARACTER_TEXTURE_FAR by default). */
export function levelsToDrop(sizes: readonly { width: number; height: number }[], cap = CHARACTER_TEXTURE_FAR): number {
  let k = 0;
  while (k < sizes.length - 1 && Math.max(sizes[k]!.width, sizes[k]!.height) > cap) k++;
  return k;
}

/**
 * Whether a body wants its sharp maps: your own always; others within SHARP_IN (at the view's zoom), kept to SHARP_OUT
 * once sharp.
 */
export function wantsSharp(effectiveDistance: number, own: boolean, sharpNow: boolean, same = SAME_MIPS): boolean {
  if (own) return true;
  // Sharpened a few metres before the sharp level starts to show (on a very tall picture, further out).
  const into = Math.max(SHARP_IN, same + 4);
  return effectiveDistance < (sharpNow ? into + (SHARP_OUT - SHARP_IN) : into);
}

/** Whether a swap on this body would show: it is drawn now, near enough to read the sharpest level, and not new. */
export function swapShows(effectiveDistance: number, drawn: boolean, fresh: boolean, same = SAME_MIPS): boolean {
  return drawn && !fresh && effectiveDistance < same;
}

/**
 * A KTX2 file without its `k` sharpest levels: the same file's smaller levels, so the transcoder (a worker) never
 * decodes a level the card will not get (in a match a character's 2048 colour map went through the transcoder whole,
 * three quarters of its work, and its top level was then dropped). The level data stays where it is (the file's
 * offsets are absolute); the header's size and level count, the level index and, for Basis-LZ (ETC1S), the global
 * data's image descriptions are rewritten. Null when it can't be done safely (not KTX2, too few levels, a layout this
 * doesn't know): the caller then sends the file as it is.
 */
export function dropKtx2Levels(file: Uint8Array, k: number): Uint8Array | null {
  if (k <= 0) return null;
  const KTX2_ID = [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a];
  if (file.byteLength < 80 || KTX2_ID.some((b, i) => file[i] !== b)) return null;
  const out = file.slice();
  const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);
  const width = dv.getUint32(20, true);
  const height = dv.getUint32(24, true);
  const depth = dv.getUint32(28, true);
  const layers = Math.max(1, dv.getUint32(32, true));
  const faces = dv.getUint32(36, true);
  const levels = dv.getUint32(40, true);
  const scheme = dv.getUint32(44, true);
  if (depth > 1 || faces < 1 || levels <= k || 80 + levels * 24 > out.byteLength || scheme > 2) return null;
  dv.setUint32(20, Math.max(1, width >> k), true);
  dv.setUint32(24, Math.max(1, height >> k), true);
  dv.setUint32(40, levels - k, true);
  // The level index: entries k.. move to the front.
  out.copyWithin(80, 80 + k * 24, 80 + levels * 24);
  if (scheme === 1) {
    // Basis-LZ: the global data's image descriptions, one per level × layer × face, level 0 first.
    const sgdAt = Number(dv.getBigUint64(64, true));
    const sgdLen = Number(dv.getBigUint64(72, true));
    const per = layers * faces;
    const head = 20;
    const descs = levels * per * 20;
    if (sgdAt + sgdLen > out.byteLength || sgdLen < head + descs) return null;
    const drop = k * per * 20;
    out.copyWithin(sgdAt + head, sgdAt + head + drop, sgdAt + sgdLen);
    dv.setBigUint64(72, BigInt(sgdLen - drop), true);
  }
  return out;
}

/** The glTF loader names an embedded image `data:<root><file>#image<n>`: the file and the image's index. */
export function imageSource(url: string): { file: string; image: number } | null {
  const m = /^data:(.*)#image(\d+)$/.exec(url);
  if (!m || !/\/characters\/[^/]+\.glb/.test(m[1]!)) return null;
  return { file: m[1]!, image: Number(m[2]) };
}

/** Where an image lies in a GLB file (its first and past its last byte), from the file's list (`json`); null: not there, or not a KTX2. */
function imagePlace(list: Uint8Array, image: number): readonly [number, number] | null {
  const json = JSON.parse(new TextDecoder().decode(list)) as { images?: { bufferView?: number; mimeType?: string }[]; bufferViews?: { byteOffset?: number; byteLength: number }[] };
  const img = json.images?.[image];
  if (!img || img.bufferView === undefined || img.mimeType !== 'image/ktx2') return null;
  const view = json.bufferViews?.[img.bufferView];
  if (!view) return null;
  const at = 20 + list.byteLength + 8 + (view.byteOffset ?? 0);
  return [at, at + view.byteLength];
}

/** An image's bytes in a GLB file (null: not there, or not a KTX2). */
export function glbImage(buf: ArrayBuffer, image: number): Uint8Array | null {
  const dv = new DataView(buf);
  if (buf.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) return null;
  const place = imagePlace(new Uint8Array(buf, 20, dv.getUint32(12, true)), image);
  return place && new Uint8Array(buf.slice(place[0], place[1]));
}

/**
 * The same from a file the browser holds (a Blob): only the picture's own bytes come into the page. A character's file is
 * 2 to 3 MB and the picture a third of it; read whole for every picture, a crowded fight threw away some 2 MB a second,
 * and enough of that brings on the browser's full memory clean-up, one long picture (docs/perf/2026-12-28-stj-peaks).
 * `places` remembers where each file's (`name`) pictures lie: two numbers a picture, kept with the match.
 */
export async function glbImageOf(file: Blob, image: number, name: string, places: Map<string, readonly [number, number] | null>): Promise<Uint8Array | null> {
  const key = `${name}#${image}`;
  let place = places.get(key);
  if (place === undefined) {
    if (file.size < 20) return null;
    const head = new DataView(await file.slice(0, 20).arrayBuffer());
    if (head.getUint32(0, true) !== 0x46546c67) return null;
    place = imagePlace(new Uint8Array(await file.slice(20, 20 + head.getUint32(12, true)).arrayBuffer()), image);
    places.set(key, place);
  }
  if (!place || file.size < place[1]) return null;
  return new Uint8Array(await file.slice(place[0], place[1]).arrayBuffer());
}

// ---------------------------------------------------------------- the decode step (one for the page)

/** Character maps brought down to 1024 in a match: the copy on the card → the file it came from. */
const capped = new Map<InternalTexture, string>();
let matches = 0;
let installed = false;

/** In a match (GameView), character maps over 1024 come in at 1024 (KTX2: their sharpest levels skipped). */
function installCap(): void {
  if (installed) return;
  installed = true;
  type Ktx2Data = { mipmaps: { width: number; height: number; data: unknown }[] };
  const proto = KhronosTextureContainer2.prototype as unknown as { _createTexture: (data: Ktx2Data, tex: InternalTexture, ...rest: unknown[]) => void };
  const create = proto._createTexture;
  proto._createTexture = function (this: unknown, data, tex, ...rest) {
    const url = tex?.url ?? '';
    if (matches > 0 && data.mipmaps.length > 1 && imageSource(url)) {
      const k = levelsToDrop(data.mipmaps);
      if (k > 0) {
        data.mipmaps = data.mipmaps.slice(k);
        capped.set(tex, url);
      }
    }
    return create.call(this, data, tex, ...rest);
  };
}

let spreading = false;
/** Characters first on the transcoder (content/ktx2Uploads.ts); made when the uploads are installed. */
let gate: Ktx2Gate | null = null;
/** Where non-character KTX2 maps wait for the card in play (game/lateUploads.ts; null: at once). */
let otherLate: OtherUpload['late'] = null;

/** Non-character KTX2 maps go to the card in the late pictures' turn (view.ts, with `latemaps` on). */
export function spreadOtherKtx2(late: NonNullable<OtherUpload['late']>): void {
  otherLate = late;
}

/**
 * In play, a character's map goes to the card one a frame (game/charWarmup.ts UploadSpread): its transcode (a worker)
 * finishes when it does, and the upload waits for a frame of its own, so two or three looks coming in together (a near
 * body's sharp copy, a late look) never land in one frame. Off the match (the menu, Character Select) nothing waits.
 *
 * Every KTX2 decode takes its turn at the gate (content/ktx2Uploads.ts Ktx2Gate: at most the pool's workers handed
 * over at once, characters ahead of other maps that haven't waited 2 s in play). Any other KTX2 map (a gun's, a prop's:
 * none ship yet) goes to the card in the late pictures' turn, your own held gun first
 * (content/ktx2Uploads.ts). A lost context's rebuild waits for nothing. Every KTX2 file loses the levels over the
 * device's cap before the transcoder (as a character's over 1024 in a match did already): the same levels reach the card.
 */
export function installCharacterUploads(): void {
  if (spreading) return;
  spreading = true;
  type Upload = (data: unknown, tex: InternalTexture, options?: unknown) => Promise<void>;
  const proto = KhronosTextureContainer2.prototype as unknown as {
    _uploadAsync: Upload;
    _decodeAsync?: (data: unknown, options?: unknown) => Promise<unknown>;
    _createTexture: (data: unknown, tex: InternalTexture, options?: unknown) => void;
    _engine?: { _contextWasLost?: boolean };
  };
  const upload = proto._uploadAsync;
  // (A Babylon without the decode step apart: left as it is.)
  if (typeof upload !== 'function' || typeof proto._decodeAsync !== 'function') return;
  const g = (gate = new Ktx2Gate(() => uploadSpread.active, undefined, KhronosTextureContainer2.DefaultNumWorkers));
  proto._uploadAsync = async function (this: typeof proto, data, tex, options) {
    const url = tex?.url ?? '';
    // A lost context's rebuild: a map on the restore list (Babylon has cleared `_contextWasLost` by the time a KTX2 map's
    // upload comes back, so the flag alone never saw one: the KTX2 fixture probe), or the flag if it is still set.
    const restore = restoring().take(url, performance.now()) || !!this._engine?._contextWasLost;
    ktx2Urls.add(url);
    // A character map over 1024 in a match, and any map over the device's cap, loses those levels before the transcoder,
    // not after it (the decode step below and deviceBudget.ts still check); a character's sharp copy (`#sharp`) keeps them.
    if (data instanceof Uint8Array) {
      const trimmed = ktx2Trim(data, url, { inMatch: matches > 0, cap: currentCap() });
      data = trimmed.data;
      if (trimmed.character > 0) capped.set(tex, url);
      if (trimmed.device > trimmed.character) noteDeviceCapped();
    }
    const freed = () => (tex as unknown as { _hardwareTexture?: unknown })._hardwareTexture === null;
    if (!/\/characters\//.test(url)) {
      return uploadOther(g, data as Uint8Array, { decode: (d) => this._decodeAsync!(d, options), create: (d) => this._createTexture(d, tex, options), freed, restore, late: otherLate, held: isHeldGunMap(url) });
    }
    // Its turn at the gate (characters ahead of other maps that haven't waited the bound); freed meanwhile: none.
    const decoding = await g.character();
    if (freed()) return decoding();
    if (!uploadSpread.active) {
      try {
        return await upload.call(this, data, tex, options);
      } finally {
        decoding();
      }
    }
    let decoded: unknown;
    try {
      decoded = await this._decodeAsync!(data, options);
    } finally {
      decoding();
    }
    await uploadSpread.turn();
    // (A texture freed while it waited: nothing to upload into.)
    if (freed()) return;
    this._createTexture(decoded, tex, options);
  };
}

/** For the perf tools: character decodes waiting at the gate or running now. */
export function charactersDecoding(): number {
  return gate?.charactersInFlight ?? 0;
}

/** How many of a KTX2 file's sharpest levels are over `cap` (CHARACTER_TEXTURE_FAR by default; from its header; 0 if not KTX2). */
export function ktx2LevelsOver(file: Uint8Array, cap = CHARACTER_TEXTURE_FAR): number {
  if (file.byteLength < 48 || file[1] !== 0x4b || file[2] !== 0x54 || file[3] !== 0x58) return 0;
  const dv = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const levels = dv.getUint32(40, true);
  const sizes: { width: number; height: number }[] = [];
  for (let i = 0; i < Math.max(1, levels); i++) sizes.push({ width: Math.max(1, dv.getUint32(20, true) >> i), height: Math.max(1, dv.getUint32(24, true) >> i) });
  return levels > 1 ? levelsToDrop(sizes, cap) : 0;
}

// ---------------------------------------------------------------- per match

/** A sharp copy of one capped map. */
interface Sharp {
  low: InternalTexture;
  /** The loading texture (it holds one reference to the sharp copy while kept). */
  tex: Texture | null;
  hi: InternalTexture | null;
  ready: boolean;
  failed: boolean;
  /** Bodies' copies of the material pointing at it. */
  users: number;
  idleSince: number;
  /** Made ahead (`prepare`: your own body's, with the warm-up): kept until then even if no body uses it yet. */
  keepUntil?: number;
}

/** A body the manager has seen: its maps' copies (the materials' own wrappers) and whether they are sharp. */
interface Body {
  wrappers: BaseTexture[];
  sharp: boolean;
  /** Drawn at some update already (a body never drawn may swap at once). */
  shown: boolean;
}

export interface BodyView {
  /** The body's meshes (CharacterInstance.meshes). */
  meshes: readonly AbstractMesh[];
  /** Its root, for where it stands. */
  root: { getAbsolutePosition(): { x: number; y: number; z: number }; isDisposed(): boolean };
  own: boolean;
  /** Drawn this frame (enabled, in view, not your hidden self). */
  drawn: boolean;
}

export class CharacterTextures {
  private readonly sharps = new Map<InternalTexture, Sharp>();
  private readonly bodies = new Map<BodyView['root'], Body>();
  /** Where the sharp maps lie in their files (glbImageOf). */
  private readonly places = new Map<string, readonly [number, number] | null>();
  private disposed = false;
  /** For the perf tools: sharp maps on the card, bodies sharp, swaps made and held back. */
  readonly stats = { swaps: 0, held: 0, loads: 0, failed: 0 };

  constructor(
    private readonly scene: Scene,
    /** Whether sharpening is allowed (no device cap, the switch on). */
    private readonly allowSharp: () => boolean,
  ) {
    installCap();
    matches++;
    // For the perf tools: the counts, and the manager itself (tools/perf/chartex-check.mjs swaps a body's maps by hand).
    (globalThis as { __charTexturesMgr?: unknown }).__charTexturesMgr = this;
    (globalThis as { __charTextures?: () => unknown }).__charTextures = () => ({ capped: capped.size, sharp: [...this.sharps.values()].filter((s) => s.hi).length, bodiesSharp: [...this.bodies.values()].filter((b) => b.sharp).length, ...this.stats });
  }

  /**
   * Each frame: `bodies` are the characters this frame (any order), `zoom` the view's magnification (1 unzoomed),
   * `renderHeight` the picture's height in pixels.
   */
  update(bodies: readonly BodyView[], eye: { x: number; z: number }, zoom: number, renderHeight = SAME_MIPS_HEIGHT): void {
    if (this.disposed) return;
    const now = performance.now();
    const k = Math.max(1, zoom);
    const allow = this.allowSharp();
    const same = sameMips(renderHeight);
    // Nearest first: the first MAX_SHARP looks get their sharp maps.
    const ranked: { v: BodyView; d: number }[] = [];
    for (const v of bodies) {
      const p = v.root.getAbsolutePosition();
      ranked.push({ v, d: Math.hypot(p.x - eye.x, p.z - eye.z) / k });
    }
    ranked.sort((a, b) => (a.v.own === b.v.own ? a.d - b.d : a.v.own ? -1 : 1));
    const wanted = new Set<InternalTexture>();
    const seen = new Set<BodyView['root']>();
    for (const { v, d } of ranked) {
      seen.add(v.root);
      let b = this.bodies.get(v.root);
      if (!b) {
        b = { wrappers: wrappersOf(v.meshes), sharp: false, shown: false };
        this.bodies.set(v.root, b);
      }
      const fresh = !b.shown;
      if (v.drawn) b.shown = true;
      let want = allow && wantsSharp(d, v.own, b.sharp, same);
      if (want) {
        for (const w of b.wrappers) {
          const low = lowOf(w, this.sharps);
          if (!low) continue;
          if (!wanted.has(low) && wanted.size >= MAX_SHARP && !v.own) want = false;
        }
      }
      if (want) for (const w of b.wrappers) {
        const low = lowOf(w, this.sharps);
        if (low) wanted.add(low);
      }
      if (want === b.sharp) continue;
      // A body never drawn before (it appears this frame) may swap at once.
      if (swapShows(d, v.drawn, fresh, same)) {
        this.stats.held++;
        continue;
      }
      if (want) {
        // Sharp copies ready for all its maps first (a body is all sharp or all not).
        let ready = true;
        for (const w of b.wrappers) {
          const low = lowOf(w, this.sharps);
          if (!low) continue;
          const s = this.sharp(low);
          if (!s.ready) ready = false;
        }
        if (!ready) continue;
        for (const w of b.wrappers) {
          const low = lowOf(w, this.sharps);
          const s = low ? this.sharps.get(low) : undefined;
          if (s?.hi && !s.failed) point(w, s.hi), s.users++;
        }
        b.sharp = true;
      } else this.dull(b);
      this.stats.swaps++;
    }
    // Bodies no longer in the list (gone, pooled, lying dead): back to 1024 once far or gone.
    for (const [root, b] of this.bodies) {
      if (seen.has(root)) continue;
      if (root.isDisposed()) {
        // Its wrappers were freed with it (each let go of the copy it pointed at).
        if (b.sharp) for (const w of b.wrappers) this.release(w, false);
        this.bodies.delete(root);
        continue;
      }
      const p = root.getAbsolutePosition();
      if (b.sharp && !wantsSharp(Math.hypot(p.x - eye.x, p.z - eye.z) / k, false, true, same)) this.dull(b);
      if (!b.sharp) this.bodies.delete(root);
    }
    // Sharp copies nobody uses for a while are freed.
    for (const [low, s] of this.sharps) {
      if (s.users > 0 || wanted.has(low)) {
        s.idleSince = now;
        continue;
      }
      if (now - s.idleSince > SHARP_LINGER_MS && !(s.keepUntil && now < s.keepUntil)) {
        s.tex?.dispose();
        this.sharps.delete(low);
      }
    }
  }

  /** A body's maps back to their 1024 copies. */
  private dull(b: Body): void {
    for (const w of b.wrappers) this.release(w, true);
    b.sharp = false;
  }

  /** A wrapper pointing at a sharp copy: back to its low copy (`repoint`) or only counted out (the wrapper is gone). */
  private release(w: BaseTexture, repoint: boolean): void {
    for (const s of this.sharps.values()) {
      if (!s.hi || (w as unknown as { _texture: InternalTexture | null })._texture !== s.hi) continue;
      if (repoint) point(w, s.low);
      s.users = Math.max(0, s.users - 1);
      return;
    }
  }

  /** The sharp copy of a capped map (starts loading it). */
  private sharp(low: InternalTexture): Sharp {
    let s = this.sharps.get(low);
    if (s) return s;
    s = { low, tex: null, hi: null, ready: false, failed: false, users: 0, idleSince: performance.now() };
    this.sharps.set(low, s);
    const src = imageSource(capped.get(low) ?? '');
    const entry = s;
    if (!src) {
      entry.failed = entry.ready = true;
      return s;
    }
    this.stats.loads++;
    void fetch(src.file)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return perfOn('sharpread') ? r.blob().then((b) => glbImageOf(b, src.image, src.file, this.places)) : r.arrayBuffer().then((buf) => glbImage(buf, src.image));
      })
      .then((bytes) => {
        if (!bytes) throw new Error('no image');
        if (this.disposed || this.sharps.get(low) !== entry) return;
        const low_ = low as unknown as { samplingMode: number; _useSRGBBuffer?: boolean };
        const tex = new Texture(null, this.scene, {
          noMipmap: false,
          invertY: false,
          samplingMode: low_.samplingMode,
          mimeType: 'image/ktx2',
          useSRGBBuffer: !!low_._useSRGBBuffer,
          onLoad: () => {
            if (this.sharps.get(low) !== entry) return;
            entry.hi = tex.getInternalTexture();
            entry.ready = true;
          },
          onError: () => {
            entry.failed = entry.ready = true;
            this.stats.failed++;
          },
        });
        tex.wrapU = Texture.WRAP_ADDRESSMODE;
        entry.tex = tex;
        // The same name as the copy it replaces, marked so the decode step leaves its sharpest level on.
        tex.updateURL(`${capped.get(low)}#sharp`, bytes);
      })
      .catch(() => {
        entry.failed = entry.ready = true;
        this.stats.failed++;
      });
    return s;
  }

  /**
   * The warm-up (game/charWarmup.ts): a body's sharp copies made now, before play, for your own body, which wears
   * them from its first frame (made in play, they were its first frames' uploads). Kept for `keepMs` even before a body
   * uses them. Resolves once they are in (or failed); nothing when sharpening isn't allowed (the device cap).
   */
  async prepare(meshes: readonly AbstractMesh[], keepMs = PREPARED_KEEP_MS): Promise<number> {
    if (this.disposed || !this.allowSharp()) return 0;
    const entries: Sharp[] = [];
    for (const w of wrappersOf(meshes)) {
      const low = lowOf(w, this.sharps);
      if (!low) continue;
      const s = this.sharp(low);
      s.keepUntil = performance.now() + keepMs;
      entries.push(s);
    }
    while (!this.disposed && entries.some((s) => !s.ready)) await new Promise((r) => setTimeout(r, 50));
    return entries.filter((s) => s.hi).length;
  }

  /**
   * Tools (tools/perf/chartex-check.mjs): a body's maps put on their sharp (or 1024) copies at once, whatever its
   * distance; resolves once done (false: the body has no capped map, or its sharp copy failed).
   */
  async swapForTool(meshes: readonly AbstractMesh[], sharp: boolean): Promise<boolean> {
    const wrappers = wrappersOf(meshes);
    let any = false;
    for (const w of wrappers) {
      const low = lowOf(w, this.sharps);
      if (!low) continue;
      const s = this.sharp(low);
      while (!s.ready) await new Promise((r) => setTimeout(r, 50));
      if (!s.hi) return false;
      point(w, sharp ? s.hi : s.low);
      any = true;
    }
    return any;
  }

  /** The match is over: every body back to its own copies is not needed (they go with the scene); free the sharp ones. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    matches = Math.max(0, matches - 1);
    for (const s of this.sharps.values()) s.tex?.dispose();
    this.sharps.clear();
    this.bodies.clear();
    // (The capped copies go with the scene; nothing else keeps them.)
    if (matches === 0) capped.clear();
    // The tools' hooks would keep this manager, and through it the ended match's scene (MapMaker's Test leak check).
    const g = globalThis as { __charTexturesMgr?: unknown; __charTextures?: unknown };
    if (g.__charTexturesMgr === this) {
      delete g.__charTexturesMgr;
      delete g.__charTextures;
    }
  }
}

/** The albedo maps of a body's materials (their own copies: a body's materials are cloned for it). */
function wrappersOf(meshes: readonly AbstractMesh[]): BaseTexture[] {
  const out = new Set<BaseTexture>();
  const add = (m: unknown) => {
    const t = (m as { albedoTexture?: BaseTexture | null } | null)?.albedoTexture;
    if (t) out.add(t);
  };
  for (const mesh of meshes) {
    const mat = mesh.material;
    if (mat instanceof MultiMaterial) for (const s of mat.subMaterials) add(s);
    else add(mat);
  }
  return [...out];
}

/** For the perf tools: the capped copies (the glTF's 1024 maps) → their files. */
export function cappedMaps(): ReadonlyMap<InternalTexture, string> {
  return capped;
}

/** The capped copy a wrapper points at (low or its sharp copy), if it is one. */
function lowOf(w: BaseTexture, sharps: Map<InternalTexture, Sharp>): InternalTexture | null {
  const t = (w as unknown as { _texture: InternalTexture | null })._texture;
  if (!t) return null;
  if (capped.has(t)) return t;
  for (const s of sharps.values()) if (s.hi === t) return s.low;
  return null;
}

/** Point a material's map at another copy on the card (keeping the copies' reference counts right). */
function point(w: BaseTexture, to: InternalTexture): void {
  const x = w as unknown as { _texture: InternalTexture | null };
  const from = x._texture;
  if (from === to) return;
  to.incrementReferences();
  x._texture = to;
  from?.dispose();
}

/** The KTX2 maps a lost context's restore brings back (content/ktx2Uploads.ts RestoreList; made on first use: the two modules import each other). */
let restoreList: RestoreList | null = null;
const restoring = () => (restoreList ??= new RestoreList());
/** URLs that came in as KTX2 (so the loss counts only KTX2 maps). */
const ktx2Urls = new Set<string>();
type TextureCache = { getLoadedTexturesCache(): { url?: string | null }[] };
const ktx2Alive = (engine: TextureCache) => engine.getLoadedTexturesCache().map((t) => t.url ?? '').filter((u) => ktx2Urls.has(u));

/** The WebGL context was lost (view.ts): the KTX2 maps alive now are the ones its restore brings back. */
export function ktx2ContextLost(engine: TextureCache): void {
  restoring().lost(ktx2Alive(engine));
}

/** The context is back and Babylon has started every texture again (view.ts; its uploads arrive after this). */
export function ktx2ContextRestored(engine: TextureCache): void {
  restoring().restored(ktx2Alive(engine), performance.now());
}
