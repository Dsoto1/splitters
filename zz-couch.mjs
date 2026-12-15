import { chromium } from 'playwright';
const [port, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  const mk = (i) => ({ id: 'pad', index: i, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) });
  const pads = [mk(0)];
  window.__pads = pads;
  navigator.getGamepads = () => [pads[0], null, null, null];
});
await page.goto(`http://127.0.0.1:${port}/?test=1&name=Tester`);
await page.waitForSelector('#nav-split', { timeout: 120000 });
await page.click('#nav-split');
await page.waitForSelector('#couch-card-4');
const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
const press = async (b) => { await frames(); await page.evaluate((b) => (window.__pads[0].buttons[b].pressed = true), b); await frames(); await page.evaluate((b) => (window.__pads[0].buttons[b].pressed = false), b); };
await press(0);
await page.waitForSelector('#couch-card-2.seated');
await press(13); // down to class
await press(13);
await press(15); // a class
await page.screenshot({ path: `${out}/couch-card.png` });
await press(2); // controls
await press(15); await press(15); await press(13); await press(13); await press(13); await press(0);
await page.screenshot({ path: `${out}/couch-controls.png` });
await press(1);
await press(3); // rename
await page.screenshot({ path: `${out}/couch-keyboard.png` });
for (let i = 0; i < 8; i++) await press(1);
await page.fill('#couch-type-2', 'Sam');
await press(9);
await page.waitForSelector('#couch-card-2:not(.typing)');
await page.screenshot({ path: `${out}/couch-named.png` });
await page.click('#couch-go');
const waiting = await page.textContent('#couch-waiting');
await frames();
await page.evaluate(() => (window.__pads[0].buttons[0].pressed = true));
await page.waitForSelector('#couch-card-2.ready-on', { timeout: 5000 }).catch(() => {});
await page.evaluate(() => (window.__pads[0].buttons[0].pressed = false));
await page.screenshot({ path: `${out}/couch-ready.png` });
await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({ path: `${out}/couch-phone.png`, fullPage: true });
console.log(JSON.stringify({ waiting, saved: await page.evaluate(() => localStorage.getItem('tiletrigger.couchGuests')), errs }));
await browser.close();
