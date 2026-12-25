// The phone test as one page, with no computer beside it. It loads the game's files once, plays one copy of the map after the other in a
// page within this one (<part>/game/play.html), each copy twice, and keeps what measure.js finds on this phone and in the page's own store.
// What the zip's start.mjs does on a computer happens here in the page itself; the look and the order of things are the same.
// Each part of the test (parts.json) is a folder with a build, copies and places of its own, so another part can join later.
import { table } from './table.js';

const sheet = document.getElementById('sheet');
const stage = document.getElementById('stage');
const film = document.getElementById('awake');
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const finger = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
/** A file of this page, asked for up to four times. */
async function get(file) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(file);
      if (!r.ok) throw new Error(`the answer was ${r.status}`);
      return await r.text();
    } catch (e) {
      if (i >= 3) {
        const why = `${file} did not load (${e?.message ?? e})`;
        if (/One moment/.test(sheet.textContent)) sheet.innerHTML = `<h1>Phone test</h1><p class="warn">${esc(why)}. Look whether the phone is in the Wi-Fi, then open this page again.</p>`;
        throw new Error(why);
      }
      await sleep(1000 * 2 ** i);
    }
  }
}
const PARTS = JSON.parse(await get('parts.json'));
const kept = (p) => { try { const r = JSON.parse(localStorage.getItem(`phone-test.${p.id}`)); return r?.kit === p.made ? r : null; } catch { return null; /* nothing kept, or not allowed to look */ } };
/** The part that was chosen, else one that stopped halfway, else the first one not yet done. */
const PART = PARTS.find((p) => p.id === new URL(import.meta.url).searchParams.get('part')) ?? PARTS.find((p) => kept(p) && !kept(p).ended) ?? PARTS.find((p) => !kept(p)) ?? PARTS[0];
const AT = `${PART.id}/`;
const KIT = JSON.parse(await get(`${AT}kit.json`));
const { places: PLACES, rows: ROWS } = KIT;
const rowOf = (id) => ROWS.find((r) => r.id === id);

// ---------------------------------------------------------------- the run

/** A step is left out after this many starts that came to nothing (a phone that runs out of memory loads the page again by itself). */
const TRIES = 3;
let run = kept(PART);
const save = () => {
  run.heard = Date.now();
  try { localStorage.setItem(`phone-test.${PART.id}`, JSON.stringify(run)); } catch { /* the store has every finished step */ }
};
/** Every copy once, then every copy again in the opposite order: a phone that warms up slows them all alike. */
const fresh = (phone) => ({
  id: new Date().toISOString().slice(0, 19).replace(/\D/g, ''), part: PART.id, kit: KIT.made, commit: KIT.commit, of: PLACES.length, started: new Date().toISOString(), ended: null, phone, game: null, table: null,
  steps: [...ROWS, ...(KIT.rounds > 1 ? [...ROWS].reverse() : [])].map((r, i) => ({ row: r.id, level: 'own', round: i < ROWS.length ? 1 : 2, state: 'waiting', tries: 0, load: null, places: [], notes: [] })),
});
const next = () => run.steps.findIndex((s) => s.state === 'waiting' || s.state === 'running');
function stumble(s, why) {
  s.tries++;
  s.notes.push(`${new Date().toISOString()} start lost: ${why}`);
  if (s.tries < TRIES) return;
  s.state = 'gave up';
  // (Its other round gets one start, not three.)
  for (const o of run.steps) if (o.row === s.row && o.state === 'waiting') o.tries = TRIES - 1;
}

// ---------------------------------------------------------------- the page's own store

const store = Promise.resolve(globalThis.claude?.use('db')).catch(() => null);
const unsent = new Map();
let sending = null;
let trouble = '';
function keep(name, body) {
  unsent.set(name, JSON.parse(JSON.stringify(body)));
  return (sending ??= send().finally(() => (sending = null)));
}
async function send() {
  const db = await store;
  if (!db) return void (trouble = 'this view has no store');
  for (let tries = 0; unsent.size && tries < 6; ) {
    const [name, body] = unsent.entries().next().value;
    try {
      await db.doc(name).set(body);
      if (unsent.get(name) === body) unsent.delete(name);
      tries = 0;
    } catch (e) {
      trouble = String(e?.code ?? e?.message ?? e);
      await sleep(400 * 2 ** ++tries);
    }
  }
}
function keepRun() {
  const { steps, ...rest } = run;
  return keep(`runs/${run.id}`, { ...rest, steps: steps.map(({ places, ...s }) => ({ ...s, places: places.length })) });
}
const keepStep = (i) => keep(`steps/${run.id}-${i}`, { run: run.id, step: i, ...run.steps[i] });

