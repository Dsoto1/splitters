/**
 * SMOKE-SEE-THROUGH: on High a fighter in a smoke grenade's cloud showed through it, as the corner shading (worked out
 * from the solid scene) was laid over the smoke. Run on a page already playing (`window.__cs`, the match on the page or
 * in its worker): a thrown grenade's full cloud (5 m) 6 m ahead, a fighter 1.6 m behind its middle and then gone, and how much the picture differs
 * where they stood (`drawn`: they really were). `plain`: the same with no corner shading, as Low, Medium and a split
 * screen draw it. Measured 2026-12-24 at noon, this cloud:
 * 1.94 with the last step before the repair (the check fails), at most 0.05 after it, 0.10 on Medium.
 */
import { PNG } from 'pngjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The mean difference, 0 to 255, of two pictures' 8 px squares over a part of the view (squares: grain cancels out). */
export function squaresDiffer(a, b, [x0, y0, x1, y1]) {
  const S = 8;
  let sum = 0;
  let n = 0;
  for (let y = Math.floor(y0 * a.height); y + S <= y1 * a.height; y += S) {
    for (let x = Math.floor(x0 * a.width); x + S <= x1 * a.width; x += S) {
      let d = 0;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const k = ((y + j) * a.width + x + i) * 4;
        for (let c = 0; c < 3; c++) d += a.data[k + c] - b.data[k + c];
      }
      sum += Math.abs(d) / (S * S * 3);
      n++;
    }
  }
  return n ? sum / n : 0;
}

export async function smokeHides(page, { sim, from = null, timeout = 120000, save = null, plain = false }) {
  const frames = async (n) => {
    const f = await page.evaluate(() => window.__cs.view.scene.getFrameId());
    await page.waitForFunction((k) => window.__cs.view.scene.getFrameId() >= k, f + n, { timeout, polling: 200 });
  };
  // (A small view: High draws slowly on a machine without a graphics card.)
  const size = page.viewportSize();
  await page.setViewportSize({ width: 640, height: 360 });
  // The longest clear view from where you stand; the camera held there, the hands and the HUD out of it.
  const spot = await sim(page, (m, me, from) => {
    const p = from ?? me.move.pos;
    let best = { l: 0, a: 0 };
    for (let i = 0; i < 32; i++) {
      const a = (i / 16) * Math.PI;
      const l = m.physics.raycastHit({ x: p.x, y: p.y + 1, z: p.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 40)?.dist ?? 40;
      if (l > best.l) best = { l, a };
    }
    return { x: p.x, y: p.y, z: p.z, ...best };
  }, from);
  const at = (d) => ({ x: spot.x + Math.sin(spot.a) * d, y: spot.y, z: spot.z + Math.cos(spot.a) * d });
  await page.evaluate((s) => {
    const v = window.__cs.view;
    const orig = v.setCamera;
    window.__smokeView = { orig };
    v.setCamera = (_eye, _yaw, _pitch, _fov, ...rest) => orig.call(v, { x: s.x, y: s.y + 1.65, z: s.z }, s.a, -0.08, 0.95, ...rest);
    const st = document.createElement('style');
    st.id = 'smoke-view';
    st.textContent = '#hud,.hud,#crosshair,.noticed-cue{visibility:hidden!important}';
    document.head.append(st);
  }, spot);
  // The bots held out of sight behind you, but the one asked for.
  const stand = (inSmoke) =>
    sim(page, (m, me, [there, away, yaw]) => {
      clearInterval(self.__smokePin);
      const pin = () => {
        for (const [i, c] of m.combatants().filter((c) => c.kind === 'bot').entries()) {
          if (!c.alive) m.spawn(c);
          c.health = c.maxHealth;
          c.move = { ...c.move, pos: { ...(i === 0 && there ? there : away) }, vx: 0, vz: 0, velY: 0, grounded: true };
          c.yaw = yaw;
          if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw, pitch: 0, buttons: 0 });
        }
        me.move = { ...me.move, vx: 0, vz: 0 };
      };
      pin();
      self.__smokePin = setInterval(pin, 20);
      return m.combatants().some((c) => c.kind === 'bot');
    }, [inSmoke ? at(7.6) : null, at(-3), spot.a + Math.PI]);
  const there = await stand(true);
  if (!there) throw new Error('no fighter to stand in the smoke (the page needs &bots=2: you and one more)');
  await sim(page, (m, me, c) => void m.spawnZone({ kind: 'smoke', radius: 5, seconds: 600 }, { x: c.x, y: c.y + 0.3, z: c.z }, { owner: 0, by: me, side: null }, 'smoke'), at(6));
  await page.waitForFunction(() => [...window.__cs.view.zoneVisuals.zones.values()].some((z) => z.kind === 'smoke' && z.radius > 4.9), null, { timeout, polling: 200 });
  const shot = async (name) => {
    await frames(4);
    const buf = await page.screenshot({ timeout });
    if (save) await save(name, buf);
    return PNG.sync.read(buf);
  };
  const shading = (on) =>
    page.evaluate((on) => {
      const ao = window.__cs.view.atmosphere.ssao;
      if (!ao) return false;
      window.__smokeAo ??= ao.totalStrength;
      ao.totalStrength = on ? window.__smokeAo : 0;
      return true;
    }, on);
  // The fighter's chest and head, where the cloud is thick (its rim lets a lit floor through, on every level).
  const part = [0.45, 0.38, 0.55, 0.6];
  const differs = {};
  // Whether somebody's body is among what the frame draws, where the fighter was put.
  const drawn = () =>
    page.evaluate((q) => {
      const a = window.__cs.view.scene.getActiveMeshes();
      for (let i = 0; i < a.length; i++) {
        const c = a.data[i].skeleton && a.data[i].getBoundingInfo().boundingBox.centerWorld;
        if (c && Math.hypot(c.x - q.x, c.z - q.z) < 1.5) return true;
      }
      return false;
    }, at(7.6));
  for (const [name, on] of [['shaded', true], ...(plain ? [['plain', false]] : [])]) {
    if (!(await shading(on)) && on) continue;
    await stand(true);
    await sleep(1500);
    const a = await shot(`${name}-with`);
    differs.drawn ??= await drawn();
    await stand(false);
    await sleep(1500);
    const b = await shot(`${name}-without`);
    differs[name] = squaresDiffer(a, b, part);
  }
  await shading(true);
  // As it was, but the bots are still held behind you: what is read next counts what is drawn.
  await sim(page, (m) => {
    m.zones.length = 0;
  });
  await page.evaluate(() => {
    window.__cs.view.setCamera = window.__smokeView.orig;
    document.getElementById('smoke-view')?.remove();
  });
  await page.setViewportSize(size);
  await page.waitForFunction(() => !window.__cs.view.zoneVisuals.zones.size, null, { timeout, polling: 200 }).catch(() => {});
  return { ...differs, spot };
}
