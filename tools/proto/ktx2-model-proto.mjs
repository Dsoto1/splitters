// Prototype (never merged): a built model's embedded maps to KTX2 and/or cut to 1024, in the ways the report compares
// (docs/perf/2026-12-20-model-texture-memory.md). Reads packages/client/public/<file>, writes <out>/<variant>/<file>,
// and prints a JSON line per model and variant: file bytes, bytes per map, bytes on the card, encode time, and how far
// each map is from the shipped one (colour and data: PSNR in dB; normal maps: mean and 95th-percentile angle).
//
//   node tools/proto/ktx2-model-proto.mjs --out <dir> models/guns/combat_knife.high.glb props/weapons_cache.glb …
//
// Variants:
//   ours        the characters' recipe (tools/content/ktx2.mjs KTX2_KINDS): colour ETC1S, normal UASTC, data ETC1S
//   ours-ormu   the same with the metal/roughness map as UASTC too
//   uastc       every map UASTC (RDO, Zstandard)
//   cap1024     no KTX2: maps over 1024 px shrunk to 1024 (JPEG, as the gun build writes them)
//   cap-ours    cut to 1024, then `ours`
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { KTX2_KINDS, decodeKtx2, ktxBin } from '../content/ktx2.mjs';
import { chain } from './model-texture-inventory.lib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC = join(ROOT, 'packages/client/public');
const args = process.argv.slice(2);
const OUT = resolve(args[args.indexOf('--out') + 1]);
const files = args.filter((a, i) => a.endsWith('.glb') && args[i - 1] !== '--out');
const only = process.env.VARIANTS?.split(',');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

const UASTC_COLOUR = ['--encode', 'uastc', '--uastc-quality', '2', '--uastc-rdo', '--uastc-rdo-l', '1.5', '--zstd', '22', '--assign-tf', 'srgb', '--format', 'R8G8B8_SRGB'];
const UASTC_DATA = KTX2_KINDS.normal;
const VARIANTS = {
  ours: { kinds: { colour: KTX2_KINDS.colour, normal: KTX2_KINDS.normal, data: KTX2_KINDS.data } },
  'ours-ormu': { kinds: { colour: KTX2_KINDS.colour, normal: KTX2_KINDS.normal, data: UASTC_DATA } },
  uastc: { kinds: { colour: UASTC_COLOUR, normal: KTX2_KINDS.normal, data: UASTC_DATA } },
  cap1024: { cap: 1024 },
  'cap-ours': { cap: 1024, kinds: { colour: KTX2_KINDS.colour, normal: KTX2_KINDS.normal, data: KTX2_KINDS.data } },
};

