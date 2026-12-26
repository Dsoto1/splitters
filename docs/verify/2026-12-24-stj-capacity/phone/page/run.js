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
/** What the page is open on. Some parts, and some rows of a part, are for one of the two only (`on`). */
const ME = finger ? 'phone' : 'computer';
const HERE = finger ? 'phone' : 'desk';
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
        if (/One moment/.test(sheet.textContent)) sheet.innerHTML = `<h1>Phone test</h1><p class="warn">${esc(why)}. Look whether the ${ME} is online, then open this page again.</p>`;
        throw new Error(why);
      }
      await sleep(1000 * 2 ** i);
    }
  }
}
const kept = (p) => { try { const r = JSON.parse(localStorage.getItem(`phone-test.${p.id}`)); return r?.kit === p.made ? r : null; } catch { return null; /* nothing kept, or not allowed to look */ } };
// (`over`: measured, its game has made room for the next parts. Its runs are still shown, on every machine: earlier().)
const ALL = JSON.parse(await get('parts.json'));
const OVER = ALL.filter((p) => p.over);
const PARTS = ALL.filter((p) => !p.over && (!p.on || p.on === HERE));
if (!PARTS.length) PARTS.push(...ALL.filter((p) => !p.over));
/** The part that was chosen, else one that stopped halfway, else the first one not yet done, else (all done) the first. */
const asked = new URL(import.meta.url).searchParams;
/** This part begins by itself: the one before it has just ended, after the same tap. */
const GOES_ON = asked.has('on');
const PART = PARTS.find((p) => p.id === asked.get('part')) ?? PARTS.find((p) => kept(p) && !kept(p).ended) ?? PARTS.find((p) => !kept(p)) ?? PARTS[0];
const AT = `${PART.id}/`;
const KIT = JSON.parse(await get(`${AT}kit.json`));
const ROWS = KIT.rows.filter((r) => !r.on || r.on.includes(HERE));
/** What a row is measured at: the part's places, or (`own`) whatever the players' own cameras see, several views on one screen. */
const OWN = [{ name: 'the players\' own views', own: true }];
const placesOf = (row) => (row.own ? OWN : KIT.places);
/** One table for each kind of place: only what was measured at the same places stands side by side. */
const tables = () => [[KIT.places, ROWS.filter((r) => !r.own)], [OWN, ROWS.filter((r) => r.own)]].flatMap(([places, rows]) => (rows.length ? table({ ...KIT, places, rows }, run) : []));
const rowOf = (id) => ROWS.find((r) => r.id === id);
const due = (p) => !kept(p)?.ended;
/** What one tap on Start plays, one part after the other: this one, then every other that isn't done yet. */
const KITS = [KIT, ...await Promise.all(PARTS.filter((p) => p !== PART && due(p)).map(async (p) => JSON.parse(await get(`${p.id}/kit.json`))))];
/** About how long a part takes: what a phone needed for a load and for a place (results-2026-12-25.md). */
const seconds = (kit) => (kit.rounds ?? 2) * kit.rows.filter((r) => !r.on || r.on.includes(HERE)).reduce((n, r) => n + (kit.load ?? 21) + (r.own ? 1 : kit.places.length), 0);

// ---------------------------------------------------------------- the run

