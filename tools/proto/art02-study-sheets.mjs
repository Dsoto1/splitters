// PROTO art02-a / art03-a (proto/art02-study, never merged): comparison sheets from the raw captures of
// art02-study-pictures.mjs.   node tools/proto/art02-study-sheets.mjs <raw dir> <out dir>   -> art02a-*.jpg, art03a-*.jpg
// Every sheet sets the control (left) beside the samples, same stop, same light.
import sharp from 'sharp';
import { existsSync } from 'node:fs';
const [raw, out] = process.argv.slice(2);
const N = {
  j0: 'Control, today: lintel + cornice in Temple Inlay Tiles', j1: '(i) band: Carved Temple Stone tinted #3ea19b', j2: '(ii) band: fret recoloured (jade on ochre)', j3: '(iii) band: new pattern core.jade_band, 128 px',
  s0: 'Control, today: lintel + cornice in Zellige', s1: '(i) band: Zellige tinted #fff6dc', s2: '(ii) band: scales recoloured (ivory, lapis)', s3: '(iii) band: new pattern core.lapis_fan, 128 px', s4: 'core.lapis_fan as the whole wall', s5: 'core.lapis_fan as the floor (and the band)',
  g1: 'core.parquet floor, core.acoustic_panel ceiling', g2: 'core.linoleum floor, core.acoustic_panel ceiling',
  p0: 'Clean: Sun Plaster tinted ochre', p1: 'Baked: core.plaster_chipped', p2: 'Baked: core.plaster_damp', p3: 'Baked: core.plaster_salt', p4: 'Trim bands: the clean plaster tinted (damp) + a whitewash line (salt), 0 bytes',
  l0: 'Clean: Dressed Limestone', l1: 'Baked: core.limestone_chipped', l2: 'Baked: core.limestone_damp', l3: 'Baked: core.limestone_salt', l4: 'Trim bands: the clean limestone tinted (damp) + a whitewash line (salt), 0 bytes',
};
const esc = (s) => s.replace(/&/g, 'and').replace(/</g, '');
const label = (w, h, text, size = 15, fill = '#eee') => Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#1c1c1e"/><text x="6" y="${Math.round(h * 0.72)}" font-family="sans-serif" font-size="${size}" fill="${fill}">${esc(text)}</text></svg>`);
/** rows: [[{ f, t, crop? }]]: each cell w x h with its line of text above. */
async function sheet(file, title, rows, w, h, { grey = false } = {}) {
  const L = 30, S = 22, G = 8;
  const cols = Math.max(...rows.map((r) => r.length));
  const W = cols * (w + G) + G, H = L + rows.length * (S + h + G);
  const parts = [{ input: label(W, L, title, 17), left: 0, top: 0 }];
  for (const [r, row] of rows.entries()) for (const [i, cell] of row.entries()) {
    if (!existsSync(cell.f)) { console.log('MISSING', cell.f); continue; }
    let img = sharp(cell.f);
    if (cell.crop) img = img.extract(cell.crop);
    img = img.resize(w, h, { fit: 'contain', background: '#1c1c1e', kernel: cell.crop ? 'nearest' : 'lanczos3' });
    if (grey || cell.grey) img = img.greyscale();
    const y = L + r * (S + h + G);
    parts.push({ input: label(w, S, cell.t, 13, '#ccc'), left: G + i * (w + G), top: y });
    parts.push({ input: await img.png().toBuffer(), left: G + i * (w + G), top: y + S });
  }
  await sharp({ create: { width: W, height: H, channels: 3, background: '#1c1c1e' } }).composite(parts).jpeg({ quality: 84 }).toFile(`${out}/${file}`);
  console.log(file);
}
const f = (tag, stop, k) => `${raw}/${tag}-${stop}-${k}.png`;
const cell = (tag, stop, k, extra = '') => ({ f: f(tag, stop, k), t: `${extra}${N[k]}` });
const pairs = (arr) => { const o = []; for (let i = 0; i < arr.length; i += 2) o.push(arr.slice(i, i + 2)); return o; };
const VIEW = { outside: 'from outside, 9 m', door: 'at the door, 4.2 m', inside: 'inside, eye height, looking back at the doorway', room: 'inside, along the room', foot: 'the wall foot, 3.4 m', cut: 'top-down cut (no roof)' };
for (const [theme, title, ks] of [['jade', 'Jade Empire · stepped jade band on ochre plaster, limestone floor', ['j0', 'j1', 'j2', 'j3']], ['sunken', 'Sunken Dynasty · lapis fan on ivory tile, copper edge, sandstone floor', ['s0', 's1', 's2', 's3']]]) {
  for (const s of ['outside', 'door', 'inside', 'cut']) await sheet(`art02a-${theme}-${s}.jpg`, `ART02-a · ${title} · ${VIEW[s]} · High · 960 x 540`, pairs(ks.map((k) => cell('high', s, k))), 800, 450);
  await sheet(`art02a-${theme}-low.jpg`, `ART02-a · ${title} · Low graphics · door and inside · the control and the new pattern`, ['door', 'inside'].map((s) => [ks[0], ks[3]].map((k) => cell('low', s, k))), 800, 450);
  await sheet(`art02a-${theme}-grey.jpg`, `ART02-a · ${title} · greyscale, High · outside, door, inside`, ['outside', 'door', 'inside'].map((s) => ks.map((k) => cell('high', s, k))), 560, 315, { grey: true });
  await sheet(`art02a-${theme}-phone.jpg`, `ART02-a · ${title} · phone, landscape 844 x 390, Low · outside and inside (1:1), then greyscale`, [...['outside', 'inside'].map((s) => ks.slice(1).map((k) => cell('phone', s, k))), ks.slice(1).map((k) => ({ ...cell('phone', 'outside', k, 'grey · '), grey: true }))], 844, 390);
}
await sheet('art02a-sunken-wall-floor.jpg', 'ART02-a · Sunken Dynasty · core.lapis_fan as a band, as the whole wall, as the floor · High', ['door', 'inside', 'cut'].map((s) => ['s3', 's4', 's5'].map((k) => cell('high', s, k, `${s} · `))), 640, 360);
await sheet('art02a-128-vs-256.jpg', 'ART02-a · the new patterns at 128 px (left) and 256 px (right) · High · then the band at 2x', [
  ...[['door', 'j3'], ['door', 's3'], ['inside', 's4'], ['room', 'g1'], ['room', 'g2']].map(([s, k]) => [{ f: f('high', s, k), t: `${k} ${s} · 128 px` }, { f: f('high-256', s, k), t: `${k} ${s} · 256 px` }]),
  ...['j3', 's3'].map((k) => [{ f: f('high', 'door', k), t: `${k} door, the band at 2x · 128 px`, crop: { left: 240, top: 60, width: 480, height: 270 } }, { f: f('high-256', 'door', k), t: `${k} door, the band at 2x · 256 px`, crop: { left: 240, top: 60, width: 480, height: 270 } }]),
], 746, 420);
await sheet('art02a-gaps-room.jpg', 'ART02-a · the three gaps in a room: parquet, linoleum, acoustic ceiling panels (128 px) · High', ['room', 'inside', 'cut'].map((s) => ['g1', 'g2'].map((k) => cell('high', s, k, `${s} · `))), 800, 450);
await sheet('art02a-gaps-low-grey.jpg', 'ART02-a · the three gaps · Low (top), greyscale High (middle), phone 844 x 390 Low (bottom)', [['g1', 'g2'].map((k) => cell('low', 'room', k, 'Low · ')), ['g1', 'g2'].map((k) => ({ ...cell('high', 'room', k, 'grey · '), grey: true })), ['g1', 'g2'].map((k) => cell('phone', 'room', k, 'phone · '))], 800, 450);
for (const [fin, title, ks] of [['plaster', 'ochre plaster', ['p0', 'p1', 'p2', 'p3', 'p4']], ['limestone', 'Dressed Limestone', ['l0', 'l1', 'l2', 'l3', 'l4']]]) {
  const six = (tag, s) => [[ks[0], ks[1], ks[2]], [ks[0], ks[3], ks[4]]].map((row) => row.map((k) => cell(tag, s, k)));
  for (const s of ['outside', 'foot', 'inside']) await sheet(`art03a-${fin}-${s}.jpg`, `ART03-a · ${title}, clean against worn, the same house · ${VIEW[s]} · High · 960 x 540`, six('high', s), 640, 360);
  await sheet(`art03a-${fin}-low.jpg`, `ART03-a · ${title} · Low graphics · outside and wall foot`, ['outside', 'foot'].map((s) => [ks[0], ks[3], ks[4]].map((k) => cell('low', s, k))), 640, 360);
  await sheet(`art03a-${fin}-grey.jpg`, `ART03-a · ${title} · greyscale, High · outside, wall foot, inside`, ['outside', 'foot', 'inside'].map((s) => ks.map((k) => cell('high', s, k))), 448, 252, { grey: true });
  await sheet(`art03a-${fin}-phone.jpg`, `ART03-a · ${title} · phone, landscape 844 x 390, Low · outside (1:1): clean, damp, salt, Trim bands; then greyscale`, [[ks[0], ks[2]].map((k) => cell('phone', 'outside', k)), [ks[3], ks[4]].map((k) => cell('phone', 'outside', k)), [ks[0], ks[3]].map((k) => ({ ...cell('phone', 'outside', k, 'grey · '), grey: true }))], 844, 390);
}
await sheet('art03a-128-vs-256.jpg', 'ART03-a · baked plaster wear at 128 px (left) and 256 px (right), 4 m a repeat · High · wall foot', ['p1', 'p3'].map((k) => [{ f: f('high', 'foot', k), t: `${N[k]} · 128 px` }, { f: f('high-256', 'foot', k), t: `${N[k]} · 256 px` }]), 746, 420);