function encode(png, flags) {
  const dir = mkdtempSync(join(tmpdir(), 'ktx2proto-'));
  try {
    writeFileSync(join(dir, 'in.png'), png);
    execFileSync(ktxBin(), ['create', '--testrun', '--generate-mipmap', ...flags, join(dir, 'in.png'), join(dir, 'out.ktx2')], { stdio: ['ignore', 'ignore', 'inherit'] });
    return new Uint8Array(readFileSync(join(dir, 'out.ktx2')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const raw = async (image, w, h) => (await sharp(Buffer.from(image)).removeAlpha().resize(w, h, { kernel: 'lanczos3', fit: 'fill' }).raw().toBuffer());

/** PSNR (dB) over all three channels, and each channel's own. */
function psnr(a, b) {
  const e = [0, 0, 0];
  for (let i = 0; i < a.length; i++) e[i % 3] += (a[i] - b[i]) ** 2;
  const db = (x, n) => 10 * Math.log10((255 * 255) / Math.max(x / n, 1e-9));
  return { all: db(e[0] + e[1] + e[2], a.length), r: db(e[0], a.length / 3), g: db(e[1], a.length / 3), b: db(e[2], a.length / 3) };
}

/** The angle between two normal maps, texel by texel (degrees): mean and 95th percentile. */
function angles(a, b) {
  const n = a.length / 3;
  const out = new Float32Array(n);
  const unit = (p, i) => {
    const v = [p[i] / 127.5 - 1, p[i + 1] / 127.5 - 1, p[i + 2] / 127.5 - 1];
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l);
  };
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const [u, v] = [unit(a, i * 3), unit(b, i * 3)];
    const d = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) * (180 / Math.PI);
    out[i] = d;
    sum += d;
  }
  out.sort();
  return { mean: sum / n, p95: out[Math.floor(n * 0.95)] };
}

for (const file of files) {
  const before = statSync(join(PUBLIC, file)).size;
  for (const [name, v] of Object.entries(VARIANTS)) {
    if (only && !only.includes(name)) continue;
    const doc = await io.read(join(PUBLIC, file));
    const slot = new Map();
    for (const m of doc.getRoot().listMaterials()) {
      if (m.getBaseColorTexture()) slot.set(m.getBaseColorTexture(), 'colour');
      if (m.getEmissiveTexture() && !slot.has(m.getEmissiveTexture())) slot.set(m.getEmissiveTexture(), 'colour');
      if (m.getNormalTexture()) slot.set(m.getNormalTexture(), 'normal');
    }
    const maps = [];
    let [gpuBefore, gpuLo, gpuHi, ms] = [0, 0, 0, 0];
    for (const t of doc.getRoot().listTextures()) {
      const kind = slot.get(t) ?? 'data';
      const shipped = t.getImage();
      const [w0, h0] = t.getSize();
      let [w, h] = [w0, h0];
      while (v.cap && Math.max(w, h) > v.cap) [w, h] = [w >> 1, h >> 1];
      gpuBefore += chain(w0, h0, 4);
      const t0 = performance.now();
      let png = null;
      if (w !== w0 || v.kinds) png = await sharp(Buffer.from(shipped)).removeAlpha().resize(w, h, { kernel: 'lanczos3', fit: 'fill' }).png({ compressionLevel: 1 }).toBuffer();
      let after = shipped;
      let codec = t.getMimeType().replace('image/', '');
      if (v.kinds) {
        after = encode(png, v.kinds[kind]);
        t.setImage(after).setMimeType('image/ktx2');
        codec = v.kinds[kind].includes('uastc') ? 'uastc' : 'etc1s';
      } else if (w !== w0) {
        // As prepare-guns writes them: colour and data mozjpeg 85, normal maps full-chroma.
        after = await sharp(png).jpeg(kind === 'normal' ? { quality: 90, chromaSubsampling: '4:4:4' } : { quality: 85, mozjpeg: true }).toBuffer();
        t.setImage(after).setMimeType('image/jpeg');
      }
      ms += performance.now() - t0;
      const lo = v.kinds ? chain(w, h, codec === 'etc1s' ? 0.5 : 1, true) : chain(w, h, 4);
      const hi = v.kinds ? chain(w, h, 1, true) : chain(w, h, 4);
      gpuLo += lo;
      gpuHi += hi;
      // Against the shipped map at its own size (a cut map scaled back up, as the card would magnify it).
      const a = await raw(shipped, w0, h0);
      const b = await raw(v.kinds ? decodeKtx2(after) : after, w0, h0);
      const q = kind === 'normal' ? angles(a, b) : psnr(a, b);
      maps.push({ kind, from: `${w0}x${h0}`, to: `${w}x${h}`, codec, bytesBefore: shipped.byteLength, bytes: after.byteLength, gpu: [lo, hi], ...(kind === 'normal' ? { angleMean: +q.mean.toFixed(2), angleP95: +q.p95.toFixed(2) } : { psnr: +q.all.toFixed(1), psnrRGB: [q.r, q.g, q.b].map((x) => +x.toFixed(1)) }) });
    }
    if (v.kinds) doc.createExtension(KHRTextureBasisu).setRequired(true);
    const path = join(OUT, name, file);
    mkdirSync(dirname(path), { recursive: true });
    const glb = await io.writeBinary(doc);
    writeFileSync(path, glb);
    console.log(JSON.stringify({ file, variant: name, bytesBefore: before, bytes: glb.byteLength, gpuBefore, gpuEtc2Cards: gpuLo, gpuBc7Cards: gpuHi, encodeMs: Math.round(ms), maps }));
  }
}
