// RUNWAY-COPY: one of Story's maps (Runway Nine) copied in MapMaker, saved, reopened, tested, played in Custom match; its Story match beside them; what each leaves in Story's progress.
// node runway.mjs <base url> <out dir> <profile dir> <part>…   parts: copy reopen test custom story apart
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright'); // PLAYWRIGHT: the path of another copy
const [BASE, OUT, PROFILE, ...PARTS] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const NAME = 'Runway Nine, my copy';
const ORIGINAL = 'runway_nine';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const errors = [];
const contexts = new Set();
const open = async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, { viewport: { width: 1280, height: 720 }, executablePath: process.env.CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  contexts.add(ctx);
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => void d.accept());
  return { ctx, page };
};
const menu = async (page) => {
  await page.goto(`${BASE}/?test=1&name=Guest&maplocks=1&vote=1&unlocks=1`);
  await page.waitForFunction(() => window.__front && !document.getElementById('menu').hidden, null, { timeout: 120000 });
};
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, timeout: 90000 }).catch((e) => log('no picture', name, e.message.split('\n')[0]));
const story = (page) => page.evaluate(() => ({ campaign: localStorage.getItem('tiletrigger.campaign'), career: ((c) => c && { matches: c.matches, wins: c.wins, xp: c.xp })(JSON.parse(localStorage.getItem('tiletrigger.career') ?? 'null')) }));
const sim = (page, fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
const playing = async (page) => {
  // A new match (the one just left still answers for a while) that the match itself says is on. (Zombies has no clock.)
  for (const by = Date.now() + 240000; Date.now() < by; await page.waitForTimeout(300)) {
    const on = await page.evaluate(async () => {
      if (window.__cs === window.__was || window.__cs?.phase?.() !== 'playing') return false;
      const [phase, limit] = await window.__sim.eval('(m) => [m.phase, m.rules.timeLimitSeconds]');
      return phase === 'playing' && (!(limit > 0) || window.__cs.timeLeft() !== 0);
    }).catch(() => false);
    if (on === true) return;
  }
  throw new Error('no match within 240 s');
};
/** What a match plays: its map, mode, rules, sides, starts and goals, as it runs. */
const facts = (page) =>
  sim(page, (m) => {
    const p = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]).map((n) => Math.round(n * 1000) / 1000).join(' ');
    const kinds = ['flag', 'hostage', 'rescue', 'bombsite', 'hill'];
    const teams = {};
    for (const c of m.combatants()) teams[c.faction ?? '-'] = (teams[c.faction ?? '-'] ?? 0) + 1;
    return {
      map: m.map.metadata.id, name: m.map.metadata.name, mode: m.rules.mode, teams: (m.teams ?? []).map((t) => t.name), sides: teams,
      rules: Object.fromEntries(Object.entries(m.rules).filter(([, v]) => typeof v !== 'object' || v === null || Array.isArray(v)).sort()),
      starts: m.spawnPoints.map((s) => `${s.team ?? '-'} ${p(s.pos)}`).sort(),
      goals: m.map.entities.filter((e) => kinds.includes(e.kind)).map((e) => `${e.kind} ${e.faction ?? '-'} ${p(e.position)}`).sort(),
      pickups: m.map.entities.filter((e) => e.kind === 'pickup').map((e) => `${e.item} ${p(e.position)}`).sort().length,
    };
  });
const leave = async (page) => {
  await page.evaluate(() => document.getElementById('exitmatch')?.click());
  await page.waitForTimeout?.(300);
  await page.evaluate(() => document.getElementById('leave-yes')?.click());
};
/** The match won or lost by hand, played for a minute by the career's clock. */
const end = async (page, us, them) => {
  await page.evaluate(() => { const c = window.__cs.career?.(); if (c) c.startedAt -= 60_000; });
  await sim(page, (m, me, points) => { for (const x of m.teams) m.teamPoints.set(x.id, x.id === me.faction ? points[0] : points[1]); m.endMatch(); }, [us, them]);
};
/** A map chosen on the Custom Match page as a player does it: its name in the search, its card clicked. */
const choose = async (page, key, name) => {
  await page.fill('#map-search', name);
  await page.waitForSelector(`.map-card[data-map="${key}"]`, { timeout: 60000 });
  await page.click(`.map-card[data-map="${key}"]`);
  await page.waitForFunction((k) => document.getElementById('arcade-map')?.value === k && window.__front.setup.map === k && !!document.querySelector('#arcade-modes .mode-chip'), key, { timeout: 60000 });
  await page.waitForTimeout(800);
};
const toEditor = async (page) => {
  await page.click('#nav-mapmaker');
  await page.waitForFunction(() => window.__editor?.view && !document.getElementById('editor')?.hidden, null, { timeout: 180000 });
};
const openRow = async (page, label) => {
  await page.click('#ed-file-btn');
  await page.click('#ed-open');
  await page.waitForSelector('#ed-library li');
  const rows = await page.$$eval('#ed-library li', (ls) => ls.map((l) => { const b = [...l.querySelectorAll('button')].find((b) => b.querySelector('small')); return `${b?.firstChild?.textContent ?? '?'} | ${b?.querySelector('small')?.textContent ?? ''}`.slice(0, 200); }));
  const k = rows.findIndex((r) => r.startsWith(`${label} | `));
  log(`Open…: ${rows.length} rows; "${label}" is row ${k + 1}: ${rows[k]}`);
  if (k < 0) throw new Error(`no row ${label}; the first: ${rows.slice(0, 3).join(' // ')}`);
  await shot(page, `open-${label.replace(/\W+/g, '-').toLowerCase()}`);
  await page.evaluate((k) => [...[...document.querySelectorAll('#ed-library li')][k].querySelectorAll('button')].find((b) => b.querySelector('small')).click(), k);
  return rows[k];
};
const doc = (page) => page.evaluate(() => JSON.stringify(window.__editor.doc));
const result = (() => { try { return JSON.parse(readFileSync(`${OUT}/result.json`, 'utf8')); } catch { return {}; } })();
const keep = () => writeFileSync(`${OUT}/result.json`, JSON.stringify(result, null, 1));

