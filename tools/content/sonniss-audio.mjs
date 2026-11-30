#!/usr/bin/env node
// Sound effects from the Sonniss GDC Game Audio Bundles (docs/AUDIO.md, "Recorded sounds from the Sonniss bundles"):
//   node tools/content/sonniss-audio.mjs <folder holding the owner's Drive `sfx` folder: GDC 2016/, GDC 2017/, ...>
// Every variant in content/sounds.json whose pack is `processed` (a Sonniss bundle) names its original file
// (`file`, under the pack's `drive` folder) and the part to keep (`start` and `length` in seconds). That part is cut out,
// folded to mono (`stereo: true` keeps two channels), compressed when `punch` is set (`"gun"`: GUN_PUNCH, harder), faded in over 3 ms and out over `fade` seconds
// (`window: true`: a sine-squared fade over each half, for weather beds), its peak set to
// the manifest's level (plus the variant's `level`, in dB; a gun's decoded peak also held under `gunCeilingDb`) and encoded to Ogg Opus at
// packages/client/public/sounds/<id>_<n>.ogg. content/sonniss.lock.json records what was written; `pnpm content:build`
// reads it for content/provenance.json and `pnpm content:check` holds the shipped files to it and to the manifest.
// The bundles' own files never go in the repo (the licence forbids passing them on). Needs ffmpeg with libopus.
// `denoise` (dB, the ambience beds' fix batch 2026-11-30): a steady hiss floor taken down by about that much (ffmpeg's
// afftdn, tracking the noise) over the whole source before the cut, so a loop's seam sees the same reduction both sides.
// ONLY=<id,id> rebuilds just those sounds.
// Freesound sources (sound pass 2, 2026-11-28): a pack with `processed` and `drive: "freesound"` names Freesound's
// high-quality previews (`<id>.ogg`, CC0 only; the variant's `freesound` is its id, content/freesound.json says what and whose it is), kept in the same
// folder's `freesound/` beside the Sonniss ones: `node tools/content/freesound-fetch.mjs <folder>` downloads them.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readLock, writeLock } from './lockfile.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MANIFEST = join(ROOT, 'content/sounds.json');
export const SONNISS_LOCK = join(ROOT, 'content/sonniss.lock.json');
const OUT = join(ROOT, 'packages/client/public/sounds');

/** Every processed variant of the manifest: its sound, index, output file (under public/), pack and the spec it is cut to. */
export function processedVariants(manifest) {
  const out = [];
  for (const [id, sound] of Object.entries(manifest.sounds)) {
    if (sound.synth) continue;
    sound.variants.forEach((v, i) => {
      const pack = manifest.packs[v.pack];
      if (!pack?.processed) return;
      out.push({ id, index: i, file: `sounds/${id}_${i}.ogg`, pack: v.pack, source: `${pack.drive}/${v.file}`, spec: specOf(v, manifest.processing) });
    });
  }
  return out;
}

/** What a variant is cut and encoded to (a change to any of it needs a rebuild). */
export function specOf(v, processing) {
  const length = v.length;
  return {
    start: v.start ?? 0,
    length,
    fade: v.window ? length / 2 : (v.fade ?? Math.min(0.06, length / 4)),
    ...(v.window ? { window: true } : {}),
    peak: processing.peakDb + (v.level ?? 0),
    channels: v.stereo ? 2 : 1,
    ...(v.punch === 'gun' ? { punch: 'gun', ceiling: processing.gunCeilingDb } : v.punch ? { punch: true } : {}),
    kbps: v.kbps ?? (v.stereo ? processing.stereoKbps : processing.monoKbps),
    ...(v.loop ? { loop: v.loop } : {}),
    ...(v.denoise ? { denoise: v.denoise } : {}),
  };
}

/** A short hash of a spec, kept in the lock so the check sees a manifest change that was never rebuilt. */
export const specHash = (spec) => createHash('sha256').update(JSON.stringify(spec)).digest('hex').slice(0, 12);

