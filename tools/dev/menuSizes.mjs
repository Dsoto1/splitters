// menuSizes.mjs: our menu screens at the sizes the reference pictures don't show (docs/design/MENU_REDESIGN.md, "Sizes the pictures don't show").
//
//   node tools/dev/menuSizes.mjs <url of a served client build> <out folder> [--screens match-setup,bots,…] [--sizes phone-320,tablet,…]
// (a size is one of the names below, or any other: 900x700, with a t behind it on a touch screen: 820x1180t, and with the room a
// notch takes at both ends of a phone on its side: 932x430tn59)
// [--press '#arcade-host']: what is pressed first, for a page in another state than the pictures' (its foot with a line in it)
// [--seats 2]: that many players at the screen (split screen), as the couch screen leaves the setup
// [--modes breakthrough,koth or all]: the setup's four tabs with these modes, chosen in Change Mode as a player does
// [--map st_johns]: on this map (that one has the longest name)
//
// It opens each screen as menuCompare.mjs does and says for each size, with a picture of it:
//   sideways    a label that sticks out of the window
//   cut         a label its own box cuts off, or that runs past the edge of its button, or of a box drawn in a cut shape
//               (clip-path): no overflow says so, but dark letters end on the dark beside a bright button. A map's or a player's
//               name that ends in dots is right as it is, while 40 % of it stands
//   over        two labels, two controls, or a label and somebody else's control, that lie on each other
//   out of reach  a control that no scrolling brings into the window, or that something else covers
//   small       on a touch screen: letters under 12 px, controls less than 40 px high or wide to the finger
//   start       whether the main button (Start Match; on Change Mode, MATCH SETUP; on Characters, EQUIP; in Story, START MISSION; on Home, QUICK MATCH) is in view without scrolling
// (What isn't drawn doesn't count: a line below its box's edge, the letters that the dots at a line's end stand for, a − or +
// that a drawn sign stands for. A bar that keeps its place at the window's edge lies over what scrolls under it, as it should.)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { SCREENS, openScreen } from './menuCompare.mjs';

const touch = true;
const SIZES = {
  'phone-320': { width: 320, height: 640, touch },
  phone: { width: 390, height: 844, touch },
  'phone-side-se': { width: 667, height: 375, touch },
  'phone-side-small': { width: 740, height: 360, touch },
  'phone-side': { width: 844, height: 390, touch },
  'phone-side-notch': { width: 844, height: 390, touch, notch: 47 },
  'phone-side-large': { width: 932, height: 430, touch, notch: 59 },
  'tablet-upright': { width: 768, height: 1024, touch },
  tablet: { width: 1024, height: 768, touch },
  window: { width: 1024, height: 576 },
  'window-narrow': { width: 700, height: 900 },
  full: { width: 1920, height: 1080 },
  ultrawide: { width: 2560, height: 1080 },
  '4k': { width: 3840, height: 2160 },
};

const sizeOf = (s) => {
  const m = /^(\d+)x(\d+)(t?)(?:n(\d+))?$/.exec(s);
  if (!SIZES[s] && !m) throw new Error(`No size ${s}: ${Object.keys(SIZES).join(', ')}, or one like 900x700 (820x1180t: a touch screen; 932x430tn59: with a notch)`);
  return SIZES[s] ?? { width: Number(m[1]), height: Number(m[2]), touch: !!m[3], notch: Number(m[4] ?? 0) };
};

