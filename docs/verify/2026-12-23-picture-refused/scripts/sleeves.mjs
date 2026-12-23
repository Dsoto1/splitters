// Your own arms (First person: Arms only) when the picture their sleeves are dyed from is lost: how often it is asked for, whether the sleeves are dyed, and a picture.
//   BASE, NAME, LOSE=<how many of its requests get no answer>, LOOK, MAP, WAIT=<ms in the match before the picture>, CHROMIUM, OUT
import { mkdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { chromium } from 'playwright';
const { BASE, NAME = 'sleeves', LOSE = '1', LOOK = 'core.afropi', MAP = 'sandgate', WAIT = '9000', CHROMIUM = '/opt/pw-browsers/chromium', OUT = join(tmpdir(), 'picture-refused') } = process.env; mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--disable-component-update', '--disable-background-networking'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
await ctx.addInitScript((look) => { try { for (const [k, v] of [['tiletrigger.graphics', 'low'], ['tiletrigger.sim', 'main'], ['tiletrigger.firstPerson', 'arms'], ['cs.look', look]]) localStorage.setItem(k, v); } catch {} }, LOOK);
const page = await ctx.newPage(), errors = [], warns = [], asked = [], t0 = Date.now(); let lost = 0;
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); page.on('console', (m) => { if (/load failed|picture failed/.test(m.text())) warns.push(m.text().slice(0, 140)); });
await page.route(/\/characters\/textures\/ranger[^/]*\.jpg/, async (route) => { const no = lost < +LOSE; asked.push([Math.round((Date.now() - t0) / 100) / 10, no ? 'lost' : 'served']); if (no) { lost++; await route.abort('connectionreset'); } else await route.continue(); });
await page.goto(`${BASE}/?offline=${MAP}&test=1`, { timeout: 60000 });
await page.waitForFunction(() => window.__match && window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 170000, polling: 250 });
// (Nobody else to shoot at you.)
await page.evaluate(() => { for (const c of window.__match.slots) if (c && c.slot !== window.__cs.slot) Object.assign(c, { alive: false, respawnTick: 1e12 }); }); await new Promise((r) => setTimeout(r, +WAIT));
const dyed = await page.evaluate(() => window.__cs.view.scene.materials.some((m) => /^data:image\/jpeg/.test(m.albedoTexture?.getInternalTexture?.()?.url ?? m.albedoTexture?.url ?? '')));
await page.screenshot({ path: join(OUT, `${NAME}-${LOSE}.png`) }); console.log(NAME, LOSE, 'lost; asked', JSON.stringify(asked), dyed ? 'dyed' : 'not dyed', 'warnings', JSON.stringify(warns), 'page errors', JSON.stringify(errors)); await browser.close(); process.exit(0);
