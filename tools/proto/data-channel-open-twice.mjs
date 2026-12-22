// HOSTED-JOINS: does the browser fire `open` twice on one data channel that arrives from the far page? Two bare pages,
// plain WebRTC in the order PeerJS uses it (onopen set inside ondatachannel), no game and no PeerJS.
//   node tools/proto/data-channel-open-twice.mjs        JOINS=150  AT_ONCE=1  BUSY=none|light|frames|random  SHOW=1
// `twice` counts the host's channels that opened twice, `friendTwice` the friend's own. BUSY is the host page's load:
// light = 5 ms of work every 16 ms, frames = 8 to 68 ms without a pause, random = up to 400 ms at a time.
import { createServer } from 'node:http';
import { chromium } from 'playwright';
const JOINS = Number(process.env.JOINS ?? 150), BUSY = process.env.BUSY ?? 'none', AT_ONCE = Number(process.env.AT_ONCE ?? 1);
const server = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><title>x</title>'); }).listen(0, '127.0.0.1');
await new Promise((ok) => server.on('listening', ok));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
const ctx = await browser.newContext();
const host = await ctx.newPage(), friend = await ctx.newPage();
await host.goto(url); await friend.goto(url);
await host.evaluate((busy) => {
  window.joins = {};
  const bus = new BroadcastChannel('sig');
  const spin = (ms) => { const t = performance.now(); while (performance.now() - t < ms); };
  bus.onmessage = async ({ data: m }) => {
    if (m.to !== 'host') return;
    let j = window.joins[m.id];
    if (m.offer) {
      const pc = new RTCPeerConnection();
      j = window.joins[m.id] = { pc, events: [], opens: 0, channels: 0 };
      const note = (e) => j.events.push(`${(performance.now() - j.t0).toFixed(1)} ${e}`);
      j.t0 = performance.now();
      pc.onicecandidate = (e) => e.candidate && bus.postMessage({ to: 'friend', id: m.id, ice: e.candidate.toJSON() });
      pc.onconnectionstatechange = () => note(`connection ${pc.connectionState}`);
      pc.ondatachannel = (e) => {
        j.channels++;
        const ch = e.channel;
        note(`datachannel (${ch.readyState})`);
        ch.onopen = () => { j.opens++; note(`open (${ch.readyState})`); if (busy === 'inopen') spin(120); };
        ch.onmessage = () => note('message');
        ch.onclose = () => note('close');
        ch.binaryType = 'arraybuffer';
        if (busy === 'inchannel') spin(120);
      };
      await pc.setRemoteDescription(m.offer);
      await pc.setLocalDescription(await pc.createAnswer());
      bus.postMessage({ to: 'friend', id: m.id, answer: pc.localDescription.toJSON() });
      for (const c of j.early ?? []) await pc.addIceCandidate(c);
      if (busy === 'afteranswer') spin(400);
    } else if (m.ice) await j?.pc.addIceCandidate(m.ice).catch(() => {});
  };
  if (busy === 'random') { const go = () => { spin(20 + Math.random() * 380); setTimeout(go, Math.random() * 60); }; go(); }
  if (busy === 'light') { const go = () => { spin(5); setTimeout(go, 11); }; go(); }
  if (busy === 'frames') { const go = () => { spin(8 + Math.random() * 60); setTimeout(go, 0); }; go(); }
}, BUSY);
await friend.evaluate(() => {
  window.done = {};
  const bus = new BroadcastChannel('sig'), pcs = {};
  bus.onmessage = async ({ data: m }) => {
    if (m.to !== 'friend') return;
    const p = pcs[m.id];
    if (!p) return;
    if (m.answer) { await p.pc.setRemoteDescription(m.answer); for (const c of p.wait.splice(0)) await p.pc.addIceCandidate(c).catch(() => {}); p.up = true; }
    else if (m.ice) p.up ? await p.pc.addIceCandidate(m.ice).catch(() => {}) : p.wait.push(m.ice);
  };
  window.join = async (id) => {
    const pc = new RTCPeerConnection(), p = (pcs[id] = { pc, wait: [], up: false });
    const ch = pc.createDataChannel('dc_' + id, { ordered: true });
    ch.onopen = () => { window.mine = window.mine ?? {}; window.mine[id] = (window.mine[id] ?? 0) + 1; if (window.mine[id] > 1) return; ch.send('hello'); setTimeout(() => (window.done[id] = true), 700); };
    await pc.setLocalDescription(await pc.createOffer());
    bus.postMessage({ to: 'host', id, offer: pc.localDescription.toJSON() });
    pc.onicecandidate = (e) => e.candidate && bus.postMessage({ to: 'host', id, ice: e.candidate.toJSON() });
  };
  window.drop = (id) => pcs[id]?.pc.close();
});
let n = 0, twice = 0, none = 0, one = 0;
const shown = [];
while (n < JOINS) {
  const ids = Array.from({ length: Math.min(AT_ONCE, JOINS - n) }, () => n++);
  await friend.evaluate((ids) => Promise.all(ids.map((i) => window.join(i))), ids);
  await friend.waitForFunction((ids) => ids.every((i) => window.done[i]), ids, { timeout: 15000 }).catch(() => {});
  const got = await host.evaluate((ids) => ids.map((i) => { const j = window.joins[i]; j?.pc.close(); return j && { opens: j.opens, channels: j.channels, events: j.events }; }), ids);
  await friend.evaluate((ids) => ids.forEach((i) => window.drop(i)), ids);
  for (const g of got) { if (!g || !g.opens) none++; else if (g.opens > 1) { twice++; if (shown.length < 4) shown.push(g); } else one++; if (process.env.SHOW && g && shown.length < 2) shown.push(g); }
}
const friendTwice = await friend.evaluate(() => Object.values(window.mine ?? {}).filter((v) => v > 1).length);
console.log(JSON.stringify({ browser: browser.version(), busy: BUSY, joins: n, one, twice, none, friendTwice }));
for (const g of shown) console.log(JSON.stringify(g));
await browser.close(); server.close();