/** The studio that made a bundle file: the folder name before " - " (`Pole Position Production - Glock 18c` → Pole Position Production). */
export function studioOf(file) {
  const parts = file.split('/');
  for (const p of parts.slice(0, -1).reverse()) {
    const m = /^(.+?)\s+[-–]\s+/.exec(p);
    if (m) return m[1].trim();
  }
  return null;
}

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.slice(-600)}`);
  return r.stderr;
}

/** `punch`: a fast compressor that brings a recording's body up to its peak (gunshots and blasts read as loud as the synthesiser's). */
export const PUNCH = 'acompressor=threshold=-26dB:ratio=6:attack=0.3:release=90:makeup=1';
/**
 * `punch: "gun"` (the recorded guns, owner 2026-11-22: louder, more compression): the cut is first brought to a 0 dBFS
 * peak so the threshold means the same for every recording, then a compressor lifts the body (-20 dB, 3:1, 1 ms attack
 * so the crack's front gets through, 100 ms release, +9.5 dB makeup) and a look-ahead limiter catches the crack (6 dB
 * into a 0 dBFS ceiling, 0.5 ms attack). About 2 to 4.5 dB more loudness at the same peak. The peak is then set as for
 * every sound, so nothing clips.
 */
export const GUN_PUNCH = 'acompressor=threshold=-20dB:ratio=3:attack=1:release=100:makeup=3,alimiter=level_in=2:limit=1:attack=0.5:release=25:level=disabled';

/** The peak (dBFS) of `src` through `chain`. */
function peakOf(src, chain) {
  const stats = ffmpeg(['-i', src, '-af', `${chain},volumedetect`, '-f', 'null', '-']);
  return Number(/max_volume:\s*(-?[\d.]+) dB/.exec(stats)?.[1] ?? 0);
}

/**
 * `loop` (seconds): a seamless loop (sound pass 2: fires, hisses, engines, ambience beds). The part kept is
 * [start, start + length + loop): its last `loop` seconds are crossfaded (equal power) into its first, so the file's end
 * runs on into its start with no click or gap; the game plays it with the buffer looping. Written to a WAV first, then
 * levelled and encoded as any cut (no fades: a loop has no ends).
 */
/** `denoise`: ffmpeg's FFT denoiser, tracking the noise floor (the source's steady hiss), `dB` its reduction. */
export const denoiseFilter = (dB) => `afftdn=nr=${dB}:nf=-50:tn=1`;

function loopCut(src, spec, tmp) {
  const { start: s, length: L, loop: X } = spec;
  const dn = spec.denoise ? `[0:a]${denoiseFilter(spec.denoise)},asplit=3[i0][i1][i2];` : '';
  let n = 0;
  const part = (from, d) => `${dn ? `[i${n++}]` : '[0:a]'}atrim=start=${from}:duration=${d},asetpts=N/SR/TB`;
  const graph = dn + [
    `${part(s + X, L - X)}[b]`,
    `${part(s + L, X)},afade=t=out:d=${X}:curve=qsin[c]`,
    `${part(s, X)},afade=t=in:d=${X}:curve=qsin[a]`,
    '[c][a]amix=inputs=2:normalize=0[x]',
    '[b][x]concat=n=2:v=0:a=1[out]',
  ].join(';');
  ffmpeg(['-y', '-i', src, '-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_s24le', tmp]);
}

function encode(src, out, spec) {
  if (spec.loop) {
    const tmp = `${out}.loop.wav`;
    loopCut(src, spec, tmp);
    try {
      return encode(tmp, out, { ...spec, start: 0, loop: undefined, denoise: undefined, noFade: true });
    } finally {
      rmSync(tmp, { force: true });
    }
  }
  const cut = `${spec.denoise ? `${denoiseFilter(spec.denoise)},` : ''}atrim=start=${spec.start}:duration=${spec.length},asetpts=N/SR/TB`;
  const mix = spec.channels === 1 ? ',pan=mono|c0=0.5*c0+0.5*c1' : '';
  // `window`: a sine-squared fade over each half (a bed's copies, laid every half length, add up to a steady level).
  const fades = spec.noFade ? '' : spec.window ? `,afade=t=in:d=${spec.fade}:curve=hsin,areverse,afade=t=in:d=${spec.fade}:curve=hsin,areverse` : `,afade=t=in:d=0.003,areverse,afade=t=in:d=${spec.fade},areverse`;
  // Mono sources have no c1: fold only what has two channels.
  const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', src], { encoding: 'utf8' });
  const srcChannels = Number(probe.stdout.trim()) || 1;
  const folded = `${cut}${srcChannels > 1 ? mix : ''}`;
  // A gun's cut starts at a 0 dBFS peak (GUN_PUNCH's threshold is relative to it).
  const pre = spec.punch === 'gun' ? `,volume=${(-peakOf(src, folded)).toFixed(2)}dB,${GUN_PUNCH}` : spec.punch ? `,${PUNCH}` : '';
  const chain = `${folded}${pre}${fades}`;
  const max = peakOf(src, chain);
  let gain = Math.round((spec.peak - max) * 100) / 100;
  const write = () => ffmpeg(['-y', '-fflags', '+bitexact', '-i', src, '-map', '0:a:0', '-vn', '-af', `${chain},volume=${gain}dB`, '-ar', '48000', '-ac', String(spec.channels), '-c:a', 'libopus', '-b:a', `${spec.kbps}k`, '-vbr', 'on', '-application', 'audio', '-map_metadata', '-1', '-flags:a', '+bitexact', out]);
  write();
  // `ceiling` (the guns, limited hard): Opus can overshoot a limited crack by a dB or two, so the decoded file's peak is
  // held under the ceiling, lowering the level by the overshoot until it is.
  for (let i = 0; spec.ceiling !== undefined && i < 4; i++) {
    const over = peakOf(out, 'anull') - spec.ceiling;
    if (over <= 0) break;
    gain = Math.round((gain - over - 0.05) * 100) / 100;
    write();
  }
  const d = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out], { encoding: 'utf8' });
  return { duration: Math.round(Number(d.stdout.trim()) * 1000) / 1000, gain };
}

function main() {
  const dir = process.argv[2];
  if (!dir || !existsSync(dir)) {
    console.error("usage: node tools/content/sonniss-audio.mjs <folder holding the Drive's sfx folder (GDC 2016/, ...)>");
    process.exit(1);
  }
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
  const lock = existsSync(SONNISS_LOCK) ? readLock(SONNISS_LOCK) : { files: [] };
  const variants = processedVariants(manifest);
  mkdirSync(OUT, { recursive: true });
  const files = [];
  let bytes = 0;
  for (const v of variants) {
    const kept = lock.files.find((f) => f.file === v.file);
    const hash = specHash(v.spec);
    if ((only && !only.has(v.id)) || (kept && kept.source === v.source && kept.spec === hash && existsSync(join(ROOT, 'packages/client/public', v.file)))) {
      if (kept) {
        files.push(kept);
        bytes += kept.bytes;
      }
      continue;
    }
    const src = join(dir, v.source);
    if (!existsSync(src)) throw new Error(`${v.file}: ${v.source} is not in ${dir}`);
    const out = join(ROOT, 'packages/client/public', v.file);
    const { duration, gain } = encode(src, out, v.spec);
    const data = readFileSync(out);
    bytes += data.byteLength;
    files.push({ file: v.file, pack: v.pack, source: v.source, spec: hash, sha256: createHash('sha256').update(data).digest('hex').slice(0, 16), bytes: data.byteLength, duration, gainDb: gain });
    console.log(`built ${v.file.padEnd(34)} ${String(data.byteLength).padStart(7)} B ${String(duration).padStart(6)} s  ${v.source.split('/').pop()}`);
  }
  // Files of processed variants no longer in the manifest (the build removes their .ogg as for any sound).
  for (const f of lock.files) if (!variants.some((v) => v.file === f.file)) rmSync(join(ROOT, 'packages/client/public', f.file), { force: true });
  writeLock(SONNISS_LOCK, { $comment: 'Written by tools/content/sonniss-audio.mjs. Do not edit by hand.', files });
  console.log(`${files.length} Sonniss files, ${(bytes / 1024).toFixed(0)} KB`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
