// menuCompare.mjs: our menu screens against the owner's reference pictures (docs/design/MENU_REDESIGN.md).
//
//   node tools/dev/menuCompare.mjs <url of a served client build> <out folder> [--screens match-setup,bots,…] [--sizes desktop,phone]
//
// It opens the menu with the reference's own choice (Sandgate, Team Deathmatch, 8v8, 15 normal bots, Balam, level 4; its nine maps
// moved to the front of our longer list, and so its twelve portraits), at 1024 × 576
// and on a touch page 390 wide with the whole page's height, both at one pixel a pixel, fonts and pictures in, motion held still. Then:
//   ref/, ours/            the two pictures (the reference comes out of git, from the pinned commit: it is never changed)
//   side/, overlay/        one beside the other; one over the other at half strength
//   report.txt, .json      label by label how far ours stands from the reference's: the shift, the width, the ink colour; box by box
//                          how far each edge stands from the reference's; what isn't there in the reference
// The pictures are the specification, so the report only says where to look: a label it can't find is new, reworded or far off.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';

export const REFERENCE = { commit: '4de52f8576f886eff2e7957eafb15eb7bc080bf5', dir: 'docs/audits/gpt/menu-reference' };
/** The painted characters' own pictures came a commit later, in the same place. */
const PAINTED = '266e8541860514ef26d56ae08dc5eadcc38b3431';
const SIZES = {
  desktop: { width: 1024, height: 576 },
  phone: { width: 390, height: 844, touch: true },
};
/** In the page: whoever Characters shows stands there, their painting behind them. */
function onStage() {
  const { look, body, fading, heroT } = window.__front.scene;
  return body?.look === look && !fading && heroT > 0.4 && /url/.test(document.querySelector('.c-paint').style.backgroundImage);
}
const CHARACTERS = { open: ['#nav-characters'], ready: '.char-grid:not([aria-busy])', there: onStage };
/** The Armory with the weapon Balam starts with on its stage, and the six the picture lists first. */
const ARMORY = { open: ['#nav-characters', '#char-tab-armory'], ready: '.char-grid:not([aria-busy])', there: () => document.querySelector('.screen.armory').dataset.shown === 'core.spear', first: ['spear', 'arc_caster', 'rifle', 'micro_uzi', 'revolver', 'shotgun'] };
/** That page with one of the painted characters picked to be looked at. */
const painted = (look, files) => ({
  ...CHARACTERS, same: 'characters', commit: PAINTED, open: [...CHARACTERS.open, `.char-tile[data-look="${look}"]`], first: ['aztecjaguar', 't350', 'crewpilot', 'flamingo', 'crystalalien', 'eagleclan', 'cyberlion', 'gladiator', 'elephantwarrior', 'chimp', 'fennec', 'astronaut'],
  ...Object.fromEntries(Object.entries(files).map(([size, f]) => [size, `portraits/${f}`])),
});
/** The screens: the picture's name for each size, and how to get there from the main menu (`state`: what this one has stored beside the others' choice). */
export const SCREENS = {
  'match-setup': { desktop: 'match-setup.jpg', phone: 'match-setup-mobile.jpg', open: ['#nav-play'] },
  bots: { desktop: 'bots.jpg', open: ['#nav-play', '#setup-tab-bots'] },
  rules: { desktop: 'rules.jpg', open: ['#nav-play', '#setup-tab-rules'] },
  presets: { desktop: 'presets.jpg', open: ['#nav-play', '#setup-tab-presets'] },
  // (With the unlocks on, as the reference has them: level 4, so Fort Wars and Disc Arena are still locked.)
  modes: { desktop: 'modes.jpg', phone: 'modes-mobile.jpg', open: ['#nav-play', '#change-mode'], ready: '.mode-browser', query: '&unlocks=1' },
  // (`there`: waited for as well, the live figure on its stage with its painting behind it.)
  characters: { ...CHARACTERS, desktop: 'characters.jpg', phone: 'characters-mobile.jpg' },
  // The same page (`same`: menuSizes.mjs leaves these out) with the figure turned about a quarter, and with the other painted characters shown, Balam still yours.
  inspect: { ...CHARACTERS, same: 'characters', desktop: 'inspect.jpg', phone: 'inspect-mobile.jpg', turn: 1.5 },
  juno: painted('core.crewpilot', { desktop: 'selector-juno.jpg' }),
  rio: painted('core.flamingo', { desktop: 'selector-rio.jpg', phone: 'selector-rio-mobile.jpg' }),
  't-350': painted('core.t350', { desktop: 'selector-t-350.jpg' }),
  quartzanox: painted('core.crystalalien', { desktop: 'selector-quartzanox.jpg' }),
  armory: { ...ARMORY, desktop: 'armory.jpg' },
  // (The first sector, nothing won; its mission's own map behind it, where the picture has a painting.)
  story: { desktop: 'story.jpg', phone: 'story-mobile.jpg', open: ['#nav-story'], ready: '.t-panel', there: () => !!document.querySelector('.t-scene img')?.complete },
  // (What the menu opens on, with a match to play again, as the picture has it.)
  home: { desktop: 'home.jpg', phone: 'home-mobile.jpg', open: [], ready: '.h-card', there: () => !!document.querySelector('.h-art img')?.naturalWidth, state: { 'tiletrigger.quickPlay': { mode: 'core.tdm', last: 'sandgate', plays: 5, size: { players: 16, teams: [8, 8] } } } },
};
/** What the reference shows: the same match, the same player. */
const STATE = {
  'cs.arcade': { map: 'sandgate', mode: 'core.tdm', bots: 15, skill: 'normal', scoreLimit: 120, minutes: 15, teams: [8, 8], scoreAuto: true, timeAuto: true },
  'tiletrigger.charFavs': ['core.crewpilot'],
  'tiletrigger.quickPlay': { plays: 3 },
  'tiletrigger.career': { matches: 0, wins: 0, kills: 120, deaths: 0, shots: 0, hits: 0, headshots: 0, bestStreak: 0, seconds: 0, weaponKills: {}, points: 1700, modes: {}, weaponRounds: {}, history: [] },
};
const QUERY = '?test=1&look=core.aztecjaguar&name=Player%201';
/** The nine maps the reference's cards show. Our list is the real one (more maps, featured ones first), so only here they come first. */
const CARDS = ['sandgate', 'neon_spire', 'cinder_foundry', 'halcyon_station', 'runway_nine', 'iron_coast', 'primeval_park', 'mercy_ward', 'crossroads'];
/** The same for the twelve portraits it shows on Characters (`first`: another twelve). */
const PORTRAITS = ['aztecjaguar', 'anubis', 'crewpilot', 'chimp', 'astronaut', 'eagleclan', 'cyberlion', 'gladiator', 'elephantwarrior', 'flamingo', 'fennec', 'crystalalien'];
/** How far a label may stand from the reference's and still be found, and what the report calls right. */
const REACH = 14;
const RIGHT = 1.25;
/** The same for a box's edge. (The reference was drawn at a fraction of its size, so its lines lie between two pixels: half of one is as near as ours can come.) */
const EDGE = 0.75;

