// A guest just below and at each of the five steps, then careers that met the old conditions. PART=steps|old
import { writeFileSync } from 'node:fs';
import { BASE, FIVE, OUT, browser, career, characters, device, look, menu, say } from './lib.mjs';
const PART = process.env.PART ?? 'steps', b = await browser(), res = []; let bad = 0;
const want = (ok, what, x) => { if (!ok) bad++; say(ok ? 'right' : 'WRONG', what, ok ? '' : JSON.stringify(x)); };
if (PART === 'steps') for (const c of FIVE) {
  const { ctx, page, errors } = await device(b, { store: { 'cs.look': 'core.tactical', 'tiletrigger.graphics': 'medium' } });
  for (const n of [c.goal - 1, c.goal]) {
    const car = c.what === 'kills' ? career(2, n) : career(n, 40); await page.goto(`${BASE}/auth-config.js`); await page.evaluate((v) => localStorage.setItem('tiletrigger.career', v), JSON.stringify(car));
    await menu(page); await characters(page); const t = await look(page, c.id); const r = { name: c.name, what: c.what, n, ...t };
    await page.screenshot({ path: `${OUT}/guest-${c.id.slice(5)}-${n}.png` });
    if (n < c.goal) {
      want(t.locked && t.says === `${c.say} (${n}/${c.goal})` && t.off && t.button === `Locked: ${t.says}` && t.picture, `${c.name}, ${n}: locked, "${t.says}"; the button "${t.button}"`, t);
      await page.dblclick(`.char-tile[data-look="${c.id}"]`); await page.waitForTimeout(400);
      const s = await page.evaluate(() => ({ look: localStorage.getItem('cs.look'), status: [...document.querySelectorAll('#menu-status, .status, [role="status"]')].map((e) => e.textContent).filter(Boolean).join(' | ') })); r.pickedLocked = s; want(s.look === 'core.tactical', `${c.name}, ${n}: a double click doesn't pick them ("${s.status}")`, s);
    } else {
      want(!t.locked && !t.says && !t.off && t.button === `Choose ${c.name}` && t.dark === 'none' && t.picture, `${c.name}, ${n}: open, the button "${t.button}"`, t);
      await page.click('#char-choose'); await page.waitForTimeout(600); const stored = await page.evaluate(() => localStorage.getItem('cs.look'));
      await menu(page); await characters(page); const again = await look(page, c.id); r.after = { stored, chosen: again.chosen, button: again.button }; want(stored === c.id && again.chosen && again.button === 'Chosen', `${c.name}, ${n}: picked, and still theirs after a reload (${stored}, "${again.button}")`, r.after);
    }
    res.push(r);
  }
  want(!errors.length, `${c.name}: no page errors`, errors); await ctx.close();
}
if (PART === 'old') for (const c of FIVE) {
  const [mode, m, w] = c.old, { ctx, page, errors } = await device(b, { store: { 'cs.look': 'core.tactical', 'tiletrigger.graphics': 'medium', 'tiletrigger.career': career(m, 0, mode, w) } });
  await menu(page); await characters(page); const t = await look(page, c.id); want(!t.locked && t.button === `Choose ${c.name}`, `${c.name}: ${m} ${mode.slice(5)} matches, ${w} won, from before: open`, t);
  const others = []; for (const o of FIVE) if (o !== c) { const x = await look(page, o.id); others.push(`${o.name}: ${x.locked ? x.says : 'open'}`); } say('   the others:', others.join('; ')); res.push({ name: c.name, old: c.old, ...t, others }); want(!errors.length, `${c.name}: no page errors`, errors); await ctx.close();
}
writeFileSync(`${OUT}/guest-${PART}.json`, JSON.stringify(res, null, 1)); say(bad ? `${bad} WRONG` : 'all right'); await b.close(); process.exit(bad ? 1 : 0);
