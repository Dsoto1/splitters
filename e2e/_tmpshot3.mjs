import { chromium } from 'playwright';
const out = process.argv[2];
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
const U = 'http://127.0.0.1:5391';
await page.addInitScript(() => {
  const pad = { id: 'e2e pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  window.__pad = pad;
  navigator.getGamepads = () => [pad, null, null, null];
  localStorage.setItem('tiletrigger.aimAssist.seat2', 'high');
});
await page.goto(`${U}/?test=1&god=1&name=Tester&offline=arena&gamemode=core.tdm&seats=2`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 300000 });
const tap = async (i) => { await page.evaluate((i) => { const b = window.__pad.buttons[i]; b.pressed = true; b.value = 1; }, i); await page.waitForTimeout(600); await page.evaluate((i) => { const b = window.__pad.buttons[i]; b.pressed = false; b.value = 0; }, i); };
await page.waitForTimeout(3000);
for (let k = 0; k < 4 && !(await page.evaluate(() => !!document.pointerLockElement)); k++) { await page.mouse.click(640, 180); await page.waitForTimeout(2500); }
process.stderr.write(`fight hint ${await page.evaluate(() => document.querySelector('.fight-hint, #fight-hint')?.outerHTML?.slice(0, 120) ?? 'none')}\n`);
await page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 60000 }).catch(() => {});
const levels = await page.evaluate(() => [window.__cs.input.mouse.aimAssist, window.__couch?.seats?.[0]?.seat.input.mouse.aimAssist]);
process.stderr.write(`levels ${JSON.stringify(levels)} lock ${await page.evaluate(() => !!document.pointerLockElement)}\n`);
await tap(9);
await page.waitForFunction(() => !document.getElementById('pause').hidden, null, { timeout: 60000 });
await page.evaluate(() => document.querySelector('#pause .tab[data-tab="settings"]').click());
await page.waitForTimeout(300);
await page.evaluate(() => document.getElementById('aim-assist').scrollIntoView({ block: 'center' }));
console.log('pause', await page.evaluate(() => [document.getElementById('pause-heading').textContent, document.getElementById('aim-assist-label').textContent, document.getElementById('aim-assist').value]));
await page.screenshot({ path: `${out}/aim-assist-split-seat.png` });
await b.close();