/** In the page: every line of text on screen with its box and type, and every box that draws an edge. */
function describePage() {
  const root = document.querySelector('#menu .screen') ?? document.getElementById('menu');
  const shown = (el) => {
    let box = { l: 0, t: 0, r: innerWidth, b: innerHeight };
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) < 0.05) return null;
      if (e !== el && /auto|scroll|hidden|clip/.test(s.overflow + s.overflowX + s.overflowY)) {
        const r = e.getBoundingClientRect();
        box = { l: Math.max(box.l, r.left), t: Math.max(box.t, r.top), r: Math.min(box.r, r.right), b: Math.min(box.b, r.bottom) };
      }
    }
    return box;
  };
  const pen = document.createElement('canvas').getContext('2d');
  const inside = (r, c) => c && r.left >= c.l - 1 && r.right <= c.r + 1 && r.top >= c.t - 1 && r.bottom <= c.b + 1;
  const where = [root, ...document.querySelectorAll('#menu > :not(.screen)')];
  const texts = [];
  const boxes = [];
  const seen = new Set();
  const fields = new Set();
  for (const part of where) {
    const walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const s = n.textContent.replace(/\s+/g, ' ').trim();
      const p = n.parentElement;
      // (What a folded section holds has a box too, but isn't drawn.)
      if (!s || seen.has(n) || !p.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) continue;
      seen.add(n);
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()];
      const c = shown(p);
      const st = getComputedStyle(p);
      for (const r of rects) if (r.width > 2 && r.height > 4 && inside(r, c)) texts.push({ text: rects.length > 1 ? `${s.slice(0, 24)}…` : s, x: r.x, y: r.y, w: r.width, h: r.height, font: st.fontFamily.split(',')[0].replace(/["']/g, ''), size: parseFloat(st.fontSize), weight: st.fontWeight });
    }
    // A number typed into a field is no text of the page: where it stands in the middle of its box, by its font.
    for (const el of part.querySelectorAll('input[type="number"]')) {
      if (fields.has(el) || !el.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) continue;
      const st = getComputedStyle(el);
      const size = parseFloat(st.fontSize);
      pen.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
      const w = pen.measureText(el.value).width;
      const b = el.getBoundingClientRect();
      const r = new DOMRect(b.x + (b.width - w) / 2, b.y + (b.height - size) / 2, w, size);
      fields.add(el);
      if (inside(r, shown(el))) texts.push({ text: el.value, x: r.x, y: r.y, w: r.width, h: r.height, font: st.fontFamily.split(',')[0].replace(/["']/g, ''), size, weight: st.fontWeight });
    }
    for (const el of [part, ...part.querySelectorAll('*')]) {
      if (seen.has(el) || !el.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) continue;
      seen.add(el);
      const st = getComputedStyle(el);
      const line = ['Top', 'Right', 'Bottom', 'Left'].some((d) => parseFloat(st[`border${d}Width`]) > 0 && st[`border${d}Style`] !== 'none' && !/, 0\)$|transparent/.test(st[`border${d}Color`]));
      if (!line && (/^rgba\(0, 0, 0, 0\)$|transparent/.test(st.backgroundColor) && st.backgroundImage === 'none') && el.tagName !== 'IMG') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 14 || r.height < 14 || r.width > innerWidth - 4 || !inside(r, shown(el))) continue;
      boxes.push({ name: el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}`, x: r.x, y: r.y, w: r.width, h: r.height });
    }
  }
  return { texts, boxes };
}

/** A picture as grey levels and colours. */
async function pixels(buffer) {
  const { data, info } = await sharp(buffer).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const grey = new Float32Array(info.width * info.height);
  for (let i = 0; i < grey.length; i++) grey[i] = 0.3 * data[i * 3] + 0.59 * data[i * 3 + 1] + 0.11 * data[i * 3 + 2];
  return { rgb: data, grey, w: info.width, h: info.height };
}

/** Where a piece of ours fits best in the reference: the shift in pixels (a fraction too) and how alike the two are (1 is the same). */
function fit(ours, ref, box, reach = REACH, only = null) {
  const x0 = Math.max(0, Math.round(box.x) - 1);
  const y0 = Math.max(0, Math.round(box.y) - 1);
  const w = Math.min(ours.w - x0, Math.round(box.w) + 2);
  const h = Math.min(ours.h - y0, Math.round(box.h) + 2);
  const n = w * h;
  if (w < 4 || h < 4) return null;
  let m = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m += ours.grey[(y0 + y) * ours.w + x0 + x];
  m /= n;
  let vv = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) vv += (ours.grey[(y0 + y) * ours.w + x0 + x] - m) ** 2;
  if (vv / n < 9) return null;
  const at = (dx, dy) => {
    if (x0 + dx < 0 || y0 + dy < 0 || x0 + dx + w > ref.w || y0 + dy + h > ref.h) return -1;
    let s = 0;
    let ss = 0;
    let c = 0;
    for (let y = 0; y < h; y++) {
      const a = (y0 + y) * ours.w + x0;
      const b = (y0 + dy + y) * ref.w + x0 + dx;
      for (let x = 0; x < w; x++) {
        const r = ref.grey[b + x];
        s += r;
        ss += r * r;
        c += r * (ours.grey[a + x] - m);
      }
    }
    const rr = ss - (s * s) / n;
    return rr < 1 ? -1 : c / Math.sqrt(rr * vv);
  };
  let best = { dx: 0, dy: 0, like: -2 };
  const ys = only === null ? [-reach, reach] : [only - 1, only + 1];
  for (let dy = ys[0]; dy <= ys[1]; dy++) for (let dx = -reach; dx <= reach; dx++) {
    const like = at(dx, dy);
    if (like > best.like + 1e-6 || (Math.abs(like - best.like) < 1e-6 && Math.hypot(dx, dy) < Math.hypot(best.dx, best.dy))) best = { dx, dy, like };
  }
  // The fraction of a pixel, from the neighbours on both sides.
  const part = (a, b, c) => (a - 2 * b + c === 0 ? 0 : Math.max(-0.5, Math.min(0.5, (a - c) / (2 * (a - 2 * b + c)))));
  return { dx: best.dx + part(at(best.dx - 1, best.dy), best.like, at(best.dx + 1, best.dy)), dy: best.dy + part(at(best.dx, best.dy - 1), best.like, at(best.dx, best.dy + 1)), like: best.like, row: best.dy };
}

/** The colour of the ink in a box: the twentieth of its pixels that stands out most from the middle one. */
function ink(p, box) {
  const list = [];
  for (let y = Math.max(0, Math.round(box.y)); y < Math.min(p.h, box.y + box.h); y++) for (let x = Math.max(0, Math.round(box.x)); x < Math.min(p.w, box.x + box.w); x++) list.push([0, 1, 2].map((c) => p.rgb[(y * p.w + x) * 3 + c]));
  if (!list.length) return null;
  const mid = (a) => a.sort((m, n) => m - n)[a.length >> 1];
  const ground = [0, 1, 2].map((c) => mid(list.map((v) => v[c])));
  const far = list.map((v) => [Math.hypot(v[0] - ground[0], v[1] - ground[1], v[2] - ground[2]), v]).sort((a, b) => b[0] - a[0]).slice(0, Math.max(3, Math.round(list.length / 20))).map((v) => v[1]);
  return [0, 1, 2].map((c) => mid(far.map((v) => v[c])));
}
const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/** How far one side of a box of ours has to move to lie on the reference's, to a tenth of a pixel. The brightness across it, averaged along
 *  its middle, is slid over the reference's until the two look alike. Nothing drawn there by us: null; nothing like it in reach: by is null. */
function edge(ours, ref, box, side) {
  const along = side === 'left' || side === 'right';
  const at = Math.round({ left: box.x, right: box.x + box.w, top: box.y, bottom: box.y + box.h }[side]);
  const [start, long] = along ? [box.y, box.h] : [box.x, box.w];
  const from = Math.round(start + long * 0.15);
  const to = Math.round(start + long * 0.85);
  const across = (p) => {
    if (at < 8 || at + 8 >= (along ? p.w : p.h) || from < 0 || to > (along ? p.h : p.w) || to - from < 6) return null;
    return Array.from({ length: 17 }, (_, k) => {
      let s = 0;
      for (let i = from; i < to; i++) s += along ? p.grey[i * p.w + at - 8 + k] : p.grey[(at - 8 + k) * p.w + i];
      return s / (to - from);
    });
  };
  const a = across(ours);
  const b = across(ref);
  if (!a) return null;
  // (Nine pixels across; ours moved by a fraction lies between two of its own.)
  const like = (move) => {
    const m = Array.from({ length: 9 }, (_, k) => { const t = k + 4 - move; const f = t - Math.floor(t); return a[Math.floor(t)] * (1 - f) + (f ? a[Math.floor(t) + 1] * f : 0); });
    const r = b.slice(4, 13);
    const mid = (l) => l.reduce((s, v) => s + v, 0) / 9;
    const [mm, mr] = [mid(m), mid(r)];
    const sum = (f) => m.reduce((s, v, k) => s + f(v - mm, r[k] - mr), 0);
    const [vm, vr] = [sum((x) => x * x), sum((_, y) => y * y)];
    return vm < 18 || vr < 18 ? 0 : sum((x, y) => x * y) / Math.sqrt(vm * vr);
  };
  if (Math.max(...a.slice(4, 13)) - Math.min(...a.slice(4, 13)) < 6) return null;
  if (!b) return { at, by: null, like: 0 };
  const stays = like(0);
  let best = { by: 0, like: stays };
  for (let k = -30; k <= 30; k++) { const v = like(k / 10); if (v > best.like) best = { by: k / 10, like: v }; }
  if (best.like < 0.8) return { at, by: null, like: best.like };
  return { at, by: best.like - stays < 0.05 ? 0 : best.by, like: best.like };
}

/** Two pictures as one, half and half; and beside each other. */
async function sheets(refFile, oursFile, w, h, side, overlay) {
  const cut = (f) => sharp(f).extend({ bottom: 0 }).resize(w, h, { fit: 'contain', position: 'left top', background: '#000000' }).removeAlpha().raw().toBuffer();
  const [a, b] = [await cut(refFile), await cut(oursFile)];
  const half = Buffer.alloc(a.length);
  for (let i = 0; i < a.length; i++) half[i] = (a[i] + b[i]) >> 1;
  const raw = { raw: { width: w, height: h, channels: 3 } };
  await sharp(half, raw).png().toFile(overlay);
  await sharp({ create: { width: w * 2 + 12, height: h, channels: 3, background: '#ff00aa' } }).composite([{ input: await sharp(a, raw).png().toBuffer(), left: 0, top: 0 }, { input: await sharp(b, raw).png().toBuffer(), left: w + 12, top: 0 }]).png().toFile(side);
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}

/** Fonts and pictures in, nothing focused, two thirds of a second to come to rest. */
export const settle = (page) => page.evaluate(async () => {
  document.activeElement?.blur?.();
  await document.fonts.ready;
  await Promise.all([...document.images].filter((i) => i.src && !i.complete).map((i) => new Promise((done) => ((i.onload = i.onerror = done), setTimeout(done, 8000)))));
  await new Promise((done) => setTimeout(done, 700));
});

/** A screen of the menu with the reference's own choice, `v` wide and high (`touch`: a phone or a tablet); motion held still. */
/** (`mode`: this mode, chosen in Change Mode as a player does; `map`: on this map instead of the reference's.) */
export async function openScreen(browser, base, screen, v, mode = null, map = null) {
  const context = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: 1, ...(v.touch ? { isMobile: true, hasTouch: true } : {}) });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // (A phone's notch and home bar, on its side.)
  if (v.notch) await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { left: v.notch, right: v.notch, bottom: 21 } });
  await page.addInitScript((state) => {
    for (const [k, value] of Object.entries(state)) localStorage.setItem(k, JSON.stringify(value));
  }, { ...STATE, ...(map ? { 'cs.arcade': { ...STATE['cs.arcade'], map } } : {}), ...SCREENS[screen].state });
  // (Split screen on a phone or tablet is offered with a controller only.)
  if (v.touch && SCREENS[screen].query?.includes('seats=')) await page.addInitScript(() => { const pad = { id: 'Pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [pad, null, null, null]; });
  await page.goto(`${base}/${QUERY}${SCREENS[screen].query ?? ''}`);
  await page.waitForFunction(() => window.__front && !document.getElementById('menu').hidden, null, { timeout: 60000 });
  const [first, ...rest] = SCREENS[screen].open;
  for (const step of [...(first ? [first] : []), ...(mode ? ['#change-mode', `#arcade-mode-${mode}`, '#mode-take'] : []), ...rest]) {
    await page.waitForSelector(step, { timeout: 30000 });
    // (Custom match's button puts one player at the screen: with `seats` asked for, its page is opened as the couch screen does.)
    await page.evaluate((s) => (s === '#nav-play' && location.search.includes('seats=') ? window.__front.go('play') : document.querySelector(s).click()), step);
  }
  await page.waitForSelector(SCREENS[screen].ready ?? '.setup-body', { timeout: 30000 });
  if (SCREENS[screen].there) await page.waitForFunction(SCREENS[screen].there, null, { timeout: 60000 });
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
  await settle(page);
  return { context, page, errors };
}

async function capture(browser, base, screen, size, file) {
  const v = SIZES[size];
  const { context, page, errors } = await openScreen(browser, base, screen, v);
  await page.evaluate(([keys, ids, turn]) => {
    const list = document.getElementById('map-cards');
    list?.prepend(...keys.map((k) => list.querySelector(`[data-map="${k}"]`)).filter(Boolean));
    const tiles = document.querySelector('.char-sec-tiles');
    tiles?.prepend(...ids.map((l) => document.querySelector(`.char-tile:is([data-look="core.${l}"], [data-weapon="core.${l}"])`)).filter(Boolean));
    // (And the list at its top, where it says "All eras", "Weapons".)
    if (tiles) for (const b of document.querySelector('.screen.armory') ? ['armory-where', 'armory-section-all'] : ['char-eras', 'char-section-all']) document.getElementById(b).click();
    if (turn) window.__front.scene.spin(turn);
  }, [CARDS, SCREENS[screen].first ?? PORTRAITS, SCREENS[screen].turn ?? 0]);
  await settle(page);
  if (v.touch) {
    // The whole page: as tall as what scrolls in it (Characters' list goes on scrolling in its place, as in the picture).
    const more = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('#menu, #menu .screen, #menu .screen :not(.char-grid)')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.clientHeight > innerHeight / 3).map((e) => e.scrollHeight - e.clientHeight)));
    if (more) await page.setViewportSize({ width: v.width, height: v.height + Math.min(3000, more) });
    await settle(page);
  }
  await page.screenshot({ path: file });
  const found = await page.evaluate(describePage);
  await context.close();
  return { ...found, errors };
}

export function compare(ours, ref, found) {
  const labels = found.texts.map((t) => {
    const f = fit(ours, ref, t);
    // (A sign or two look like many things: they have to match better.)
    if (!f || f.like < (t.text.length < 4 ? 0.75 : 0.6)) return { ...t, missing: true, like: f?.like ?? 0 };
    let wide = 0;
    if (t.w > 44) {
      const l = fit(ours, ref, { ...t, w: t.w * 0.4 }, REACH, f.row);
      const r = fit(ours, ref, { ...t, x: t.x + t.w * 0.6, w: t.w * 0.4 }, REACH, f.row);
      if (l && r && l.like > 0.5 && r.like > 0.5) wide = r.dx - l.dx;
    }
    const a = ink(ours, t);
    const b = ink(ref, { x: t.x + f.dx, y: t.y + f.dy, w: t.w, h: t.h });
    return { ...t, dx: f.dx, dy: f.dy, wide, like: f.like, ours: hex(a), ref: hex(b), colour: Math.max(...a.map((v, i) => Math.abs(v - b[i]))) };
  });
  const edges = [];
  for (const b of found.boxes) for (const side of ['left', 'right', 'top', 'bottom']) {
    const e = edge(ours, ref, b, side);
    if (e) edges.push({ name: b.name, side, ...e, box: [b.x, b.y, b.w, b.h].map(Math.round) });
  }
  return { labels, edges };
}

function report(name, { labels, edges }, mean, errors) {
  const f = (v) => (v >= 0 ? '+' : '') + v.toFixed(1);
  const off = labels.filter((l) => !l.missing && (Math.hypot(l.dx, l.dy) > RIGHT || Math.abs(l.wide) > RIGHT)).sort((a, b) => Math.hypot(b.dx, b.dy) + Math.abs(b.wide) - Math.hypot(a.dx, a.dy) - Math.abs(a.wide));
  const tint = labels.filter((l) => !l.missing && l.colour > 40).sort((a, b) => b.colour - a.colour);
  const lost = labels.filter((l) => l.missing);
  const badEdges = edges.filter((e) => e.by !== null && Math.abs(e.by) > EDGE).sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  const right = labels.filter((l) => !l.missing && !off.includes(l)).length;
  return [
    `== ${name}: ${right} of ${labels.length} labels stand right (within ${RIGHT} px), ${off.length} are off, ${lost.length} not found there; ${edges.filter((e) => e.by !== null && Math.abs(e.by) <= EDGE).length} of ${edges.length} edges right (within ${EDGE} px), ${edges.filter((e) => e.by === null).length} with nothing like them there; mean difference of a colour value ${mean.toFixed(1)} of 255${errors.length ? `; PAGE ERRORS: ${errors.join(' | ')}` : ''}`,
    ...(off.length ? ['-- to move (where the reference has it, from ours): right/down are +, the last number is how much wider the reference is'] : []),
    ...off.map((l) => `   ${f(l.dx)}, ${f(l.dy)}, ${f(l.wide)}   "${l.text}" at ${Math.round(l.x)},${Math.round(l.y)} (${l.font} ${l.weight} ${l.size.toFixed(1)} px, ${(l.like * 100).toFixed(0)} % alike)`),
    ...(tint.length ? ['-- ink colour: ours, the reference'] : []),
    ...tint.map((l) => `   ${l.ours} ${l.ref}   "${l.text}" at ${Math.round(l.x)},${Math.round(l.y)}`),
    ...(badEdges.length ? ['-- edges to move (where the reference has them, from ours)'] : []),
    ...badEdges.slice(0, 40).map((e) => `   ${f(e.by)}   ${e.side} of ${e.name} (${e.box.join(', ')})`),
    ...(lost.length ? [`-- not found in the reference: ${lost.map((l) => `"${l.text}"`).join(', ')}`] : []),
  ].join('\n');
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
  const [base, out] = args;
  if (!base || !out) throw new Error('node tools/dev/menuCompare.mjs <url of a served client build> <out folder> [--screens …] [--sizes …]');
  for (const d of ['ref', 'ours', 'side', 'overlay']) mkdirSync(`${out}/${d}`, { recursive: true });
  const screens = flag('--screens', Object.keys(SCREENS).join()).split(',');
  const sizes = flag('--sizes', 'desktop,phone').split(',');
  const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const texts = [];
  const data = {};
  for (const screen of screens) for (const size of sizes) {
    const picture = SCREENS[screen][size];
    if (!picture) continue;
    const name = `${screen}-${size}`;
    let jpg;
    try {
      jpg = execFileSync('git', ['show', `${SCREENS[screen].commit ?? REFERENCE.commit}:${REFERENCE.dir}/${picture}`], { maxBuffer: 1 << 26 });
    } catch {
      throw new Error(`The reference commit isn't here: git fetch origin wip/gpt-engine-audit`);
    }
    writeFileSync(`${out}/ref/${name}.jpg`, jpg);
    let found;
    try {
      found = await capture(browser, base, screen, size, `${out}/ours/${name}.png`);
    } catch (e) {
      texts.push(`== ${name}: couldn't be opened (${e.message.split('\n')[0]})`);
      continue;
    }
    const ref = await pixels(jpg);
    // (Ours goes through the same kind of file, so thin coloured lettering loses the same.)
    const ours = await pixels(await sharp(`${out}/ours/${name}.png`).jpeg({ quality: 92, chromaSubsampling: '4:2:0' }).toBuffer());
    const result = compare(ours, ref, found);
    const w = Math.max(ref.w, ours.w);
    const h = Math.max(ref.h, ours.h);
    const mean = await sheets(jpg, `${out}/ours/${name}.png`, w, h, `${out}/side/${name}.png`, `${out}/overlay/${name}.png`);
    texts.push(report(`${name} (ours ${ours.w} × ${ours.h}, the reference ${ref.w} × ${ref.h})`, result, mean, found.errors));
    data[name] = result;
  }
  await browser.close();
  writeFileSync(`${out}/report.txt`, `${texts.join('\n\n')}\n`);
  writeFileSync(`${out}/report.json`, JSON.stringify(data));
  console.log(texts.join('\n\n'));
}
if (import.meta.url === `file://${process.argv[1]}`) await main();
