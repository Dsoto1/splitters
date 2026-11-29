#!/usr/bin/env node
// Layered explosions (docs/AUDIO.md, "Layered explosions"): measures every explosion recording the game ships
// (`explosion`, `explosion.alt.<n>`, `explosion.thunder.<n>`, `explosion.debris`, from packages/client/public/sounds)
// without listening, and sorts them into the layers the client plays (audio/explosionLayers.ts):
//   node tools/content/explosion-layers.mjs           prints the measures and the layer each would go to
//   node tools/content/explosion-layers.mjs --write   also writes them to content/explosion-layers.json
// The measures, per recording (its first file, at its manifest gain): `length` (s, to 40 dB under its peak), `loud`
// (dBFS, the loudest 50 ms), `attack` (ms, from where it starts to its peak), `head` (Hz, the spectral centroid of
// its first 120 ms: how bright the hit is), `centroid` (Hz, of the whole) and `low` (the share of its energy under 150 Hz).
// The rule (`layerOf`): a long take soft at its front or thin in the lows is a far rumble; a short take with a bright
// front a crack; a take labelled debris is debris; a swell (peak late) is unused; the rest are bodies. `trim` levels
// each to its layer (LAYER_LEVEL). The owner changes the mapping by moving an id
// between the lists in content/explosion-layers.json (`--write` keeps an id the owner placed by hand: `"pinned"`).
// Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MANIFEST = join(ROOT, 'content/sounds.json');
const OUT = join(ROOT, 'content/explosion-layers.json');
const SOUNDS = join(ROOT, 'packages/client/public/sounds');
const RATE = 48000;
export const LAYERS = ['crack', 'body', 'rumble', 'debris', 'unused'];

/** The explosion family: the ids measured. */
export const familyIds = (sounds) => Object.keys(sounds).filter((id) => id === 'explosion' || id === 'explosion.debris' || /^explosion\.(alt|thunder)\.\d+$/.test(id));

