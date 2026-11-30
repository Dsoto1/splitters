import { chromium } from 'playwright';
const [out, ...looks] = process.argv.slice(2);
const base = 'http://127.0.0.1:4933';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const look of looks) {
  const name = look.replace('core.', '');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(name, 'pageerror', e.message));
  try {
    await page.goto(`${base}/?test=1&name=Tester&look=${look}`);
    await page.waitForFunction(() => window.__front && !document.getElementById('menu').hidden, null, { timeout: 120000 });
    await page.click('#nav-characters');
    await page.waitForSelector(`.char-tile[data-look="${look}"], .char-tile.on`, { timeout: 60000 });
    await page.evaluate(() => document.querySelector('.char-tile.on')?.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(6000);
    await page.screenshot({ path: `${out}/${name}-select.png` });
    await page.goto(`${base}/?test=1&name=Tester&look=${look}`);
    await page.waitForFunction(() => window.__front && !document.getElementById('menu').hidden, null, { timeout: 120000 });
    await page.click('#nav-quick');
    await page.waitForSelector('#qp-tdm', { timeout: 30000 });
    await page.click('#qp-tdm');
    await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 180000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${out}/${name}-fp.png` });
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.__cs.thirdPerson(), null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${out}/${name}-tp.png` });
    console.log(name, 'ok');
  } catch (e) {
    console.log(name, 'failed', e.message.split('\n')[0]);
  }
  await ctx.close();
}
await browser.close();