/** In the page: what is wrong at this size. */
async function look(isTouch) {
  const root = [...document.querySelectorAll('#menu .screen')].find((e) => e.checkVisibility()) ?? document.getElementById('menu');
  const name = (e) => {
    const t = (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30);
    return `${e.id ? `#${e.id}` : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? `.${e.className.split(' ')[0]}` : '')}${t ? ` "${t}"` : ''}`;
  };
  const shown = (e) => e.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true });
  const scroller = (e) => {
    for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
    return null;
  };
  const out = { sideways: [], cut: [], over: [], reach: [], small: [] };
  const labels = [];
  /** Whether a line at this height shows: no box around it ends above it or begins below it. */
  const inBoxes = (p, y) => {
    for (let e = p; e && e !== document.body; e = e.parentElement) {
      if (!/hidden|clip/.test(getComputedStyle(e).overflowY)) continue;
      const box = e.getBoundingClientRect();
      if (y < box.top || y > box.bottom) return false;
    }
    return true;
  };
  /** What a label can't be read beyond: the button it stands in, and the nearest box drawn in a cut shape (none where a row scrolls sideways: its end comes in). */
  const bounds = (p) => {
    let shape = p;
    while (shape && getComputedStyle(shape).clipPath === 'none') shape = /auto|scroll/.test(getComputedStyle(shape).overflowX) && shape.scrollWidth > shape.clientWidth + 1 ? null : shape.parentElement;
    return [...new Set([p.closest('button, a[href], summary, [role=button]'), shape])].filter(Boolean);
  };
  /** The box a label belongs to that keeps its place in the window (a bar over the page), if any. */
  const layer = (p) => {
    for (let e = p; e && e !== document.body; e = e.parentElement) if (/fixed|sticky/.test(getComputedStyle(e).position)) return e;
    return null;
  };
  const walk = document.createTreeWalker(document.getElementById('menu'), NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const p = n.parentElement;
    if (!n.textContent.trim() || !shown(p) || /^(STYLE|SCRIPT)$/.test(p.tagName)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const st = getComputedStyle(p);
    if (isTouch && parseFloat(st.fontSize) > 0 && parseFloat(st.fontSize) < 11.95 && /[\p{L}\p{N}]/u.test(n.textContent)) out.small.push(`${name(p)} letters ${parseFloat(st.fontSize).toFixed(1)} px`);
    const own = p.getBoundingClientRect();
    const letters = [...range.getClientRects()].filter((r) => r.width >= 2 && r.height >= 4 && inBoxes(p, (r.top + r.bottom) / 2));
    const long = st.overflowX !== 'visible' && p.scrollWidth > p.clientWidth + 1 && letters.some((r) => r.right > own.right + 1);
    // (A line that ends in dots is drawn to its box's edge and no further. A map's or a player's name may, while a good part of it stands.)
    const dots = long && st.textOverflow === 'ellipsis';
    if (long && !(dots && p.matches('.d-map h3, .d-by, .d-start span, .d-name, .d-who b') && p.clientWidth >= p.scrollWidth * 0.4)) out.cut.push(`${name(p)} ${p.clientWidth} of ${p.scrollWidth} px`);
    const lines = dots ? letters.map((r) => ({ left: r.left, right: Math.min(r.right, own.right), top: r.top, bottom: r.bottom })) : letters;
    const edges = bounds(p);
    const after = parseFloat(st.letterSpacing) || 0; // (a line's box counts the spacing after its last letter, where nothing is drawn)
    for (const r of lines) {
      if (r.left < -1 || r.right > innerWidth + 1) out.sideways.push(`${name(p)} ${Math.round(r.left)} to ${Math.round(r.right)}`);
      for (const e of edges) {
        const box = e.getBoundingClientRect();
        const past = Math.max(r.right - after - box.right, box.left - r.left);
        if (past > 1) out.cut.push(`${name(p)} past the edge of ${e.id ? `#${e.id}` : `.${String(e.className).split(' ')[0]}`}, ${Math.round(past)} px`);
      }
      // (A box further out that cuts it off: a card, a panel. Not beyond a row that scrolls sideways, whose end comes in; what has no box of its own cuts nothing.)
      for (let e = p.parentElement; e && e !== document.body; e = e.parentElement) {
        const { overflowX, display } = getComputedStyle(e);
        if (/auto|scroll/.test(overflowX) && e.scrollWidth > e.clientWidth + 1) break;
        if (!/hidden|clip/.test(overflowX) || display === 'contents') continue;
        const box = e.getBoundingClientRect();
        if (r.right > box.right + 1 || r.left < box.left - 1) out.cut.push(`${name(p)} by ${e.id ? `#${e.id}` : `.${String(e.className).split(' ')[0]}`}, ${Math.round(Math.max(r.right - box.right, box.left - r.left))} px`);
        break;
      }
      // (The capitals only: a line's box is taller than its letters.)
      const middle = (r.top + r.bottom) / 2;
      const half = parseFloat(st.fontSize) * 0.36;
      labels.push({ p, l: r.left, r: r.right, t: Math.max(r.top, middle - half), b: Math.min(r.bottom, middle + half), in: scroller(p), over: layer(p) });
    }
  }
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
    const [a, b] = [labels[i], labels[j]];
    if (a.p !== b.p && a.in === b.in && a.over === b.over && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2) out.over.push(`${name(a.p)} and ${name(b.p)}`);
  }
  // (A setting's name on its neighbour's box: neither two labels nor two controls. The box itself: a stepper's − and + stand inside it.)
  const parts = [...document.querySelectorAll('#menu :is(button, input, select, .d-step)')].filter((c) => shown(c) && !c.parentElement.closest('.d-step')).map((c) => ({ c, r: c.getBoundingClientRect(), in: scroller(c), over: layer(c) }));
  for (const a of labels) for (const { c, r, in: box, over } of parts) {
    if (c.contains(a.p) || a.in !== box || a.over !== over || (c.id && a.p.closest('label')?.htmlFor === c.id) || a.p.closest('label')?.contains(c)) continue;
    if (Math.min(a.r, r.right) - Math.max(a.l, r.left) > 0.5 && Math.min(a.b, r.bottom) - Math.max(a.t, r.top) > 2 && !c.closest('button')?.contains(a.p)) out.over.push(`${name(a.p)} on ${name(c)}`);
  }
  const start = ['mode-take', 'arcade-start', 'char-choose', 'nav-go'].map((id) => document.getElementById(id)).find(Boolean) ?? [...document.querySelectorAll('.t-start')].reverse().find(shown) ?? [...root.querySelectorAll('button')].find((b) => /^start match/i.test(b.textContent.trim()));
  const s = start?.getBoundingClientRect();
  out.start = !s ? 'none here' : s.top >= 0 && s.bottom <= innerHeight + 1 ? 'in view' : `below (${Math.round(s.top)} of ${innerHeight})`;
  out.scrolls = [...document.querySelectorAll('#menu, #menu *')].filter((e) => shown(e) && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).map((e) => `${e.id ? `#${e.id}` : `.${String(e.className).split(' ')[0]}`} ${e.clientHeight} of ${e.scrollHeight}`);
  // Every control by itself: into view, and what a finger finds in its middle and 20 px to each side.
  for (const c of document.querySelectorAll('#menu :is(button, a[href], input, select, summary, [role=button], [tabindex="0"])')) {
    // (A star that only shows on a touch screen what is set: the finger's press goes to the portrait under it.)
    if (!shown(c) || c.disabled || getComputedStyle(c).pointerEvents === 'none') continue;
    c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = c.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
    const mine = (px, py) => {
      const hit = document.elementFromPoint(px, py);
      return !!hit && (hit === c || c.contains(hit) || (hit.tagName === 'LABEL' && hit.contains(c)));
    };
    if (x < 0 || x > innerWidth || y < 0 || y > innerHeight || !mine(x, y)) {
      out.reach.push(name(c));
      continue;
    }
    // (The middle of each side too: another control may lie over a part of it. The corners are cut in this design.)
    const sides = [[r.left + 3, y], [r.right - 3, y], [x, r.top + 3], [x, r.bottom - 3]];
    for (const [px, py] of sides) {
      const hit = document.elementFromPoint(px, py)?.closest('button, a[href], input, select, summary, [role=button], .setup-body, .d-panel');
      if (hit && hit !== c && !hit.contains(c) && !c.contains(hit)) out.over.push(`${name(c)} and ${name(hit)}`);
    }
    if (!isTouch) continue;
    // (Scrolled only just into view, the window's edge would cut off some of what a finger finds: a little further in.)
    if (r.top < 8 || r.bottom > innerHeight - 8) c.scrollIntoView({ block: 'center', inline: 'nearest' });
    const at = c.getBoundingClientRect();
    const [mx, my] = [(at.left + at.right) / 2, (at.top + at.bottom) / 2];
    const far = (dx, dy) => {
      let n = 0;
      while (n < 44 && mine(mx + dx * (n + 1), my + dy * (n + 1))) n++;
      return n;
    };
    const wide = far(-1, 0) + far(1, 0) + 1;
    const high = far(0, -1) + far(0, 1) + 1;
    if (wide < 40 || high < 40) out.small.push(`${name(c)} ${wide >= 40 ? 'wide enough' : `${wide} wide`}, ${high} high to press`);
  }
  return out;
}

const args = process.argv.slice(2);
const flag = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d).split(',');
const [base, out] = args;
if (!base || !out) throw new Error('node tools/dev/menuSizes.mjs <url of a served client build> <out folder> [--screens …] [--sizes …] [--press …]');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const lines = [];
let faults = 0;
const press = args.includes('--press') ? args[args.indexOf('--press') + 1] : null;
// (Several at the screen: with teams, the setup has a line for each player's side.)
const seats = Number(flag('--seats', '1')[0]);
if (seats > 1) for (const s of Object.values(SCREENS)) s.query = `${s.query ?? ''}&seats=${seats}`;
const MODES = ['tdm', 'deathmatch', 'roulette', 'ctf', 'koth', 'elim', 'bomb', 'hostage', 'breakthrough', 'coop', 'zombies', 'forts', 'discs'];
const map = args.includes('--map') ? args[args.indexOf('--map') + 1] : null;
const modes = args.includes('--modes') ? (flag('--modes', '')[0] === 'all' ? MODES : flag('--modes', '')) : [null];
for (const size of flag('--sizes', Object.keys(SIZES).join())) for (const mode of modes) for (const screen of flag('--screens', Object.keys(SCREENS).filter((s) => !SCREENS[s].same).join())) {
  const v = sizeOf(size);
  const { context, page, errors } = await openScreen(browser, base, screen, v, mode, map);
  if (seats > 1 && screen === 'match-setup') {
    // (Without teams there is no side to choose: the line under Split screen says how many sit here.)
    const here = await page.evaluate(() => (document.getElementById('arcade-team-cards') ? new Set([...document.querySelectorAll('[id^="setup-side-"]')].map((e) => e.id.split('-')[2])).size + 1 : parseInt(document.getElementById('setup-couch-line')?.textContent ?? '1', 10)));
    if (here !== seats) throw new Error(`${size}: the page has ${here} at the screen, not ${seats}`);
  }
  if (press) await page.evaluate((s) => (document.querySelector(s).click(), new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))), press);
  await page.screenshot({ path: `${out}/${size}-${screen}${mode ? `-${mode}` : ''}${press ? '-pressed' : ''}.png` });
  const r = await page.evaluate(look, !!v.touch);
  await context.close();
  const bad = [['sideways', r.sideways], ['cut', r.cut], ['over', r.over], ['out of reach', r.reach], ['small', r.small], ['page error', errors]].filter(([, l]) => l.length);
  faults += bad.reduce((n, [, l]) => n + l.length, 0);
  lines.push(`${bad.length ? 'LOOK ' : 'right'} ${size} ${v.width} × ${v.height} ${screen}${mode ? ` ${mode}` : ''}: main button ${r.start}${r.scrolls.length ? `; scrolls: ${r.scrolls.join(', ')}` : ''}`);
  for (const [what, list] of bad) lines.push(`      ${what} (${list.length}): ${[...new Set(list)].slice(0, 8).join(' | ')}${list.length > 8 ? ' …' : ''}`);
}
await browser.close();
lines.push(`${faults} to look at`);
writeFileSync(`${out}/sizes.txt`, `${lines.join('\n')}\n`);
console.log(lines.join('\n'));
