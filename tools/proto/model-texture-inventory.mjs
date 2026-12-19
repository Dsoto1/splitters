// Prototype (never merged): every shipped glTF/GLB under packages/client/public with its embedded pictures, and what
// they take on the card now against KTX2 (docs/perf/2026-12-20-model-texture-memory.md).
//
//   node tools/proto/model-texture-inventory.mjs [--out <dir>]     writes inventory.json, models.csv, summary.md
//
// Per picture: format, size, channels, whether its alpha is used, its role (the material slots it sits in), bytes in
// the file, and bytes on the card with its mip chain:
//   now       PNG/JPEG/WebP upload as RGBA8 (4 bytes a texel); a KTX2 one as below
//   etc1s lo  KTX2 ETC1S where the card takes ETC2 (Apple, phones): RGB 0.5 byte a texel, with alpha 1
//   etc1s hi  KTX2 ETC1S where it doesn't (Windows desktops): BC7, 1 byte a texel
//   uastc     KTX2 UASTC: ASTC 4x4 or BC7, 1 byte a texel
//   ours      the characters' recipe (tools/content/ktx2.mjs): colour and data ETC1S, normal maps UASTC; lo and hi
// and each again with the picture cut to 1024 px. Babylon's decoder decides the target (public/ktx2/
// babylon.ktx2Decoder.js: ETC1S -> etc2, else etc1, else bptc, else s3tc; UASTC -> astc, else bptc).
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { chain } from './model-texture-inventory.lib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC = join(ROOT, 'packages/client/public');
const outAt = process.argv.indexOf('--out');
const OUT = resolve(outAt > 0 ? process.argv[outAt + 1] : join(ROOT, 'docs/perf/2026-12-20-model-texture-memory'));

const cap = (w, h, max) => {
  while (Math.max(w, h) > max) [w, h] = [Math.max(1, w >> 1), Math.max(1, h >> 1)];
  return [w, h];
};

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(glb|gltf)$/i.test(e.name)) out.push(p);
  }
  return out;
}