/** What the phone really drew, small, all places of a copy on one picture. */
const TILE = [200, 92];
const ACROSS = 6;
let small = null;
async function paste(copy, k, picture) {
  if (small?.copy !== copy) {
    const canvas = document.createElement('canvas');
    canvas.width = TILE[0] * ACROSS;
    canvas.height = TILE[1] * Math.ceil(PLACES.length / ACROSS);
    small = { copy, canvas, pen: canvas.getContext('2d') };
  }
  const im = new Image();
  im.src = picture;
  await im.decode();
  small.pen.drawImage(im, (k % ACROSS) * TILE[0], Math.floor(k / ACROSS) * TILE[1], ...TILE);
}
function keepPictures(copy) {
  if (small?.copy !== copy) return;
  let jpeg = '';
  for (const q of [0.7, 0.5, 0.3]) if ((jpeg = small.canvas.toDataURL('image/jpeg', q)).length < 200_000) break;
  keep(`pictures/${run.id}-${copy}`, { run: run.id, copy, across: ACROSS, tile: TILE, jpeg });
  small = null;
}

// ---------------------------------------------------------------- the game's files, fetched once

const files = new Map();
/** What this phone keeps between two loads of the page: one that ran out of memory needn't fetch everything again. */
const shelf = Promise.race([sleep(4000).then(() => null), new Promise((ok) => {
  try {
    const r = indexedDB.open('phone-test', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('packs');
    r.onsuccess = () => ok(r.result);
    r.onerror = r.onblocked = () => ok(null);
  } catch { ok(null); }
})]);
async function onShelf(mode, f) {
  const s = await shelf;
  if (!s) return undefined;
  return Promise.race([sleep(30_000), new Promise((ok) => {
    try {
      const t = s.transaction('packs', mode);
      const r = f(t.objectStore('packs'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => ok(undefined);
    } catch { ok(undefined); }
  })]);
}
const TYPES = { glb: 'model/gltf-binary', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', json: 'application/json' };
function bytes(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text);
  const s = atob(text);
  const a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
}
const fetchPack = async (p) => JSON.parse(await get(AT + p.file)).map(([name, text]) => [name, new Blob([bytes(text)], { type: TYPES[name.split('.').pop()] ?? 'application/octet-stream' })]);
async function unpack(say) {
  if (files.size) return;
  const all = KIT.packs.reduce((n, p) => n + p.bytes, 0);
  let got = 0;
  for (const p of KIT.packs) {
    const whole = (list) => list?.length === p.files && list.reduce((n, [, b]) => n + b.size, 0) === p.bytes;
    const key = p.shelf ?? AT + p.id;
    let list = await onShelf('readonly', (s) => s.get(key));
    if (!whole(list)) {
      list = await fetchPack(p);
      if (!whole(list)) throw new Error(`${p.file} came in pieces`);
      await onShelf('readwrite', (s) => s.put(list, key));
      // (Read back, the files lie on the phone's disk, no longer in its memory.)
      const back = await onShelf('readonly', (s) => s.get(key));
      if (whole(back)) list = back;
    }
    for (const [name, blob] of list) files.set(name, { blob, url: URL.createObjectURL(blob) });
    say((got += p.bytes) / all);
  }
  const mine = KIT.packs.map((p) => AT + p.id);
  for (const k of (await onShelf('readonly', (s) => s.getAllKeys())) ?? []) if (k.startsWith(AT) && !mine.includes(k)) await onShelf('readwrite', (s) => s.delete(k));
}

// ---------------------------------------------------------------- what the page shows

// The game lies sideways and fills the whole screen of the phone, however it is held and whatever bars lie round this page: the number of
// pixels never changes during a run.
const long = Math.max(screen.width, screen.height);
const short = Math.min(screen.width, screen.height);
let frame = null;
function lay() {
  if (!frame) return;
  frame.style.width = `${long}px`;
  frame.style.height = `${short}px`;
  frame.style.transform = innerWidth < innerHeight ? `rotate(90deg) translateY(-${short}px)` : 'none';
}
addEventListener('resize', lay);

let film_ok = null;
function awake() {
  film.volume = 1;
  film.muted = false;
  film.play().then(() => (film_ok = true), (e) => {
    film_ok = String(e?.name ?? e);
    // (Without a finger, after the page came back by itself, only a muted film may play.)
    film.muted = true;
    film.play().catch(() => {});
  });
}
film.addEventListener('ended', () => { film.currentTime = 0; film.play().catch(() => {}); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && frame) film.play().catch(() => {}); });

/** Pictures a second the browser offers: 30 means a phone that saves power. (Asked after the finger: until then Safari gives a frame 30.) */
const pace = () => new Promise((ok) => {
  const at = [];
  const f = (t) => { at.push(t); if (at.length < 45) requestAnimationFrame(f); else ok(Math.round(1000 / at.slice(5).map((x, i) => x - at[i + 4]).sort((a, b) => a - b)[20])); };
  requestAnimationFrame(f);
});

const t0 = { at: 0, places: 0 };
function show(i, at, state) {
  const s = run.steps[i];
  const before = i * PLACES.length + at;
  const all = run.steps.length * PLACES.length;
  // (How long it still takes, from what it took so far; the first load alone says too little.)
  const got = before - t0.places;
  const left = got >= 5 ? Math.max(1, Math.round((((performance.now() - t0.at) / 1000 / got) * (all - before)) / 60)) : null;
  sheet.innerHTML = `<h1>Measuring</h1><p>You can put the phone down now. It says when it is done.</p>
    <div class="bar"><i style="width:${((100 * before) / all).toFixed(1)}%"></i></div>
    <p>${esc(rowOf(s.row).label)}, round ${s.round} of ${KIT.rounds}<br>${state ?? `Place ${Math.min(at + 1, PLACES.length)} of ${PLACES.length}`}</p>
    <p class="dim">${left ? `About ${left} ${left === 1 ? 'minute' : 'minutes'} left. ` : ''}If the screen goes dark, wake it: it goes on where it was.</p>`;
}
function fetching(part) {
  sheet.innerHTML = `<h1>Loading the game</h1><p>Only once, ${KIT.megabytes} MB. After that the phone works alone.</p><div class="bar"><i style="width:${(100 * part).toFixed(0)}%"></i></div>`;
}
/** The test's other parts, a button each. (The same script under another address: it starts afresh.) */
function others() {
  for (const p of PARTS) {
    if (p === PART) continue;
    const b = document.createElement('button');
    b.className = 'quiet';
    b.textContent = `${p.title}${kept(p)?.ended ? ' (done)' : ''}`;
    b.addEventListener('click', () => import(`./run.js?part=${p.id}`));
    sheet.append(document.createElement('p'), b);
  }
}
function results() {
  const pc = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(0)} %`;
  sheet.style.background = '#0b0f1a';
  const some = run.steps.some((s) => s.places.length);
  const why = run.steps.flatMap((s) => s.notes).findLast((n) => / start lost: /.test(n))?.replace(/^.*? start lost: /, '');
  sheet.innerHTML = `<h1>${some ? 'Done' : 'Nothing could be measured'}</h1>${some ? '' : `<p class="warn">The game didn't start on this phone${why ? ` (${esc(why)})` : ''}. Please tell us; there is nothing more to do here.</p>`}<p id="saved">Saving the numbers.</p>${(some ? run.table ?? [] : []).map((t) => t.places ? `
    <p class="dim">${esc(t.level)}, ${t.places} places. How long the phone needs for one finished picture. 60 a second need 16.7 ms or less.</p>
    <div class="wide"><table><tr><th></th><th>ms</th><th>slowest place</th><th>below 60 a second</th></tr>${t.rows.map((q, i) => !q.ms ? `<tr><td>${esc(q.label)}</td><td colspan="3">couldn't be measured</td></tr>` : `<tr><td>${esc(q.label)}</td><td>${q.ms.toFixed(1)}${i ? `<br>${pc(q.more)}` : ''}</td><td>${q.worst.ms.toFixed(1)}</td><td>${q.over60} of ${t.places}</td></tr>`).join('')}</table></div>` : `<p>${esc(t.level)}: not every copy could be measured.</p>`).join('')}
    <button id="again" class="quiet">Measure once more</button>`;
  document.getElementById('again').addEventListener('click', () => start(false));
  others();
  const said = () => {
    const p = document.getElementById('saved');
    if (!p) return;
    if (!unsent.size) return void (p.textContent = 'The numbers are saved, there is nothing to send. You can close this page and put the phone away.');
    p.innerHTML = `<span class="warn">The numbers could not be saved (${esc(trouble)}). Please try again, or take a picture of this table.</span><br><button id="save" class="quiet">Save again</button>`;
    document.getElementById('save').addEventListener('click', () => { p.textContent = 'Saving the numbers.'; (sending ??= send().finally(() => (sending = null))).then(said); });
  };
  (sending ?? Promise.resolve()).then(said);
}

// ---------------------------------------------------------------- one copy after the other

/** One copy loaded and all its places measured: how it ended. */
async function play(i) {
  const s = run.steps[i];
  const row = rowOf(s.row);
  show(i, s.places.length, 'Loading the map');
  const map = await get(AT + row.file);
  const asks = { count: 0, missing: new Set() };
  async function take(what, said) {
    // (A copy of this page's own: one object kept from the game's page would keep all of that game in memory.)
    const m = JSON.parse(JSON.stringify(said));
    if (what === 'loaded') {
      s.load = { ...m.load, ...s.load, files: asks.count };
      run.game ??= m.game;
    } else if (what === 'place') {
      if (m.copy !== s.row) throw new Error(`the page shows ${m.copy}, not ${s.row}`);
      const { picture, ...place } = m.place;
      // (`later`: the files asked for since the copy had loaded: a place that still waits for some isn't what a player sees.)
      if (!s.places.some((p) => p.k === place.k)) s.places.push({ ...place, later: asks.count - s.load.files });
      if (picture) await paste(s.row, place.k, picture).catch(() => {});
    } else if (what === 'note' && s.notes.length < 40) s.notes.push(`${new Date().toISOString()} ${String(m.what).slice(0, 500)}`);
    save();
    return {};
  }
  window.phone = { files, asks, step: { step: i, copy: s.row, level: s.level, places: PLACES, from: s.places.length, pictures: s.round === 1, map, send: take } };
  const how = await new Promise((ok) => {
    let quiet = 0;
    const end = (it) => { clearInterval(watch); removeEventListener('message', hear); ok(it); };
    const hear = (e) => {
      const m = e.data;
      if (e.origin !== location.origin || !m?.phone || m.step !== i) return;
      quiet = 0;
      if (m.at !== undefined) show(i, m.at);
      if (m.done) end({ ended: 'done' });
      if (m.failed) end({ ended: 'failed', why: m.failed });
    };
    addEventListener('message', hear);
    // (Counted in looks, not by the clock: a long load holds up this page's own timers as well.)
    const watch = setInterval(() => { if (!document.hidden && ++quiet > 90) end({ ended: 'silent', why: 'the game said nothing for 90 s' }); }, 1000);
    frame = document.createElement('iframe');
    frame.allow = 'autoplay';
    frame.title = 'The game';
    frame.src = `${AT}game/play.html?offline=${KIT.map}&test=1&god=1&firstlaunch=1&music=0${row.query ? `&${row.query}` : ''}`;
    lay();
    stage.append(frame);
  });
  try { frame.contentWindow.PHONE?.leave?.(); } catch { /* gone already */ }
  frame.remove();
  frame = null;
  window.phone = null;
  if (asks.missing.size) s.notes.push(`${new Date().toISOString()} not in this page: ${[...asks.missing].slice(0, 40).join(' ')}`);
  return how;
}

/** Whether this phone gives a page 3D graphics at all just now. */
function draws() {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}

async function go(again) {
  if (!draws()) return begin('This phone gives the page no 3D graphics just now. Close the other apps and tabs, open this page again, then tap Start.');
  awake();
  const hz = again ? null : await pace();
  if (!again && finger && hz < 45 && !go.slow) {
    go.slow = true;
    return begin(`This phone draws only ${hz} pictures a second just now, so it is probably saving power. Switch Low Power Mode off (Settings, Battery), then tap Start again.`);
  }
  if (again) {
    const s = run.steps[next()];
    if (s?.state === 'running') stumble(s, `the page was opened again, ${s.places.length} of ${PLACES.length} places were measured`);
    // (What was saved before may not have reached the store.)
    run.steps.forEach((s, i) => s.places.length && keepStep(i));
  } else run = fresh({ agent: navigator.userAgent, screen: [screen.width, screen.height], dpr: devicePixelRatio, page: [innerWidth, innerHeight], pace: hz, finger, cores: navigator.hardwareConcurrency ?? null, secure: isSecureContext });
  save();
  sheet.style.background = '';
  fetching(0);
  await unpack(fetching);
  run.phone.film = film_ok;
  keepRun();
  let i = next();
  t0.at = performance.now();
  t0.places = Math.max(0, i) * PLACES.length + (run.steps[i]?.places.length ?? 0);
  for (; i >= 0; i = next()) {
    const s = run.steps[i];
    s.state = 'running';
    save();
    const how = await play(i);
    if (how.ended === 'done' && s.places.length === PLACES.length) s.state = 'done';
    else stumble(s, String(how.why ?? how.ended).slice(0, 300));
    run.table = table(KIT, run);
    save();
    keepStep(i);
    if (s.round === 1) keepPictures(s.row);
    keepRun();
    // (A breath, so that the last copy's memory is free before the next one loads.)
    await sleep(2500);
  }
  run.ended = new Date().toISOString();
  save();
  keepRun();
  film.pause();
  results();
}
const start = (again) => go(again).catch((e) => begin(`It stopped: ${e?.message ?? e}. Look whether the phone is in the Wi-Fi, then tap Start again.`));

function begin(warning) {
  sheet.style.background = '#0b0f1a';
  sheet.innerHTML = `<h1>${esc(PART.title)}</h1>
    <p>${KIT.intro ? esc(KIT.intro) : `This phone draws ${PLACES.length} places of St. Jasper's in ${['no', 'one', 'two', 'three', 'four', 'five', 'six'][ROWS.length] ?? ROWS.length} versions of the map${KIT.rounds > 1 ? ', each version twice,' : ''} and measures by itself.`} It takes about ${KIT.minutes} minutes; that is a guess.</p>
    <ul><li>Use Wi-Fi: it first loads ${KIT.megabytes} MB.</li><li>Unplug the phone and keep it out of the sun: a warm phone is slower.</li><li>Low Power Mode off, other apps closed.</li><li>After Start, put it down and leave it alone.</li></ul>${KIT.note ? `<p class="dim">${esc(KIT.note)}</p>` : ''}
    <p id="warn" class="warn" ${warning ? '' : 'hidden'}>${esc(warning ?? '')}</p><button id="start">Start</button>`;
  if (!finger && !warning && !KIT.desk) {
    const w = document.getElementById('warn');
    w.hidden = false;
    w.textContent = 'This is not a phone. Open this page on the phone: its numbers are the ones we need.';
  }
  others();
  document.getElementById('start').addEventListener('click', () => start(!!(run && !run.ended && Date.now() - run.heard < 3600e3)));
}
if (run?.ended) {
  // (What was saved before may not have reached the store.)
  run.steps.forEach((_, i) => keepStep(i));
  keepRun();
  results();
} else begin();
// Opened again in the middle of a run (a phone that runs out of memory loads its page again by itself): on, without a finger.
if (run && !run.ended && Date.now() - run.heard < 600e3) setTimeout(() => document.getElementById('start') && start(true), 4000);