/** A step is left out after this many starts that came to nothing (a phone that runs out of memory loads the page again by itself). */
const TRIES = 3;
let run = kept(PART);
/** Only this part: it was asked for once more. */
let alone = false;
const save = () => {
  run.heard = Date.now();
  try { localStorage.setItem(`phone-test.${PART.id}`, JSON.stringify(run)); } catch { /* the store has every finished step */ }
};
/** Every copy once, then every copy again in the opposite order: a phone that warms up slows them all alike. */
const fresh = (phone) => ({
  id: new Date().toISOString().slice(0, 19).replace(/\D/g, ''), part: PART.id, kit: KIT.made, commit: KIT.commit, of: KIT.places.length, started: new Date().toISOString(), ended: null, phone, game: null, table: null,
  steps: [...ROWS, ...(KIT.rounds > 1 ? [...ROWS].reverse() : [])].map((r, i) => ({ row: r.id, level: (HERE === 'desk' && KIT.level) || 'own', round: i < ROWS.length ? 1 : 2, state: 'waiting', tries: 0, load: null, places: [], notes: [] })),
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
/** What still has to go there, from every part played in this page. */
const post = (globalThis.phonePost ??= { unsent: new Map(), sending: null, trouble: '' });
const deliver = () => (post.sending ??= send().finally(() => (post.sending = null)));
function keep(name, body) {
  post.unsent.set(name, JSON.parse(JSON.stringify(body)));
  return deliver();
}
async function send() {
  const db = await store;
  if (!db) return void (post.trouble = 'this view has no store');
  for (let tries = 0; post.unsent.size && tries < 6; ) {
    const [name, body] = post.unsent.entries().next().value;
    try {
      await db.doc(name).set(body);
      if (post.unsent.get(name) === body) post.unsent.delete(name);
      tries = 0;
    } catch (e) {
      post.trouble = String(e?.code ?? e?.message ?? e);
      await sleep(400 * 2 ** ++tries);
    }
  }
}
/** The finished runs the store holds, from every machine, the oldest first. (Nothing: no store, or no answer.) */
const stored = (async () => {
  const db = await Promise.race([store, sleep(60_000)]);
  const got = await Promise.race([db?.collection('runs').get(), sleep(15_000)]);
  return (got?.docs ?? []).map((d) => d.data()).filter((r) => r?.ended && Array.isArray(r.steps) && Array.isArray(r.table)).sort((a, b) => String(a.started).localeCompare(String(b.started)));
})().catch(() => []);
function keepRun(r = run) {
  const { steps, ...rest } = r;
  return keep(`runs/${r.id}`, { ...rest, steps: steps.map(({ places, ...s }) => ({ ...s, places: places.length })) });
}
const keepStep = (i, r = run) => keep(`steps/${r.id}-${i}`, { run: r.id, step: i, ...r.steps[i] });

/** What the phone really drew, small, all places of a copy on one picture. */
const TILE = [200, Math.round((200 * Math.min(screen.width, screen.height)) / Math.max(screen.width, screen.height))];
const ACROSS = 6;
let small = null;
async function paste(copy, k, picture) {
  if (small?.copy !== copy) {
    const canvas = document.createElement('canvas');
    canvas.width = TILE[0] * ACROSS;
    canvas.height = TILE[1] * Math.ceil(placesOf(rowOf(copy)).length / ACROSS);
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
/** Which of the page's parts this is, when there are more. */
const WHICH = PARTS.length > 1 ? `test ${PARTS.indexOf(PART) + 1} of ${PARTS.length}` : '';
/** Places measured before step `i`, or in all steps. */
const placesUpTo = (i = run.steps.length) => run.steps.slice(0, i).reduce((n, s) => n + placesOf(rowOf(s.row)).length, 0);
function show(i, at, state) {
  const s = run.steps[i];
  const of = placesOf(rowOf(s.row)).length;
  const before = placesUpTo(i) + at;
  const all = placesUpTo();
  // (How long it still takes, from what it took so far; the first load alone says too little.)
  const got = before - t0.places;
  const left = got >= 5 ? Math.max(1, Math.round((((performance.now() - t0.at) / 1000 / got) * (all - before) + (alone ? [] : KITS.slice(1)).reduce((n, k) => n + seconds(k), 0)) / 60)) : null;
  sheet.innerHTML = `<h1>Measuring</h1><p>${finger ? 'You can put the phone down now.' : 'Leave this window in front, as large as it is.'} It says when it is done.</p>
    <div class="bar"><i style="width:${((100 * before) / all).toFixed(1)}%"></i></div>
    <p>${WHICH ? `${esc(PART.title)}, ${WHICH}<br>` : ''}${esc(rowOf(s.row).label)}, round ${s.round} of ${KIT.rounds}<br>${state ?? `Place ${Math.min(at + 1, of)} of ${of}`}</p>
    <p class="dim">${left ? `About ${left} ${left === 1 ? 'minute' : 'minutes'} left. ` : ''}If the screen goes dark, wake it: it goes on where it was.</p>`;
}
function fetching(part) {
  sheet.innerHTML = `<h1>Loading the game</h1><p>${WHICH ? `${esc(PART.title)}, ${WHICH}. ` : ''}Only once. After that the ${ME} works alone.</p><div class="bar"><i style="width:${(100 * part).toFixed(0)}%"></i></div>`;
}
/** Stops the count to the next part (results()): whatever is chosen, it no longer begins by itself. */
let halt = () => {};
const button = (text, does) => {
  const b = document.createElement('button');
  b.className = 'quiet';
  b.textContent = text;
  b.addEventListener('click', () => { halt(); does(); });
  sheet.append(document.createElement('p'), b);
};
/** Another part of the page, or this one afresh. (The same script under another address: it starts anew.) `on`: it begins by itself. */
const turnTo = (p, on = false) => import(`./run.js?part=${p.id}${on ? '&on=1' : ''}&n=${Date.now()}`);
/** The page's other parts, a button each (at the start only those that are done: the tap plays the rest), and what was measured in a part that is over. */
function others(starting) {
  for (const p of PARTS) if (p !== PART && (!starting || kept(p)?.ended)) button(`${p.title}${kept(p)?.ended ? ' (done)' : ''}`, () => turnTo(p));
  const here = sheet.firstElementChild;
  stored.then((all) => {
    for (const p of OVER) {
      const runs = all.filter((r) => (r.part ?? 'map') === p.id);
      if (!runs.length && kept(p)?.ended) runs.push(kept(p));
      // (Only while the page still shows what it showed when it asked.)
      if (runs.length && sheet.firstElementChild === here) button(`${p.title}: ${runs.length === 1 ? 'one run' : `${runs.length} runs`}`, () => earlier(p, runs));
    }
  });
}
/** What was measured in a part that is over, run by run. */
function earlier(p, runs) {
  sheet.innerHTML = `<h1>${esc(p.title)}</h1>${p.note ? `<p>${esc(p.note)}</p>` : ''}${runs.map((r) => `<h2>${esc(new Date(r.started).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}, on a ${r.phone?.finger === false ? 'computer' : 'phone'}</h2>${report(r)}`).join('')}`;
  button('Back', () => turnTo(PART));
}
const pc = (x) => `${Math.abs(x) < 0.005 ? '' : x > 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(0)} %`;
/** A finished run's tables, or that nothing came of it and why. */
function report(r) {
  const machine = r.phone?.finger === false ? 'computer' : 'phone';
  if (!r.steps.some((s) => s.places.length ?? s.places)) {
    const why = r.steps.flatMap((s) => s.notes ?? []).findLast((n) => / start lost: /.test(n))?.replace(/^.*? start lost: /, '');
    return `<p class="warn">The game didn't start on this ${machine}${why ? ` (${esc(why)})` : ''}. Please tell us; there is nothing more to do here.</p>`;
  }
  // (Without a name of its own a row stands beside the first one. That is said where other rows stand beside others.)
  const beside = (t, q, i) => q.against ?? (i && t.rows.some((x) => x.against) ? t.rows[0].label : null);
  return (r.table ?? []).map((t) => t.places ? `
    <p class="dim">${esc(t.level)}, ${Number(t.places)} ${t.places === 1 ? 'place' : 'places'}. How long the ${machine} needs for one finished picture. 60 a second need 16.7 ms or less.${t.fast ? ` ${Number(t.fast)} of the measurements are left out: the ${machine} itself ran faster for a moment.` : ''}</p>
    <div class="wide"><table><tr><th></th><th>ms</th><th>change</th><th>slowest place</th><th>below 60 a second</th></tr>${t.rows.map((q, i) => !q.ms ? `<tr><td>${esc(q.label)}</td><td colspan="4">couldn't be measured</td></tr>` : `<tr><td>${esc(q.label)}${beside(t, q, i) ? `<br><span class="dim">beside "${esc(beside(t, q, i))}"</span>` : ''}</td><td>${q.ms.toFixed(1)}</td><td>${q.against || i ? pc(q.more) : ''}</td><td>${q.worst.ms.toFixed(1)}</td><td>${Number(q.over60)} of ${Number(t.places)}</td></tr>`).join('')}</table></div>${t.rows.some((q) => q.walk) ? `<p class="dim">${esc(t.rows.find((q) => q.walk).walk.place)}, longest picture: ${t.rows.filter((q) => q.walk).map((q) => `${esc(q.label)} ${q.walk.most.toFixed(0)} ms`).join('; ')}.</p>` : ''}${t.rows.some((q) => q.load?.length) ? `<p class="dim">Loading: ${t.rows.filter((q) => q.load?.length).map((q) => `${esc(q.label)} ${(q.load.reduce((a, b) => a + b, 0) / q.load.length).toFixed(1)} s`).join('; ')}.</p>` : ''}` : `<p>${esc(t.level)}: not every version could be measured.</p>`).join('');
}
/** The tables of what this machine has measured. `more`: the part that comes next by itself, on a computer: somebody may stop here and has answered this one. */
function results(more) {
  sheet.style.background = '#0b0f1a';
  const done = PARTS.map((p) => [p, p === PART ? run : kept(p)]).filter(([, r]) => r?.ended);
  const some = done.some(([, r]) => r.steps.some((s) => s.places.length));
  sheet.innerHTML = `<h1>${some ? 'Done' : 'Nothing could be measured'}</h1>${more ? `<div id="next"><p>${esc(more.title)} comes next${KITS[1] ? `, about ${minutes(KITS[1])}` : ''}. It begins by itself in <span>30</span> seconds. You can also stop here.</p>
    <p><button id="now">Go on now</button> <button id="stop" class="quiet">Stop here</button></p></div>` : ''}<p id="saved">Saving the numbers.</p>${finger && some && !more ? done.filter(([p]) => p.elsewhere).map(([p]) => `<p>${esc(p.elsewhere)}</p>`).join('') : ''}${done.map(([p, r]) => `${done.length > 1 || more ? `<h2>${esc(p.title)}</h2>` : ''}${report(r)}`).join('')}
    <button id="again" class="quiet">${PARTS.length > 1 ? `Measure "${esc(PART.title)}" once more` : 'Measure once more'}</button>`;
  let count = null;
  halt = () => { clearInterval(count); document.getElementById('next')?.remove(); };
  if (more) {
    let left = 30;
    const goOn = () => { halt(); turnTo(more, true); };
    count = setInterval(() => { if (--left <= 0) return goOn(); const n = document.querySelector('#next span'); if (n) n.textContent = left; }, 1000);
    document.getElementById('now').addEventListener('click', goOn);
    document.getElementById('stop').addEventListener('click', () => { halt(); film.pause(); });
  }
  document.getElementById('again').addEventListener('click', () => { halt(); alone = true; start(false); });
  others();
  const said = () => {
    const p = document.getElementById('saved');
    if (!p) return;
    if (!post.unsent.size) return void (p.textContent = `The numbers are saved, there is nothing to send. ${document.getElementById('next') ? '' : `You can close this page${finger ? ' and put the phone away' : ''}.`}`);
    p.innerHTML = `<span class="warn">The numbers could not be saved (${esc(post.trouble)}). Please try again, or take a picture of this table.</span><br><button id="save" class="quiet">Save again</button>`;
    document.getElementById('save').addEventListener('click', () => { p.textContent = 'Saving the numbers.'; deliver().then(said); });
  };
  (post.sending ?? Promise.resolve()).then(said);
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
  window.phone = { files, asks, step: { step: i, copy: s.row, level: s.level, places: placesOf(row), from: s.places.length, pictures: s.round === 1, map, send: take, ...(row.stage ? { stage: row.stage, others: !!row.others } : {}) } };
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
    frame.src = `${AT}${row.game ?? 'game'}/play.html?offline=${KIT.map}&test=1&god=1&firstlaunch=1&music=0${row.query ? `&${row.query}` : ''}`;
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

/** What the owner said of the phone's power saving when they started: 'off', 'on' or 'unknown'. (A page that loads itself again has it still.) */
const SAID = 'phone-test.saving';
const saving = () => { try { const s = JSON.parse(localStorage.getItem(SAID)); return Date.now() - s.at < 3 * 3600e3 ? s.said : null; } catch { return null; } };

async function go(again) {
  if (!draws()) return begin(`This ${ME} gives the page no 3D graphics just now. Close the other apps and tabs, open this page again, then tap Start.`);
  awake();
  const hz = again ? null : await pace();
  if (!again && !GOES_ON && finger && hz < 45 && !go.slow) {
    go.slow = true;
    return begin(`This phone draws only ${hz} pictures a second just now, so it is probably saving power. Switch power saving off (Settings, Battery), then start again.`);
  }
  if (again) {
    const s = run.steps[next()];
    if (s?.state === 'running') stumble(s, `the page was opened again, ${s.places.length} of ${placesOf(rowOf(s.row)).length} places were measured`);
    // (What was saved before may not have reached the store.)
    run.steps.forEach((s, i) => s.places.length && keepStep(i));
  } else run = fresh({ agent: navigator.userAgent, screen: [screen.width, screen.height], dpr: devicePixelRatio, page: [innerWidth, innerHeight], pace: hz, finger, ...(finger ? { saving: saving(), net: navigator.connection?.type ?? null } : {}), cores: navigator.hardwareConcurrency ?? null, secure: isSecureContext });
  save();
  sheet.style.background = '';
  fetching(0);
  await unpack(fetching);
  run.phone.film = film_ok;
  keepRun();
  let i = next();
  t0.at = performance.now();
  t0.places = placesUpTo(Math.max(0, i)) + (run.steps[i]?.places.length ?? 0);
  for (; i >= 0; i = next()) {
    const s = run.steps[i];
    s.state = 'running';
    save();
    const how = await play(i);
    if (how.ended === 'done' && s.places.length === placesOf(rowOf(s.row)).length) s.state = 'done';
    else stumble(s, String(how.why ?? how.ended).slice(0, 300));
    run.table = tables();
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
  for (const f of files.values()) URL.revokeObjectURL(f.url);
  files.clear();
  const more = alone ? null : PARTS.find((p) => p !== PART && due(p));
  // (The phone lies there and goes on. At a computer somebody may want to stop: the first table stands before the next part begins.)
  if (more && finger) return void turnTo(more, true);
  if (!more) film.pause();
  results(more);
}
const start = (again) => go(again).catch((e) => begin(`It stopped: ${e?.message ?? e}. Look whether the ${ME} is online, then start again.`));

const minutes = (kit) => { const n = Math.max(1, Math.round(seconds(kit) / 60)); return `${n} ${n === 1 ? 'minute' : 'minutes'}`; };
/** Packs this phone has on its shelf already, from an earlier test. */
const shelved = new Set((await onShelf('readonly', (s) => s.getAllKeys())) ?? []);
/** How much the parts still have to load, in MB. */
const megabytes = () => {
  const packs = new Map(KITS.flatMap((k, i) => k.packs.map((p) => [p.shelf ?? `${[PART, ...PARTS.filter((q) => q !== PART && due(q))][i].id}/${p.id}`, p.bytes])));
  let n = KITS.reduce((m, k) => m + (k.scripts ?? 0), 0);
  for (const [key, bytes] of packs) if (!shelved.has(key)) n += (bytes * 4) / 3;
  return Math.max(5, Math.round(n / 1e6 / 5) * 5);
};
const begun = () => run && !run.ended && Date.now() - run.heard < 3600e3;
function begin(warning) {
  sheet.style.background = '#0b0f1a';
  const all = Math.max(2, Math.ceil(KITS.reduce((n, k) => n + seconds(k), 0) / 60) + 1);
  const count = ['', 'one', 'two', 'three', 'four', 'five'][KITS.length] ?? KITS.length;
  const mb = megabytes();
  // (Asked once, at the start: a run that goes on after a break has its answer.)
  const asks = finger && !begun();
  sheet.innerHTML = `<h1>${KITS.length > 1 ? 'Phone test' : esc(PART.title)}</h1>
    ${KITS.length > 1 ? `<p>The ${ME} draws and measures ${count} things by itself, one after the other:</p><ol>${KITS.map((k) => `<li>${esc((finger ? null : k.aboutDesk) ?? k.about ?? k.intro)}: about ${minutes(k)}</li>`).join('')}</ol><p>` : `<p>${esc(KIT.intro)} `}It takes about ${all} minutes in all, with loading; that is a guess.${!finger && KITS.length > 1 ? ' After the first you see its numbers and can stop.' : ''}${finger ? '' : ' On the phone this page plays a test of its own.'}</p>
    <ul>${finger ? `<li>Switch power saving off (Settings, Battery), and Wi-Fi is better: it first loads ${mb} MB.</li><li>Unplug the phone and keep it out of the sun: a warm phone is slower.</li><li>Close the other apps. Then start, put the phone down and leave it alone.</li>` : `<li>It first loads ${mb} MB.</li><li>Make this window as large as the screen, close other programs, plug a laptop in.</li><li>After Start, leave the window in front and the mouse alone.</li>`}</ul>${KIT.note ? `<p class="dim">${esc(KIT.note)}</p>` : ''}
    <p id="warn" class="warn" ${warning ? '' : 'hidden'}>${esc(warning ?? '')}</p>${asks ? `<p><b>Is power saving off now?</b></p>
    <p><button id="start" data-saving="off">Yes, it is off: start</button></p><p><button class="quiet" data-saving="on">No, it is on: start anyway</button></p><p><button class="quiet" data-saving="unknown">I don't know: start</button></p>` : `<button id="start">${begun() ? 'Go on' : 'Start'}</button>`}`;
  if (!finger && !warning && !KIT.level) {
    const w = document.getElementById('warn');
    w.hidden = false;
    w.textContent = 'This is not a phone. Open this page on the phone: its numbers are the ones we need.';
  }
  others(true);
  for (const b of asks ? sheet.querySelectorAll('[data-saving]') : [document.getElementById('start')]) b.addEventListener('click', () => {
    if (b.dataset.saving) try { localStorage.setItem(SAID, JSON.stringify({ said: b.dataset.saving, at: Date.now() })); } catch { /* it stays unknown */ }
    start(!!begun());
  });
}
if (GOES_ON) start(!!begun());
else if (run?.ended) {
  // (What was saved before may not have reached the store.)
  for (const r of PARTS.map(kept)) if (r?.ended) { r.steps.forEach((_, i) => keepStep(i, r)); keepRun(r); }
  results();
} else begin();
// Opened again in the middle of a run (a phone that runs out of memory loads its page again by itself): on, without a finger.
if (!GOES_ON && run && !run.ended && Date.now() - run.heard < 600e3) setTimeout(() => document.getElementById('start') && start(true), 4000);