const run = {
  async copy() {
    const { ctx, page } = await open();
    await menu(page);
    result.fresh = await story(page);
    log('fresh guest', JSON.stringify(result.fresh));
    await toEditor(page);
    result.copyRow = await openRow(page, 'Runway Nine');
    await page.waitForFunction(() => window.__editor.doc.metadata.parentId === 'runway_nine', null, { timeout: 120000 });
    result.copied = JSON.parse(await doc(page)).metadata;
    writeFileSync(`${OUT}/copied.json`, await doc(page));
    await page.waitForTimeout(3000);
    await shot(page, 'copy-open');
    await page.click('#ed-file-btn');
    await page.click('#ed-save');
    await page.waitForSelector('#ed-save-dialog[open]', { timeout: 30000 });
    result.offeredName = await page.inputValue('#ed-save-name');
    await page.fill('#ed-save-name', NAME);
    await page.click('#ed-save-ok');
    await page.waitForFunction((n) => window.__editor.doc.metadata.name === n && !window.__editor.saving?.isDirty?.(), NAME, { timeout: 60000 });
    result.savedToast = await page.evaluate(() => document.getElementById('ed-toast')?.textContent);
    writeFileSync(`${OUT}/saved.json`, await doc(page));
    await page.evaluate(() => document.getElementById('ed-home').click());
    await page.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 60000 });
    result.afterCopy = await story(page);
    log('saved:', result.savedToast, '| back in the menu', JSON.stringify(result.afterCopy));
    await ctx.close();
  },
  async reopen() {
    // The browser was closed: the copy comes from its storage.
    const { ctx, page } = await open();
    await menu(page);
    await toEditor(page);
    result.reopenRow = await openRow(page, NAME);
    await page.waitForFunction((n) => window.__editor.doc.metadata.name === n, NAME, { timeout: 120000 });
    writeFileSync(`${OUT}/reopened.json`, await doc(page));
    await page.waitForTimeout(4000);
    await shot(page, 'copy-reopened');
    result.problems = await page.evaluate(() => [...document.querySelectorAll('#ed-issues li')].map((l) => l.textContent.trim().slice(0, 160)));
    await page.evaluate(() => document.getElementById('ed-test').click());
    const t = Date.now();
    await playing(page);
    result.test = await facts(page);
    log(`Test plays after ${((Date.now() - t) / 1000).toFixed(0)} s:`, JSON.stringify({ ...result.test, starts: result.test.starts.length, goals: result.test.goals.length }));
    await page.waitForTimeout(3000);
    await shot(page, 'copy-test');
    // Won by hand: a Test's result belongs to nobody's career or Story.
    await end(page, 9, 3);
    await page.waitForTimeout(4000);
    await shot(page, 'copy-test-end');
    await leave(page);
    await page.waitForFunction(() => !document.getElementById('editor').hidden && document.getElementById('hud')?.hidden !== false, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    result.afterTest = { ...(await story(page)), dirty: await page.evaluate(() => document.getElementById('ed-dirty')?.classList.contains('on')), name: await page.evaluate(() => window.__editor.doc.metadata.name) };
    writeFileSync(`${OUT}/after-test.json`, await doc(page));
    log('after the Test', JSON.stringify(result.afterTest));
    await shot(page, 'after-test');
    await ctx.close();
  },
  async custom() {
    const { ctx, page } = await open();
    await menu(page);
    result.custom ??= {};
    const setup = async (key) => {
      await choose(page, key, key === ORIGINAL ? 'Runway Nine' : NAME);
      return page.evaluate(() => ({
        title: document.querySelector('.setup-title h3')?.firstChild?.textContent,
        about: document.querySelector('.setup-title h3 .info-tip, .setup-title h3 [data-tip]')?.getAttribute('data-tip') ?? document.querySelector('.setup-title h3 [title]')?.getAttribute('title') ?? null,
        community: document.querySelector('.setup-community')?.textContent ?? null,
        facts: document.getElementById('setup-summary')?.innerText.replace(/\n+/g, ' · '),
        modes: [...document.querySelectorAll('#arcade-modes .mode-chip')].map((b) => `${b.id.replace('arcade-mode-', '')}${b.classList.contains('on') ? '*' : ''}`),
        locked: Object.fromEntries([...document.querySelectorAll('#arcade-modes .mode-chip')].filter((b) => b.classList.contains('locked') || b.getAttribute('aria-disabled') === 'true' || b.querySelector('[class*=lock]')).map((b) => [b.id.replace('arcade-mode-', ''), b.innerText.replace(/\n+/g, ' · ')])),
        card: document.querySelector('#map-cards .map-card.on')?.innerText.replace(/\n+/g, ' | ') ?? null,
      }));
    };
    await page.click('#nav-play');
    await page.waitForSelector('#map-cards');
    const mine = await page.evaluate((n) => [...document.querySelectorAll('#arcade-map option')].filter((o) => o.textContent.startsWith(n)).map((o) => [o.value, o.textContent]), NAME);
    log('the copy in Custom match:', JSON.stringify(mine));
    for (const [tag, key] of [['original', ORIGINAL], ['copy', mine[0]?.[0]]]) {
      if (!key) continue;
      const seen = await setup(key);
      result.custom[tag] = { key, seen, played: result.custom[tag]?.played ?? {} };
      log(tag, JSON.stringify(seen));
      await shot(page, `custom-${tag}`);
      keep();
      for (const mode of seen.modes.map((m) => m.replace('*', ''))) {
        if (seen.locked[mode] || result.custom[tag].played[mode]) continue;
        await setup(key);
        await page.click(`[id="arcade-mode-${mode}"]`);
        await page.waitForFunction((m) => document.getElementById(`arcade-mode-${m}`)?.classList.contains('on'), mode, { timeout: 15000 });
        const line = await page.evaluate(() => document.getElementById('setup-summary')?.innerText.replace(/\n+/g, ' · '));
        await page.evaluate(() => { window.__was = window.__cs; }); // (the match just left still answers for a while)
        await page.click('#arcade-start');
        await playing(page);
        const f = await facts(page);
        const isStory = await page.evaluate(() => !!window.__cs.story);
        result.custom[tag].played[mode] = { line, isStory, ...f };
        log(tag, mode, line, '| played', f.map, f.mode, JSON.stringify(f.sides), `${f.starts.length} starts, ${f.goals.length} goals`);
        keep();
        await leave(page);
        await page.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 60000 });
        await page.click('#nav-play').catch(() => {});
        await page.waitForSelector('#map-cards', { timeout: 30000 });
      }
    }
    result.afterCustom = await story(page);
    log('after them', JSON.stringify(result.afterCustom));
    await ctx.close();
  },
  async apart() {
    // A Custom match won on the original and one on the copy: the career counts them, Story stays as it is.
    const { ctx, page } = await open();
    await menu(page);
    const tag = result.apart ? 'apartAfterStory' : 'apart';
    result[tag] = { before: await story(page) };
    await page.click('#nav-play');
    await page.waitForSelector('#map-cards');
    const mine = await page.evaluate((n) => [...document.querySelectorAll('#arcade-map option')].find((o) => o.textContent.startsWith(n))?.value, NAME);
    for (const [who, key] of [['original', ORIGINAL], ['copy', mine]]) {
      if (!(await page.isVisible('#map-cards'))) await page.click('#nav-play');
      await page.waitForSelector('#map-cards');
      await choose(page, key, who === 'original' ? 'Runway Nine' : NAME);
      await page.click('[id="arcade-mode-core.tdm"], [id="arcade-mode-tdm"]');
      await page.evaluate(() => { window.__was = window.__cs; }); // (the match just left still answers for a while)
        await page.click('#arcade-start');
      await playing(page);
      const at = await page.evaluate(() => ({ map: window.__cs.map, story: window.__story ?? null }));
      const matches = (await story(page)).career?.matches ?? 0;
      await end(page, 9, 3);
      const counted = await page.waitForFunction((n) => (JSON.parse(localStorage.getItem('tiletrigger.career') ?? 'null')?.matches ?? 0) > n, matches, { timeout: 40000 }).then(() => true, () => false);
      await page.waitForTimeout(2500);
      result[tag][who] = { at, counted, after: await story(page) };
      log(tag, who, JSON.stringify(result[tag][who]));
      await shot(page, `${tag}-${who}-won`);
      keep();
      await leave(page);
      await page.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 60000 });
    }
    await ctx.close();
  },
  async story() {
    const { ctx, page } = await open();
    await menu(page);
    result.story = { before: await story(page) };
    const sector = async () => {
      await page.click('#nav-story');
      await page.waitForSelector('.story-rows');
      await page.click('#story-sector-lockdown');
      await page.waitForSelector('#story-detail-lockdown');
      return page.evaluate(() => ({ status: document.querySelector('#story-detail-lockdown .story-status')?.textContent, maps: [...document.querySelectorAll('#story-detail-lockdown .story-maps li')].map((l) => l.innerText.replace(/\n+/g, ' | ').slice(0, 220)), buttons: [...document.querySelectorAll('#story-detail-lockdown .story-maps button')].map((b) => `${b.id.replace('story-launch-', '')} ${b.textContent.trim()} ${b.disabled ? 'off' : 'on'}`) }));
    };
    result.story.atlas = await sector();
    log('the Atlas:', JSON.stringify(result.story.atlas));
    await page.waitForTimeout(1500);
    await shot(page, 'story-atlas');
    await page.click('#story-launch-runway_nine');
    await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__story, null, { timeout: 240000 });
    result.story.run = await page.evaluate(() => ({ ...window.__story }));
    result.story.match = await facts(page);
    log('Story plays:', JSON.stringify(result.story.run), JSON.stringify({ ...result.story.match, starts: result.story.match.starts.length, goals: result.story.match.goals.length }));
    await page.waitForTimeout(3000);
    await shot(page, 'story-match');
    const out = async (us, them, name) => {
      await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.timeLeft() > 0 && window.__cs.career()?.done === false, null, { timeout: 120000 });
      const matches = (await story(page)).career?.matches ?? 0;
      await end(page, us, them);
      const counted = await page.waitForFunction((n) => (JSON.parse(localStorage.getItem('tiletrigger.career') ?? 'null')?.matches ?? 0) > n, matches, { timeout: 40000 }).then(() => true, () => false);
      await page.waitForFunction(() => document.getElementById('match-progress')?.hidden === false, null, { timeout: 40000 }).catch(() => {});
      await page.waitForTimeout(2500);
      result.story[name] = { counted, after: await story(page), card: await page.evaluate(() => ({ buttons: [...document.querySelectorAll('#match-progress button')].map((b) => b.textContent.trim()), vote: document.getElementById('map-vote')?.hidden === false, unlocked: [...document.querySelectorAll('#match-progress .mp-unlock')].map((u) => u.textContent.trim().slice(0, 80)) })) };
      log(name, JSON.stringify(result.story[name]));
      await shot(page, `story-${name}`);
      keep();
    };
    await out(3, 9, 'lost');
    await page.evaluate(() => document.getElementById('am-again').click());
    await out(9, 3, 'won');
    await leave(page);
    await page.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 60000 }).catch(() => {});
    await ctx.close();
    // The browser closed and opened again: the Atlas as this profile finds it.
    const again = await open();
    await menu(again.page);
    result.story.reopened = await story(again.page);
    await again.page.click('#nav-story');
    await again.page.waitForSelector('.story-rows');
    await again.page.click('#story-sector-lockdown');
    await again.page.waitForSelector('#story-detail-lockdown');
    result.story.atlasAfter = await again.page.evaluate(() => ({ status: document.querySelector('#story-detail-lockdown .story-status')?.textContent, buttons: [...document.querySelectorAll('#story-detail-lockdown .story-maps button')].map((b) => `${b.id.replace('story-launch-', '')} ${b.textContent.trim()} ${b.disabled ? 'off' : 'on'}`) }));
    log('after the browser was closed:', JSON.stringify(result.story.reopened), JSON.stringify(result.story.atlasAfter));
    await again.page.waitForTimeout(1500);
    await shot(again.page, 'story-atlas-after');
    await again.ctx.close();
  },
};
for (const p of PARTS) {
  log(`== ${p}`);
  try { await run[p](); } catch (e) { log('STOPPED', p, e.message.split('\n').slice(0, 3).join(' | ')); result.stopped = `${p}: ${e.message.split('\n')[0]}`; keep(); process.exitCode = 1; for (const c of contexts) { const p = c.pages()[0]; if (p) await shot(p, 'stopped').catch(() => {}); await c.close().catch(() => {}); } break; }
  keep();
}
log('page errors:', JSON.stringify(errors.slice(0, 5)));
