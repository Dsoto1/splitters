// A kit with a stand-in for the game AND for the drill, to try test-kit.mjs itself in a minute: node work/mock-kit.mjs <folder> → <folder>/mock.zip   (after a pack: it takes kit.json from kit/)
// It keeps to what the walk touches: the page's handles (__cs, __couch, __sim), the drill's (__drill, its card, Backspace, its post), a mouse that is taken by a click.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const HERE = path.resolve(import.meta.dirname, '..');
const ROOM = path.resolve(process.argv[2]);
const KIT = path.join(ROOM, 'tile-trigger-b1-evening');
fs.rmSync(ROOM, { recursive: true, force: true });
const put = (f, text) => { const p = path.join(KIT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
const real = JSON.parse(fs.readFileSync(path.join(HERE, 'kit', 'kit.json'), 'utf8'));
delete real.length;
put('kit.json', JSON.stringify({ ...real, shots: 60 }));
put('README.txt', fs.readFileSync(path.join(HERE, 'src', 'README.txt')));
put('start.mjs', fs.readFileSync(path.join(HERE, 'src', 'start.mjs')));
for (const [name, sha] of [['today', '3dcd041de7'], ['b1', 'b29237fb81']]) {
  put(`${name}/index.html`, `<!doctype html><html><head><title>stand-in</title><link rel="icon" href="data:,"><script type="module" src="/assets/index-${name}.js"></script></head><body style="background:#345;height:100vh;margin:0"></body></html>`);
  put(`${name}/assets/index-${name}.js`, `const v = "${sha}", faces = ["core.dale.webp?v=06a51ebed6"];\n(${game.toString()})(v, faces);\n`);
}
for (const [name, sha] of [['today', '3dcd041de7'], ['b1', 'b29237fb81']]) put(`${name}/assets/panel-${sha}.js`, 'export const panel = 1;\n');
put('common/assets/shared.js', '/* */');
put('common/models/a.glb', 'x');
put('common/portraits/core.dale.webp', 'x');
put('drill.js', `(${drill.toString()})();\n`);
execFileSync('zip', ['-qr', path.join(ROOM, 'mock.zip'), 'tile-trigger-b1-evening'], { cwd: ROOM });
console.log(path.join(ROOM, 'mock.zip'));

/** In the page: two players, one of them running, a mouse that is taken by a click. */
function game(v, faces) {
  const q = new URLSearchParams(location.search);
  for (const u of [`/models/a.glb?v=${v}`, `/portraits/${faces[0]}`]) fetch(u);
  const m = { slots: [0, 1].map((i) => ({ alive: true, health: 100, move: { pos: i ? { x: 60, y: 0.2, z: -21 } : { x: 74, y: 0.2, z: -30 } }, gun: { ads: 0 } })) };
  const shooter = q.get('shooter') === '2' ? 1 : 0;
  if (shooter) [m.slots[0].move, m.slots[1].move] = [m.slots[1].move, m.slots[0].move];
  const place = (i) => m.slots[i].move.pos;
  const input = () => ({ yaw: 0, pitch: 0, zooming: false, mouse: { aimAssist: 'auto', padOnly: false }, setTouchEngaged() {} });
  const local = (i) => ({ alive: true, state: { get pos() { return place(i); } }, get eye() { const p = place(i); return { x: p.x, y: p.y + 1.6, z: p.z }; } });
  const after = new Set();
  const avatar = (i) => ({ root: { getAbsolutePosition: () => ({ ...place(i) }) } });
  window.__cs = { phase: () => (performance.now() > 1500 ? 'playing' : 'loading'), slot: 0, input: input(), local: local(0), rules: () => ({}), roster: () => [{ name: 'Player706', look: 'core.dale' }, { name: 'Player 2', look: 'core.dale' }], view: { avatars: new Map([[0, avatar(0)], [1, avatar(1)]]), scene: { onAfterRenderObservable: { add: (f) => (after.add(f), f), remove: (f) => after.delete(f) } } } };
  window.__couch = { seats: [{ slot: 1, seat: { slot: 1, input: input(), local: local(1) } }] };
  window.__sim = { eval: async (src, arg) => (0, eval)(`(${src})`)(m, null, arg) };
  const mine = shooter ? window.__couch.seats[0].seat : window.__cs, other = shooter ? window.__cs : window.__couch.seats[0].seat;
  const held = { fire: false, aim: false };
  addEventListener('mousedown', (e) => { if (!document.pointerLockElement) return void (e.target.id !== 'back' && document.body.requestPointerLock()); if (e.button === 0) held.fire = true; if (e.button === 2) held.aim = true; });
  addEventListener('mouseup', (e) => { if (e.button === 0) held.up = true; if (e.button === 2) held.aim = false; });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousemove', (e) => { if (!document.pointerLockElement) return; mine.input.yaw += e.movementX * 0.0022; mine.input.pitch -= e.movementY * 0.0022; });
  addEventListener('beforeunload', (e) => { e.preventDefault(); e.returnValue = ''; });
  let to = 69, was = performance.now();
  window.__mock = { shooter, fired: 0, n: 0 };
  let down = false;
  const step = (now) => {
    const dt = Math.min(0.1, (now - was) / 1000);
    was = now;
    const p = place(1 - shooter);
    if (!window.__drill?.done) { const d = to - p.x; if (Math.abs(d) < 0.35) to = to === 69 ? 58 + 3 * Math.random() : 69; else p.x += Math.sign(d) * Math.min(Math.abs(d), 12 * dt); }
    const auto = window[shooter ? '__autoInput1' : '__autoInput'];
    const pull = held.fire || !!(auto && auto.buttons & 2);
    if (pull && !down) window.__mock.fired++;
    down = pull;
    if (held.up) held.fire = held.up = false;
    mine.input.zooming = held.aim;
    m.slots[shooter].gun.ads = held.aim ? 1 : 0;
    // (Aim assist: on, it turns a view in plain sight of the other onto them.)
    for (const [me, i] of [[window.__cs, 1], [window.__couch.seats[0].seat, 0]]) {
      if (me.input.mouse.aimAssist === 'off' || (me === window.__cs && me.input.mouse.aimAssist === 'auto')) continue;
      const a = place(i), e = me.local.eye, want = Math.atan2(a.x - e.x, a.z - e.z), off = want - me.input.yaw;
      if (Math.abs(off) < 0.12) me.input.yaw += off * 0.2;
    }
    // (As the game does when its pause menu opens at the end of a run: a panel's code, asked for only then.)
    if (window.__drill?.done && !window.__mock.panel) { window.__mock.panel = true; void import(`/assets/panel-${v}.js`); }
    window.__mock.n++;
    for (const f of [...after]) f();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** The drill's outside: its card, its counting (of nothing real), Backspace, its post and its words. */
function drill() {
  const q = new URLSearchParams(location.search);
  if (q.get('drill') !== '1') return;
  const shooter = q.get('shooter') === '2' ? 1 : 0, fps = Number(q.get('fps')), b = window.__trialBuild, rounds = [];
  const api = (window.__drill = { done: false, result: null, rounds, frame: () => null });
  let card = null, leaving = false;
  addEventListener('beforeunload', (e) => { if (leaving) e.stopImmediatePropagation(); }, true);
  const show = () => {
    if (!card) {
      card = document.createElement('div');
      card.id = 'drill-card';
      card.style.cssText = 'position:fixed;right:12px;top:50%;transform:translateY(-50%);min-width:190px;padding:10px;background:#123;color:#eee;font:13px/1.5 sans-serif;pointer-events:none';
      const text = document.createElement('div'), back = document.createElement('a');
      text.style.whiteSpace = 'pre-line';
      Object.assign(back, { id: 'back', href: `${b.home}/`, textContent: 'Back to the start page' });
      back.style.cssText = 'color:#9cf;pointer-events:auto';
      back.addEventListener('click', () => { leaving = true; });
      card.append(text, back);
      document.body.append(card);
    }
    const r = api.result;
    card.firstChild.textContent = `${b.name} · seat ${shooter + 1} shoots\n` + (api.done ? `Done: ${r.fired} rounds\n${api.sent === undefined ? 'Saving…' : api.sent ? 'Saved.' : `Not saved: ${api.why ?? 'is the start program still running?'} Press Backspace to try again.`}` : `Click, then shoot at the runner:\nat the body, not ahead of it.\n${rounds.length} of 60 rounds\nBackspace: end here`);
  };
  const finish = async () => {
    if (api.done || !rounds.length) return;
    api.done = true;
    const c = (k) => rounds.filter((r) => r[k]).length;
    api.result = { build: b.name, sha: b.sha, shooter: shooter + 1, runner: 'self', fps, fpsMeasured: fps - 0.3, fired: rounds.length, hit: c('hit'), onBody: c('on'), onBodyHit: c('both'), firedAfterCover: c('late'), afterCover: c('lateHit'), pairedToday: c('both'), pairedB1: c('both'), pairedAfterCoverToday: c('lateHit'), pairedAfterCoverB1: c('lateHit'), unlike: 0, lost: 0, stampOff: 0, rounds };
    document.exitPointerLock();
    show();
    try {
      const res = await fetch(`${b.home}/result`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(api.result) });
      api.sent = res.ok;
      if (!res.ok) api.why = (await res.text()).slice(0, 200);
    } catch { api.sent = false; }
    show();
  };
  addEventListener('keydown', (e) => { if (e.code !== 'Backspace') return; if (api.done && api.sent === false) { api.done = false; api.sent = undefined; api.why = undefined; } void finish(); }, true);
  const wait = setInterval(() => {
    if (!document.body || !window.__mock) return;
    clearInterval(wait);
    show();
    let was = null, now = null, moving = false;
    api.frame = () => ({ n: window.__mock.n, at: now, cam: [74, 1.8, -30], moving });
    const step = () => {
      if (!api.done) for (const s of [window.__cs, window.__couch.seats[0].seat]) if (s.input.mouse.aimAssist !== 'off') s.input.mouse = { ...s.input.mouse, aimAssist: 'off' };
      const p = window.__cs.view.avatars.get(1 - shooter).root.getAbsolutePosition();
      was = now; now = [p.x, p.y, p.z]; moving = !!was && was[0] !== now[0];
      while (rounds.length < window.__mock.fired && !api.done) { const late = p.x > 65, on = !late, hit = rounds.length % 3 > 0; rounds.push({ late, on, hit, both: on && hit, lateHit: late && hit }); show(); }
      if (rounds.length >= 60) void finish();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, 50);
}
