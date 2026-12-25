#!/usr/bin/env node
/**
 * Plays the phone: opens the address start.mjs printed in a browser of a phone's size with a finger, taps Start, waits for Done.
 *   node drive.mjs <address> [--device iphone|pixel|tablet|desk|pc] [--shots <folder>] [--reload <seconds>] [--dark <seconds>] [--minutes 90] [--init <script>] [--size 640x360]
 * --reload loads the page again that long after Start, as a phone does that ran out of memory; --dark lets the screen go dark for 20 s.
 * --size: another window for that device (software needs long for a computer's High).
 * --init runs a script first in every page and frame, to break something on purpose.
 * Prints what the page said, what it complained of, and every address outside the kit it asked for. Drawing is software here.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/splitters/package.json')('playwright');
const [address, ...rest] = process.argv.slice(2);
const args = { device: 'iphone', minutes: 90 };
for (let i = 0; i < rest.length; i += 2) args[rest[i].replace(/^--/, '')] = rest[i + 1];
const DEVICES = {
  iphone: { viewport: { width: 393, height: 659 }, screen: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' },
  // (No finger and one pixel a point, as in the viewer's stand-in; FLAGS adds that browser's switches.)
  desk: { viewport: { width: 390, height: 796 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 1 },
  // (A computer's window, for the parts that a computer measures at High.)
  pc: { viewport: { width: 960, height: 540 }, screen: { width: 960, height: 540 }, deviceScaleFactor: 1 },
  pixel: { viewport: { width: 863, height: 360 }, screen: { width: 915, height: 412 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 810, height: 1010 }, screen: { width: 810, height: 1080 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' },
};
if (args.size) { const [width, height] = args.size.split('x').map(Number); Object.assign(DEVICES[args.device], { viewport: { width, height }, screen: { width, height } }); }
const t0 = Date.now();
/** Memory of the browser's largest page process, in MB (the page with the game in it), found among this script's own children. */
function memory() {
  const all = execFileSync('ps', ['-eo', 'pid=,ppid=,rss=,args=']).toString().split('\n').map((l) => /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter(Boolean);
  const mine = new Set([String(process.pid)]);
  for (let n = 0; n !== mine.size;) { n = mine.size; for (const [, pid, up] of all) if (mine.has(up)) mine.add(pid); }
  return Math.max(0, ...all.filter(([, pid, , , args]) => mine.has(pid) && args.includes('--type=renderer')).map(([, , , rss]) => Number(rss) / 1024)).toFixed(0);
}
const log = (s) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s] ${s}`);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--no-proxy-server', ...(process.env.FLAGS?.split(' ') ?? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])] });
const ctx = await browser.newContext(DEVICES[args.device]);
// (Whatever draws in software gets Low from the game. A tablet with a chip of its own starts on Medium, so this one claims to have one.)
if (args.device === 'tablet') await ctx.addInitScript(() => {
  for (const P of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const get = P.prototype.getParameter;
    P.prototype.getParameter = function (p) { return p === 0x9246 ? 'played by drive.mjs' : get.call(this, p); };
  }
});
if (args.init) await ctx.addInitScript({ path: args.init });
const home = new URL(address).origin;
const outside = new Set();
ctx.on('request', (r) => { const u = r.url(); if (/^(https?|wss?):/.test(u) && !u.startsWith(home)) outside.add(u); });
const page = await ctx.newPage();
const said = new Map();
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && said.set(m.text().slice(0, 200), (said.get(m.text().slice(0, 200)) ?? 0) + 1));
page.on('pageerror', (e) => said.set(`page error: ${e.message.slice(0, 200)}`, 1));
const shot = async (n) => { if (!args.shots) return; fs.mkdirSync(args.shots, { recursive: true }); await page.screenshot({ path: `${args.shots}/${n}.png`, timeout: 120000 }).then(() => log(`picture ${n}`), (e) => log(`no picture ${n}: ${e.message.split('\n')[0]}`)); };
await page.goto(address);
log(`opened, secure page: ${await page.evaluate(() => isSecureContext)}`);
await page.waitForTimeout(3000);
await shot('1-start');
await (DEVICES[args.device].hasTouch ? page.tap('#start') : page.click('#start'));
if (args.reload) setTimeout(() => { log('loading the page again'); page.reload().catch(() => {}); }, args.reload * 1000);
if (args.dark) setTimeout(async () => {
  const set = (on) => Promise.all(page.frames().map((f) => f.evaluate((on) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); document.dispatchEvent(new Event('visibilitychange')); }, on).catch(() => {})));
  log('screen dark'); await set(true); setTimeout(async () => { await set(false); log('screen on'); }, 20000);
}, args.dark * 1000);
let last = '';
let shots = 0;
const until = Date.now() + args.minutes * 60e3;
let end = 'too long';
while (Date.now() < until) {
  const text = await page.evaluate(() => document.getElementById('sheet')?.innerText ?? '').catch(() => '');
  const head = text.split('\n')[0];
  const line = text.split('\n').filter((l) => /round \d|Place|Loading|left/.test(l)).join(' · ').replace(/ If the screen.*/, '');
  if (line !== last && /Loading|Place 1 of|Place 1[57] of/.test(line)) log(`${line} · ${memory()} MB`);
  if (line !== last && /Place 2 of/.test(line) && shots++ < 1) await shot('2-measuring');
  last = line;
  if (/^(Done|Stopped|Nothing could be measured)$/.test(head)) { end = head; log(text.replace(/\n+/g, '\n')); break; }
  await new Promise((r) => setTimeout(r, 500));
}
await shot('3-end');
log(`${end}; asked outside the kit: ${outside.size ? [...outside].join(' ') : 'nothing'}`);
for (const [s, n] of said) console.log(`  the page said ${n} x: ${s}`);
// (With --init a store of one's own may stand in for the private page's: what it kept, a document a line, as results.mjs reads it.)
const kept = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kept/')).map((k) => JSON.stringify({ id: k.split('/').pop(), data: JSON.parse(localStorage[k]) }))).catch(() => []);
if (kept.length && args.shots) { fs.writeFileSync(`${args.shots}/kept.txt`, kept.join('\n')); console.log(`  ${kept.length} documents kept, the largest ${Math.max(...kept.map((k) => k.length))} characters`); }
// (The private page keeps its run in the phone's own store: which game it was, and what was noted on the way.)
for (const r of await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('phone-test.')).map((k) => JSON.parse(localStorage[k])).filter((r) => r.steps?.length)).catch(() => [])) {
  console.log(`  the game: ${JSON.stringify(r.game)}`);
  for (const [i, s] of r.steps.entries()) console.log(`  step ${i} ${s.row}: ${s.state}, ${s.places.length} places, ${s.load?.files ?? 0} files asked for${s.notes.length ? `; ${s.notes.join(' | ')}` : ''}`);
}
await browser.close();
process.exit(end === 'Done' ? 0 : 1);
