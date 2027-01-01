// What a map's bed leaves of the sounds over it. From packages/server: node --import tsx ../../docs/verify/2026-12-27-academy-sounds/mask.mts <bed> <sound>@<m>[,<m>...] …
//   how far each third octave of the sound stands over the bed's median there (dB; its loudest 93 ms; gain, distance and rolloff as the game's)
// … mask.mts steps [dB lower]: for every ambience bed in content/sounds.json, up to how many metres a footstep on each surface stands 3 dB over it.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { synthesize } from '../../../packages/client/src/audio/synth.ts';

const ROOT = new URL('../../../', import.meta.url);
const sounds = JSON.parse(readFileSync(new URL('content/sounds.json', ROOT), 'utf8')).sounds as Record<string, { gain?: number; range?: 'near' | 'mid' | 'far'; synth?: string }>;
const RANGES = { near: { ref: 2, rolloff: 2 }, mid: { ref: 3, rolloff: 1.4 }, far: { ref: 6, rolloff: 1 } };
const RATE = 44100;
const N = 4096;
const BANDS = Array.from({ length: 19 }, (_, k) => 160 * 2 ** (k / 3));
const window = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));

function pcm(id: string): Float32Array {
  const d = sounds[id]!;
  if (d.synth) return synthesize(d.synth as Parameters<typeof synthesize>[0], 0);
  const file = new URL(`packages/client/public/sounds/${id}_0.ogg`, ROOT).pathname;
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1e9 });
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}

/** Power in each third octave of the 93 ms from sample `from` on. */
function bands(a: Float32Array, from: number): Float64Array {
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let k = 0; k < N; k++) re[k] = (a[from + k] ?? 0) * window[k]!;
  for (let i = 1, j = 0; i < N; i++) {
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) [re[i], re[j]] = [re[j]!, re[i]!];
  }
  for (let l = 2; l <= N; l <<= 1)
    for (let i = 0; i < N; i += l)
      for (let k = 0; k < l / 2; k++) {
        const c = Math.cos((2 * Math.PI * k) / l);
        const s = -Math.sin((2 * Math.PI * k) / l);
        const [x, y] = [i + k, i + k + l / 2];
        const r = re[y]! * c - im[y]! * s;
        const q = re[y]! * s + im[y]! * c;
        re[y] = re[x]! - r;
        im[y] = im[x]! - q;
        re[x]! += r;
        im[x]! += q;
      }
  const out = new Float64Array(BANDS.length);
  for (let k = 1; k < N / 2; k++) {
    const b = Math.round(3 * Math.log2((k * RATE) / N / 160));
    if (b >= 0 && b < out.length) out[b]! += re[k]! ** 2 + im[k]! ** 2;
  }
  return out;
}
const frames = (a: Float32Array, hop: number) => Array.from({ length: Math.max(1, Math.floor((a.length - N) / hop) + 1) }, (_, i) => bands(a, i * hop));
const db = (v: number) => 10 * Math.log10(v);
const gain = (id: string) => 20 * Math.log10(sounds[id]!.gain ?? 1);
const far = (id: string, m: number) => {
  const r = RANGES[sounds[id]!.range ?? 'mid'];
  return 20 * Math.log10(r.ref / (r.ref + r.rolloff * Math.max(0, m - r.ref)));
};
/** A bed's median level in each band, and a sound's loudest (dB, with their gains). */
const bed = (id: string) => {
  const f = frames(pcm(id), 2048);
  return BANDS.map((_, k) => db(f.map((x) => x[k]!).sort((x, y) => x - y)[f.length >> 1]!) + gain(id));
};
const loudest = (id: string) => {
  const f = frames(pcm(id), 512);
  return BANDS.map((_, k) => db(Math.max(...f.map((x) => x[k]!))) + gain(id));
};

const [what, ...rest] = process.argv.slice(2);
if (what === 'steps') {
  const lower = Number(rest[0] ?? 0);
  const steps = Object.keys(sounds).filter((k) => /^footstep(\.|$)/.test(k));
  const peaks = steps.map(loudest);
  console.log(['bed', ...steps.map((s) => s.replace(/^footstep\.?/, '') || 'concrete')].join('\t'));
  for (const id of Object.keys(sounds).filter((k) => /^ambience\.[a-z]+(\.[a-z]+)?$/.test(k))) {
    const under = bed(id).map((v) => v - lower);
    const reach = peaks.map((p, i) => {
      const over = Math.max(...p.map((v, k) => v - under[k]!));
      let m = 0;
      for (let d = 1; d <= 30; d += 0.5) if (over + far(steps[i]!, d) >= 3) m = d;
      return m === 30 ? 'all 30' : String(m);
    });
    console.log([id.slice(9), ...reach].join('\t'));
  }
} else {
  const under = bed(what!);
  console.log(['sound', ...BANDS.map((b) => Math.round(b))].join('\t'));
  for (const s of rest) {
    const [id, ms] = s.split('@');
    const p = loudest(id!);
    for (const m of ms!.split(',').map(Number)) console.log([`${id} ${m} m`, ...p.map((v, k) => Math.round(v + far(id!, m) - under[k]!))].join('\t'));
  }
}