/** A GLB's JSON and binary chunk. */
function readGlb(path) {
  const buf = readFileSync(path);
  if (buf.readUInt32LE(0) !== 0x46546c67) return { json: JSON.parse(buf.toString('utf8')), bin: null, size: buf.length };
  let at = 12;
  let json = null;
  let bin = null;
  while (at < buf.length) {
    const len = buf.readUInt32LE(at);
    const type = buf.readUInt32LE(at + 4);
    const data = buf.subarray(at + 8, at + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
    else if (type === 0x004e4942 && !bin) bin = data;
    at += 8 + len;
  }
  return { json, bin, size: buf.length };
}

/** A KTX2 file's header: size, levels, whether it is ETC1S or UASTC, and whether it has alpha. */
function ktx2Info(b) {
  const width = b.readUInt32LE(20);
  const height = b.readUInt32LE(24);
  const levels = b.readUInt32LE(40);
  const scheme = b.readUInt32LE(44);
  const dfdAt = b.readUInt32LE(48);
  const model = b[dfdAt + 12]; // the basic block's colour model: 163 ETC1S, 166 UASTC
  const samples = (b.readUInt16LE(dfdAt + 10) - 24) / 16;
  const firstChannel = b[dfdAt + 28 + 3] & 15;
  const alpha = model === 163 ? samples === 2 : firstChannel === 3; // UASTC: channel id 3 is RGBA
  return { width, height, levels, codec: model === 163 ? 'etc1s' : model === 166 ? 'uastc' : `model${model}`, scheme, alpha };
}

/** Which material slots each image sits in, and whether a material draws its alpha. */
function roles(json) {
  const by = new Map();
  const imageOf = (ti) => {
    const t = json.textures?.[ti];
    if (!t) return undefined;
    return t.extensions?.KHR_texture_basisu?.source ?? t.extensions?.EXT_texture_webp?.source ?? t.extensions?.EXT_texture_avif?.source ?? t.source;
  };
  const note = (info, role, alphaUsed = false) => {
    if (!info || info.index === undefined) return;
    const img = imageOf(info.index);
    if (img === undefined) return;
    const r = by.get(img) ?? { roles: new Set(), alphaUsed: false };
    r.roles.add(role);
    r.alphaUsed ||= alphaUsed;
    by.set(img, r);
  };
  for (const m of json.materials ?? []) {
    const pbr = m.pbrMetallicRoughness ?? {};
    note(pbr.baseColorTexture, 'colour', (m.alphaMode ?? 'OPAQUE') !== 'OPAQUE');
    note(pbr.metallicRoughnessTexture, 'orm');
    note(m.normalTexture, 'normal');
    note(m.occlusionTexture, 'orm');
    note(m.emissiveTexture, 'emissive');
    for (const ext of Object.values(m.extensions ?? {}))
      for (const [k, v] of Object.entries(ext ?? {})) if (v && typeof v === 'object' && 'index' in v && /Texture$/.test(k)) note(v, 'other');
  }
  return by;
}

/** A picture's kind in the characters' recipe (ktx2.mjs texturesToKtx2: the slot decides). */
const kindOf = (r) => (r.has('colour') ? 'colour' : r.has('normal') ? 'normal' : r.has('emissive') ? 'colour' : 'data');

// file -> { lock, source, tier, budget } from the content locks
const locked = new Map();
for (const f of readdirSync(join(ROOT, 'content')).filter((x) => x.endsWith('.lock.json'))) {
  const lock = JSON.parse(readFileSync(join(ROOT, 'content', f), 'utf8'));
  for (const e of lock.files ?? []) if (e.file) locked.set(e.file, { lock: f, source: e.source ?? e.pack ?? null, tier: e.tier ?? null, budget: e.budget ?? null });
}

function category(rel) {
  const [top, second] = rel.split('/');
  const name = rel.split('/').pop();
  if (top === 'characters') return /_fparms\.glb$/.test(name) ? 'characters: first-person arms (unused)' : /_clips|clips/.test(name) ? 'characters: clips' : 'characters: bodies';
  if (top === 'models' && second === 'guns') return /\.high\.glb$/.test(name) ? 'guns: held high' : /\.medium\.glb$/.test(name) ? 'guns: held medium' : 'guns: world';
  if (top === 'models') return `models/${second}`;
  return top;
}

const models = [];
for (const path of walk(PUBLIC).sort()) {
  const rel = relative(PUBLIC, path).replaceAll('\\', '/');
  const { json, bin, size } = readGlb(path);
  const role = roles(json);
  const pictures = [];
  for (const [i, img] of (json.images ?? []).entries()) {
    let bytes = null;
    if (img.bufferView !== undefined && bin) {
      const v = json.bufferViews[img.bufferView];
      bytes = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    } else if (img.uri && !img.uri.startsWith('data:')) {
      const p = join(dirname(path), decodeURIComponent(img.uri));
      if (existsSync(p)) bytes = readFileSync(p);
    } else if (img.uri) bytes = Buffer.from(img.uri.slice(img.uri.indexOf(',') + 1), 'base64');
    if (!bytes) continue;
    const r = role.get(i) ?? { roles: new Set(['unused']), alphaUsed: false };
    const p = { image: i, name: img.name ?? '', roles: [...r.roles].sort().join('+'), kind: kindOf(r.roles), fileBytes: bytes.length, embedded: img.bufferView !== undefined };
    if (bytes[0] === 0xab && bytes[1] === 0x4b) {
      const k = ktx2Info(bytes);
      Object.assign(p, { format: `ktx2-${k.codec}`, width: k.width, height: k.height, channels: k.alpha ? 4 : 3, alphaChannel: k.alpha, alphaUsed: k.alpha, mips: k.levels });
    } else {
      const meta = await sharp(bytes).metadata();
      let opaque = true;
      if (meta.hasAlpha) opaque = (await sharp(bytes).stats()).isOpaque;
      Object.assign(p, { format: meta.format, width: meta.width, height: meta.height, channels: meta.channels, alphaChannel: !!meta.hasAlpha, alphaUsed: !!meta.hasAlpha && !opaque && (r.alphaUsed || !r.roles.has('colour')), alphaOpaque: opaque });
    }
    const [w, h] = [p.width, p.height];
    const [cw, ch] = cap(w, h, 1024);
    const est = (w, h) => {
      const a = p.alphaUsed;
      const etc1sLo = chain(w, h, a ? 1 : 0.5, true);
      const one = chain(w, h, 1, true);
      const ours = p.kind === 'normal' ? [one, one] : [etc1sLo, one];
      return { rgba: chain(w, h, 4), etc1sLo, etc1sHi: one, uastc: one, oursLo: ours[0], oursHi: ours[1] };
    };
    p.gpu = est(w, h);
    p.gpu1024 = est(cw, ch);
    p.gpuNow = p.format === 'ktx2-etc1s' ? p.gpu.etc1sLo : p.format === 'ktx2-uastc' ? p.gpu.uastc : p.gpu.rgba;
    p.gpuNowHi = p.format.startsWith('ktx2') ? p.gpu.etc1sHi : p.gpu.rgba;
    pictures.push(p);
  }
  const l = locked.get(rel) ?? {};
  models.push({ file: rel, category: category(rel), pack: l.source ?? null, tier: l.tier ?? null, budget: l.budget ?? null, lock: l.lock ?? null, bytes: size, basisu: !!json.extensionsRequired?.includes('KHR_texture_basisu'), meshopt: !!json.extensionsUsed?.includes('EXT_meshopt_compression'), pictures });
}

const MB = (b) => (b / 1048576).toFixed(1);
const sum = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
const pics = (ms) => ms.flatMap((m) => m.pictures);
const row = (label, ms) => {
  const ps = pics(ms);
  const formats = {};
  for (const p of ps) formats[p.format] = (formats[p.format] ?? 0) + 1;
  const max = ps.reduce((m, p) => Math.max(m, p.width, p.height), 0);
  return `| ${label} | ${ms.length} | ${ps.length} | ${Object.entries(formats).map(([k, n]) => `${k} ${n}`).join(', ') || '-'} | ${max || '-'} | ${MB(sum(ms, (m) => m.bytes))} | ${MB(sum(ps, (p) => p.fileBytes))} | ${MB(sum(ps, (p) => p.gpuNow))} | ${MB(sum(ps, (p) => (p.format.startsWith('ktx2') ? p.gpuNow : p.gpu.oursLo)))} | ${MB(sum(ps, (p) => (p.format.startsWith('ktx2') ? p.gpuNowHi : p.gpu.oursHi)))} | ${MB(sum(ps, (p) => (p.format.startsWith('ktx2') ? p.gpuNowHi : p.gpu.uastc)))} | ${MB(sum(ps, (p) => (p.format.startsWith('ktx2') ? p.gpuNow : p.gpu1024.rgba)))} | ${MB(sum(ps, (p) => (p.format.startsWith('ktx2') ? p.gpuNow : p.gpu1024.oursLo)))} |`;
};
const head = (first) => `| ${first} | Files | Pictures | Formats | Largest px | Files MB | Pictures MB in files | GPU now MB | KTX2 ours, ETC2 cards | KTX2 ours, BC7 cards | KTX2 all UASTC | 1024 cap, no KTX2 | 1024 cap + KTX2 (ETC2 cards) |\n|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|`;

const cats = [...new Set(models.map((m) => m.category))].sort();
const lines = [];
lines.push('Generated by tools/proto/model-texture-inventory.mjs. GPU columns: every picture of every file once, with its mip chain (MiB). A KTX2 picture already shipped keeps its own numbers in every column.', '');
lines.push('## By category', '', head('Category'));
for (const c of cats) lines.push(row(c, models.filter((m) => m.category === c)));
lines.push(row('**All**', models), '');

const dimRows = (ms) => {
  const by = {};
  for (const p of pics(ms)) {
    const k = `${Math.max(p.width, p.height)}`;
    (by[k] ??= { n: 0, gpu: 0 }).n++;
    by[k].gpu += p.gpuNow;
  }
  return Object.entries(by).sort((a, b) => b[0] - a[0]).map(([k, v]) => `${k}: ${v.n} (${MB(v.gpu)})`).join(' · ');
};
lines.push('## Pictures by longest side: count (GPU now, MiB)', '');
for (const c of cats) lines.push(`- ${c}: ${dimRows(models.filter((m) => m.category === c)) || '-'}`);
lines.push('');

lines.push('## Props by pack (packs with pictures only)', '', head('Pack'));
const props = models.filter((m) => m.category === 'props');
const packs = [...new Set(props.map((m) => m.pack ?? '(no lock entry)'))];
for (const pk of packs.map((pk) => [pk, props.filter((m) => (m.pack ?? '(no lock entry)') === pk)]).filter(([, ms]) => pics(ms).length).sort((a, b) => sum(pics(b[1]), (p) => p.gpuNow) - sum(pics(a[1]), (p) => p.gpuNow))) lines.push(row(pk[0], pk[1]));
lines.push(`| packs without pictures | ${props.filter((m) => !m.pictures.length).length} files | | | | | | | | | | | |`, '');

lines.push('## Guns and other models by pack', '', head('Category · pack'));
for (const c of cats.filter((c) => /^guns|^models/.test(c))) {
  const ms = models.filter((m) => m.category === c);
  for (const pk of [...new Set(ms.map((m) => m.pack ?? '(no lock entry)'))].sort()) {
    const sub = ms.filter((m) => (m.pack ?? '(no lock entry)') === pk);
    if (pics(sub).length) lines.push(row(`${c} · ${pk}`, sub));
  }
}
lines.push('');

const top = (ms, n) => [...ms].sort((a, b) => sum(b.pictures, (p) => p.gpuNow) - sum(a.pictures, (p) => p.gpuNow)).slice(0, n);
const topTable = (title, ms) => {
  lines.push(`## ${title}`, '', '| # | File | Pack | Budget/tier | File MB | Pictures (role size format) | GPU now | KTX2 ours (ETC2 / BC7 cards) | 1024 cap + KTX2 |', '|---:|---|---|---|---:|---|---:|---:|---:|');
  ms.forEach((m, i) => {
    const ps = m.pictures;
    lines.push(`| ${i + 1} | ${m.file} | ${m.pack ?? ''} | ${[m.budget, m.tier].filter(Boolean).join(' ')} | ${(m.bytes / 1048576).toFixed(2)} | ${ps.map((p) => `${p.roles} ${p.width}${p.width !== p.height ? `x${p.height}` : ''} ${p.format}${p.alphaUsed ? ' α' : ''}`).join(', ')} | ${MB(sum(ps, (p) => p.gpuNow))} | ${MB(sum(ps, (p) => (p.format.startsWith('ktx2') ? p.gpuNow : p.gpu.oursLo)))} / ${MB(sum(ps, (p) => (p.format.startsWith('ktx2') ? p.gpuNowHi : p.gpu.oursHi)))} | ${MB(sum(ps, (p) => (p.format.startsWith('ktx2') ? p.gpuNow : p.gpu1024.oursLo)))} |`);
  });
  lines.push('');
};
topTable('Top 30 models by GPU bytes now (characters left out: they are KTX2 already)', top(models.filter((m) => !m.category.startsWith('characters')), 30));
topTable('Top 15 character bodies by GPU bytes now (as shipped; in a match maps over 1024 come in at 1024)', top(models.filter((m) => m.category === 'characters: bodies'), 15));

const notKtx = pics(models).filter((p) => !p.format.startsWith('ktx2'));
lines.push('## Things the encoder must mind', '');
lines.push(`- Pictures not yet KTX2: ${notKtx.length}; with an alpha channel: ${notKtx.filter((p) => p.alphaChannel).length}; alpha not all opaque: ${notKtx.filter((p) => p.alphaChannel && !p.alphaOpaque).length}; alpha a material draws (BLEND/MASK) or a data map carries: ${notKtx.filter((p) => p.alphaUsed).length}.`);
lines.push(`- Not a multiple of 4 on a side: ${notKtx.filter((p) => p.width % 4 || p.height % 4).length}; not a power of two: ${notKtx.filter((p) => (p.width & (p.width - 1)) || (p.height & (p.height - 1))).length}; under 64 px: ${notKtx.filter((p) => Math.max(p.width, p.height) < 64).length}.`);
lines.push(`- External pictures (not embedded): ${notKtx.filter((p) => !p.embedded).length}. Pictures no material uses: ${notKtx.filter((p) => p.roles === 'unused').length}.`);
const roleCount = {};
for (const p of notKtx) roleCount[p.roles] = (roleCount[p.roles] ?? 0) + 1;
lines.push(`- Roles: ${Object.entries(roleCount).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')}.`, '');

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'summary.md'), `${lines.join('\n')}\n`);
const csv = ['file,category,pack,budget,tier,file_bytes,image,roles,format,width,height,channels,alpha_used,picture_bytes,gpu_now,gpu_ktx2_ours_etc2,gpu_ktx2_ours_bc7,gpu_uastc,gpu_1024_rgba,gpu_1024_ktx2_etc2'];
for (const m of models) for (const p of m.pictures) csv.push([m.file, m.category, m.pack ?? '', m.budget ?? '', m.tier ?? '', m.bytes, p.image, p.roles, p.format, p.width, p.height, p.channels, p.alphaUsed ? 1 : 0, p.fileBytes, p.gpuNow, p.gpu.oursLo, p.gpu.oursHi, p.gpu.uastc, p.gpu1024.rgba, p.gpu1024.oursLo].join(','));
writeFileSync(join(OUT, 'pictures.csv'), `${csv.join('\n')}\n`);
if (process.argv.includes('--json')) writeFileSync(join(OUT, 'inventory.json'), JSON.stringify(models));
console.log(lines.join('\n'));
console.error(`${models.length} files, ${pics(models).length} pictures -> ${relative(ROOT, OUT)}/summary.md, pictures.csv (${statSync(join(OUT, 'pictures.csv')).size} bytes)`);