function decode(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg failed on ${file}: ${String(r.stderr).slice(-400)}`);
  const b = r.stdout;
  return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.byteLength / 4));
}

/** In-place radix-2 FFT of (re, im). */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(a * k), wi = Math.sin(a * k);
        const xr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi;
        const xi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
        re[i + k + len / 2] = re[i + k] - xr;
        im[i + k + len / 2] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
    }
  }
}

/** Centroid (Hz) and share of energy under 150 Hz of samples [from, to), Hann-windowed 4096-frame blocks summed. */
function spectrum(x, from, to) {
  const N = 4096;
  const power = new Float64Array(N / 2);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let s = from; s < Math.max(from + 1, to); s += N / 2) {
    for (let i = 0; i < N; i++) {
      const v = s + i < to ? (x[s + i] ?? 0) : 0;
      re[i] = v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 1; k < N / 2; k++) power[k] += re[k] * re[k] + im[k] * im[k];
  }
  let tot = 0, wsum = 0, low = 0;
  for (let k = 1; k < N / 2; k++) {
    const f = (k * RATE) / N;
    tot += power[k];
    wsum += power[k] * f;
    if (f < 150) low += power[k];
  }
  return { centroid: tot ? wsum / tot : 0, low: tot ? low / tot : 0 };
}

/** The measures of one recording at manifest gain `gain`. */
export function measure(x, gain = 1) {
  const B = RATE / 100; // 10 ms blocks
  const env = [];
  for (let s = 0; s < x.length; s += B) {
    let e = 0;
    const end = Math.min(x.length, s + B);
    for (let i = s; i < end; i++) e += x[i] * x[i];
    env.push(Math.sqrt(e / Math.max(1, end - s)));
  }
  const db = env.map((v) => 20 * Math.log10(v + 1e-9));
  let peak = 0;
  for (let i = 1; i < db.length; i++) if (db[i] > db[peak]) peak = i;
  const onset = Math.max(0, db.findIndex((v) => v > db[peak] - 30));
  let last = peak;
  for (let i = db.length - 1; i > peak; i--) if (db[i] > db[peak] - 40) { last = i; break; }
  let loud = -200;
  for (let i = 0; i + 5 <= env.length; i++) {
    let e = 0;
    for (let k = 0; k < 5; k++) e += env[i + k] ** 2;
    loud = Math.max(loud, 10 * Math.log10(e / 5 + 1e-18));
  }
  const head = spectrum(x, onset * B, onset * B + Math.round(0.12 * RATE));
  const whole = spectrum(x, onset * B, (last + 1) * B);
  const r1 = (v) => Math.round(v * 10) / 10;
  return {
    length: Math.round((last + 1 - onset) * 10) / 1000,
    loud: r1(loud + 20 * Math.log10(gain)),
    attack: (peak - onset) * 10,
    head: Math.round(head.centroid),
    centroid: Math.round(whole.centroid),
    low: Math.round(whole.low * 100) / 100,
  };
}

/** A take whose peak comes later than this (ms) swells into its hit (a whoosh, a reversed boom): left out of the layers. */
export const SWELL_MS = 340;

/**
 * The layer a recording's measures put it in (`unused` when it suits none):
 * - debris: its id or label says debris (rubble falling, the take is mostly that);
 * - unused: a swell, its peak more than SWELL_MS in (it would put the hit late);
 * - rumble: long (2.5 s or more) and either soft at its front (peak 60 ms or more in) or thin in the lows (under 30 %
 *   below 150 Hz): a far, rolling boom;
 * - crack: short (under 2 s) with a bright front (head 800 Hz or more): the near snap;
 * - body: the rest (a long take that hits at once, a short dark one). `explosion` itself is always a body (the default boom).
 */
export function layerOf(id, m, label = '') {
  if (id === 'explosion') return 'body';
  if (/debris/i.test(id) || /debris/i.test(label)) return 'debris';
  if (m.attack > SWELL_MS) return 'unused';
  if (m.length >= 2.5 && (m.attack >= 60 || m.low < 0.3)) return 'rumble';
  if (m.length < 2 && m.head >= 800) return 'crack';
  return 'body';
}

/** Each layer's level (dBFS, the loudest 50 ms): a recording's `trim` (dB) brings it there, within ±6 dB. */
export const LAYER_LEVEL = { crack: -7, body: -5, rumble: -8, debris: -10 };
/** Seconds into a crack or body take to start, so its hit lands with the blast (30 ms before its peak); `explosion` as it always played. */
export const skipOf = (id, layer, m) => (id !== 'explosion' && (layer === 'crack' || layer === 'body') ? Math.max(0, m.attack - 30) / 1000 : 0);
export const trimOf = (layer, m) => (layer in LAYER_LEVEL ? Math.round(Math.max(-6, Math.min(6, LAYER_LEVEL[layer] - m.loud)) * 10) / 10 : 0);

function main() {
  const sounds = JSON.parse(readFileSync(MANIFEST, 'utf8')).sounds;
  let prev = null;
  try {
    prev = JSON.parse(readFileSync(OUT, 'utf8'));
  } catch {
    // First run.
  }
  const pinned = new Set(prev?.pinned ?? []);
  const layers = Object.fromEntries(LAYERS.map((l) => [l, []]));
  const measures = {};
  const trim = {};
  const skip = {};
  for (const id of familyIds(sounds)) {
    const m = measure(decode(join(SOUNDS, `${id}_0.ogg`)), sounds[id].gain ?? 1);
    measures[id] = m;
    const kept = pinned.has(id) ? LAYERS.find((l) => prev.layers[l]?.includes(id)) : undefined;
    const layer = kept ?? layerOf(id, m, sounds[id].label ?? '');
    layers[layer].push(id);
    trim[id] = trimOf(layer, m);
    if (skipOf(id, layer, m) > 0) skip[id] = skipOf(id, layer, m);
    console.log(`${id.padEnd(22)} ${layer.padEnd(7)}${kept ? '*' : ' '} trim ${trim[id]} dB  len ${m.length.toFixed(2)} s  loud ${m.loud} dB  attack ${m.attack} ms  head ${m.head} Hz  centroid ${m.centroid} Hz  low ${m.low}`);
  }
  if (process.argv.includes('--write')) {
    const doc = {
      $comment: 'Layered explosions (docs/AUDIO.md \"Layered explosions\"): which recordings each layer picks from (unused: none). Move an id between lists to change it, and add it to \"pinned\" so tools/content/explosion-layers.mjs --write keeps it there. \"trim\" (dB) levels each to its layer, \"skip\" (s) starts a take that far in; \"measures\" are the tool\'s, for reference.',
      layers,
      trim,
      skip,
      pinned: [...pinned],
      measures,
    };
    writeFileSync(OUT, `${JSON.stringify(doc, null, 2)}\n`);
    console.log(`wrote ${OUT}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
