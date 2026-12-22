/**
 * A scripted hand for the drill (drill.js), for trace.mjs and test-kit.mjs. Kept outside the kit.
 *
 * `shots`: as the drill's own proof has it (prove.mjs): puts the crosshair on the body where the next picture will have
 * it, sees that picture drawn, then pulls. `shootTo` does that until the drill has counted so many. `mouse`: the owner's
 * way, with the browser's own mouse events: a click takes the mouse, a move turns the shooter's view, a click fires, the
 * right button aims.
 */
export const drillUp = (page, ms = 400000) => page.waitForFunction(() => window.__drill?.frame?.()?.at, null, { timeout: ms, polling: 500 });
export const counted = (page) => page.evaluate(() => window.__drill.rounds.length);

/** Pulls the trigger `many` times (or until the run is over), one time in `every` as the runner goes behind the truck, else at it in the open; gives back how often, and between where and where the runner went. */
export const shots = (page, shooter, many, ms = 240000, every = 4) =>
  page.evaluate(
    ([i, many, ms, every]) =>
      new Promise((done) => {
        const d = window.__drill;
        const key = i ? '__autoInput1' : '__autoInput';
        const input = i ? window.__couch.seats[0].seat.input : window.__cs.input;
        const t0 = performance.now();
        let last = -1, was = null, since = 9, pulled = 0, next = 'wait', idle = t0, chance = null, low = Infinity, high = -Infinity;
        const press = (b) => (window[key] = { forward: 0, buttons: b });
        window.__handPulls ??= 0;
        window.__cs.input.setTouchEngaged?.(true);
        const step = () => {
          if (d.done || performance.now() - t0 > ms || (pulled >= many && next === 'wait')) { press(0); return done({ pulled, low, high }); }
          const f = d.frame();
          if (f.n !== last) {
            // (One step a picture: the frame cap may leave some of the browser's own out.)
            last = f.n;
            since++;
            if (next === 'pull') { press(2); next = 'let go'; pulled++; }
            else if (next === 'let go') { press(0); next = 'wait'; since = 0; idle = performance.now(); }
            // One in `every` at the cab's edge, as the runner has just gone behind it: shots after cover. After 12 s without
            // the chance wanted, the next of either kind: below 8 pictures a second the runner may swing about its goal for minutes.
            else if (f.at && f.moving && was !== null && since >= 2 && (chance = f.at[0] < 65.4 ? 'open' : f.at[0] > was && f.at[0] > 65.8 ? 'late' : null) && (chance === (window.__handPulls % every === every - 1 ? 'late' : 'open') || performance.now() - idle > 12000)) {
              const late = chance === 'late';
              window.__handPulls++;
              const side = late ? 0 : Math.random() * 0.6 - 0.3, up = 0.6 + Math.random();
              const dx = (late ? 65 : f.at[0] + (f.at[0] - was)) - f.cam[0], dz = f.at[2] - f.cam[2], h = Math.hypot(dx, dz);
              const x = dx + (dz / h) * side, z = dz - (dx / h) * side;
              Object.assign(input, { yaw: Math.atan2(x, z), pitch: Math.atan2(f.at[1] + up - f.cam[1], Math.hypot(x, z)) });
              next = 'pull';
            }
            was = f.at ? f.at[0] : null;
            if (f.at) { low = Math.min(low, was); high = Math.max(high, was); }
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    [shooter - 1, many, ms, every],
  );

/** So many more pictures drawn. */
const pictures = (page, n) => page.evaluate((n) => new Promise((r) => { const at = window.__drill.frame().n; const f = () => (window.__drill.frame().n >= at + n ? r() : requestAnimationFrame(f)); f(); }), n);

/** Pulls the trigger until the drill has counted `total` shots (a pull on an empty pistol, while it reloads, fires none). */
export async function shootTo(page, shooter, total, fps, every = 4, ms = 300000) {
  const until = Date.now() + ms;
  let had;
  while ((had = await counted(page)) < total && Date.now() < until) {
    await shots(page, shooter, total - had, until - Date.now(), every);
    // (It asks the match for them three times a second, by its own frames.)
    await pictures(page, Math.ceil(fps / 3) + 4);
  }
  return had;
}

/**
 * Does the view turn by itself? The crosshair is put 2 degrees beside the other player, in plain sight, and left alone for
 * one picture, `times` over. Gives back the largest turn in degrees (0 without aim assist, which would pull a good part of
 * the 2), how often it was tried, and what the seats' own settings say. Works with the drill and without it.
 */
export const drift = (page, shooter, times = 8, ms = 90000) =>
  page.evaluate(
    ([i, times, ms]) =>
      new Promise((done) => {
        const two = window.__couch.seats[0];
        const seats = [{ slot: window.__cs.slot, of: window.__cs }, { slot: two.slot ?? two.seat.slot, of: two.seat }];
        const me = seats[i].of, other = seats[1 - i].slot, { input } = me;
        const { avatars, scene } = window.__cs.view;
        const t0 = performance.now(), turns = [];
        let put = null, placed = -9999;
        const beside = () => {
          const at = avatars.get(other)?.root.getAbsolutePosition(), eye = me.local?.eye;
          if (!at || !eye) return null;
          // (Only with the other in the open, as the assist never pulls through the truck: a hidden runner is put back there.)
          if (window.__drill && !window.__drill.done && at.x > 64.5) {
            if (performance.now() - placed > 2000) {
              placed = performance.now();
              void window.__sim.eval(((m, me, slot) => { m.slots[slot].move = { ...m.slots[slot].move, pos: { x: 59, y: 0.2, z: -21 }, velY: 0, grounded: false }; }).toString(), other);
            }
            return null;
          }
          const x = at.x - eye.x, y = at.y + 1.25 - eye.y, z = at.z - eye.z;
          return { yaw: Math.atan2(x, z) + Math.PI / 90, pitch: Math.asin(y / Math.hypot(x, y, z)) };
        };
        const seen = scene.onAfterRenderObservable.add(() => {
          if (put) turns.push((Math.hypot(input.yaw - put.yaw, input.pitch - put.pitch) * 180) / Math.PI);
          if (turns.length >= times || performance.now() - t0 > ms) {
            scene.onAfterRenderObservable.remove(seen);
            return done({ tried: turns.length, most: turns.length ? Math.max(...turns) : null, set: seats.map((s) => s.of.input.mouse.aimAssist), rule: window.__cs.rules?.()?.aimAssist ?? null });
          }
          put = beside();
          if (put) Object.assign(input, put);
        });
      }),
    [shooter - 1, times, ms],
  );

/** The browser's own mouse: does a click take it, does a move turn the shooter's view (and only that), does a click fire, does the right button aim, also for a shot fired while it is held? */
export async function mouse(page, shooter, { clicks = 3, aim = true } = {}) {
  const size = page.viewportSize();
  const [x, y] = [Math.round(size.width / 2), Math.round(size.height / 2)];
  const views = () => page.evaluate((i) => { const a = window.__cs.input, b = window.__couch.seats[0].seat.input; return (i ? [b, a] : [a, b]).map((v) => [v.yaw, v.pitch]); }, shooter - 1);
  await page.evaluate(() => window.__cs.input.setTouchEngaged?.(false));
  await page.mouse.click(x, y);
  const taken = await page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 15000 }).then(() => true, () => false);
  if (!taken) return { taken };
  await pictures(page, 3);
  const before = await views();
  await page.mouse.move(x + 60, y - 12, { steps: 4 });
  await pictures(page, 3);
  const after = await views();
  const turned = [after[0][0] - before[0][0], after[0][1] - before[0][1]];
  const had = await counted(page);
  for (let i = 0; i < clicks; i++) {
    await page.mouse.down();
    await page.mouse.up();
    await pictures(page, 4);
  }
  // (The drill counts a shot once the picture after it is known, and asks three times a second.)
  await page.waitForFunction((n) => window.__drill.rounds.length >= n, had + clicks, { timeout: 20000 }).catch(() => {});
  const fired = (await counted(page)) - had;
  if (!aim) return { taken, turned, runnerPitch: after[1][1], fired, clicks };
  // Aimed: as the page shows it, and as the match has it (0 from the hip, 1 fully up to the sights: its shots spread less).
  const sights = () => page.evaluate(async (i) => {
    const { input, slot } = i ? window.__couch.seats[0].seat : window.__cs;
    return [!!input.zooming, await window.__sim.eval(((m, me, slot) => m.slots[slot].gun.ads).toString(), slot)];
  }, shooter - 1);
  await page.mouse.down({ button: 'right' });
  await pictures(page, 6);
  const [zoomed, aimed] = await sights();
  const hadNow = await counted(page);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForFunction((n) => window.__drill.rounds.length >= n, hadNow + 1, { timeout: 20000 }).catch(() => {});
  const firedAimed = (await counted(page)) - hadNow;
  const [, aimedStill] = await sights();
  await page.mouse.up({ button: 'right' });
  await pictures(page, 6);
  const letGo = await sights();
  return { taken, turned, runnerPitch: after[1][1], fired, clicks, zoomed, aimed, firedAimed, aimedStill, letGo };
}
