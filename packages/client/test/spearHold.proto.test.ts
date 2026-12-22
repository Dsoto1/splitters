// CQ01-SPEAR-HOLD study (proto/cq01-spear-hold; never merges): the two-handed spear in third person, on the game's own
// bodies and animator, no browser. For each body, guard and moment: the drawn left hand's gap from the shaft's line, how
// far it is from its point, both elbows (180 straight), both wrists (0 at rest), where the shaft points.
//   GUARDS='name={"out":-0.1};other={...}' LOOKS=core.aztecjaguar,... OUT=file.json npx vitest run test/spearHold.proto.test.ts
import { it, vi } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { PICKABLE_LOOKS, PLAYER, getWeapon } from '@tiletrigger/shared';

import { skinnedWorld } from '../src/game/handProbe.ts';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return { ...real, LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) => real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts) };
});
type Any = any;
const deg = (r: number) => +((r * 180) / Math.PI).toFixed(1);
const ang = (a: Vector3, b: Vector3) => deg(Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(a.normalizeToNew(), b.normalizeToNew())))));

const mid0 = (at: (n: string) => Vector3) => at('pelvis');

/** How far ahead of `p` along `d` the weapon's foremost vertex is (world m). */
function tipAt(node: Any, p: Vector3, d: Vector3): number {
  let far = 0;
  for (const m of node.getChildMeshes(false)) {
    const v = m.getVerticesData('position');
    if (!v) continue;
    const w = m.computeWorldMatrix(true);
    for (let i = 0; i < v.length; i += 3) far = Math.max(far, Vector3.Dot(Vector3.TransformCoordinates(new Vector3(v[i], v[i + 1], v[i + 2]), w).subtract(p), d));
  }
  return far;
}

/** The shaft's length inside the skin (model m): its line cut by every skin triangle not on an arm, paired in order. */
function insideBody(meshes: readonly Any[], p: Vector3, d: Vector3, s: number): number {
  let total = 0;
  for (const m of meshes) {
    if (!m.skeleton || m.isDisposed() || !m.isEnabled() || !m.isVisible) continue;
    const w = skinnedWorld(m);
    const idx = m.getIndices();
    const bi = m.getVerticesData('matricesIndices');
    const bw = m.getVerticesData('matricesWeights');
    if (!w || !idx || !bi || !bw) continue;
    const arm = m.skeleton.bones.map((b: Any) => /(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb|clavicle)/.test(b.getTransformNode()?.name ?? b.name));
    const onArm = (v: number) => { let x = 0; for (let k = 0; k < 4; k++) if (arm[bi[v * 4 + k]!]) x += bw[v * 4 + k]!; return x > 0.4; };
    const hits: { t: number; into: boolean }[] = [];
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i]!, idx[i + 1]!, idx[i + 2]!];
      const A = new Vector3(w[a * 3]!, w[a * 3 + 1]!, w[a * 3 + 2]!);
      const e1 = new Vector3(w[b * 3]! - A.x, w[b * 3 + 1]! - A.y, w[b * 3 + 2]! - A.z);
      const e2 = new Vector3(w[c * 3]! - A.x, w[c * 3 + 1]! - A.y, w[c * 3 + 2]! - A.z);
      const h = Vector3.Cross(d, e2);
      const det = Vector3.Dot(e1, h);
      if (Math.abs(det) < 1e-12) continue;
      const q0 = p.subtract(A);
      const u = Vector3.Dot(q0, h) / det;
      if (u < 0 || u > 1) continue;
      const q = Vector3.Cross(q0, e1);
      const v = Vector3.Dot(d, q) / det;
      if (v < 0 || u + v > 1) continue;
      const t = Vector3.Dot(e2, q) / det;
      if (t < -0.75 * s || t > 1.35 * s || onArm(a) || onArm(b) || onArm(c)) continue;
      hits.push({ t, into: det > 0 });
    }
    hits.sort((x, y) => x.t - y.t);
    const u = hits.filter((x, i) => !i || x.t - hits[i - 1]!.t > 0.002 * s);
    for (let i = 0; i + 1 < u.length; i += 2) total += u[i + 1]!.t - u[i]!.t;
  }
  return total / s;
}

it('measures the spear hold', async () => {
  vi.spyOn(BaseTexture.prototype, 'getSize').mockImplementation(function (this: BaseTexture) {
    return /skin_/.test(this.name) ? { width: 1024, height: 1024 } : /hair_/.test(this.name) ? { width: 512, height: 512 } : { width: 256, height: 256 };
  });
  vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(function (this: BaseTexture) {
    const { width, height } = this.getSize();
    return Promise.resolve(new Uint8Array(width * height * 4));
  });
  const { CharacterAnimator } = await import('../src/game/characterAnimator.ts');
  await import('../src/game/standLegs.ts');
  const { CharacterLibrary } = await import('../src/content/characters.ts');
  const { ModelLibrary } = (await import('../src/content/models.ts')) as Any;
  const G = await import('../src/game/shieldArm3p.ts');
  const { useShieldArm3p } = (await import('../src/game/characterAnimator.ts')) as Any;
  useShieldArm3p(G.SHIELD_ARM_3P);
  const engine = new NullEngine();
  const scene = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 1.5, -4), scene).setTarget(new Vector3(0, 1, 0));
  const lib = new CharacterLibrary(scene, { atlas: true });
  const models = new ModelLibrary(scene);
  let t = performance.now();
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => t);
  const guard = G.SPEAR_GUARD_3P as Any;
  const shipped = { ...guard };
  const guards: [string, Any][] = [['today', {}], ...(process.env.GUARDS ?? '').split(';').filter(Boolean).map((g): [string, Any] => [g.slice(0, g.indexOf('=')), JSON.parse(g.slice(g.indexOf('=') + 1))])];
  const looks = process.env.LOOKS === 'all' ? PICKABLE_LOOKS.map((l) => l.id) : (process.env.LOOKS ?? 'core.aztecjaguar').split(',');
  if (process.env.PART) { const [k, n] = process.env.PART.split('/').map(Number) as [number, number]; looks.splice(0, looks.length, ...looks.filter((_, i) => i % n === k)); }
  const def = getWeapon('core.spear');
  const rows: Any[] = [];
  for (const look of looks) {
    const ch = await lib.create({ look }, `s_${look}`);
    const { min, max } = ch.root.getHierarchyBoundingVectors(true);
    if (process.env.FIT !== 'off') ch.root.scaling.scaleInPlace((PLAYER.height * ch.root.scaling.y) / Math.max(0.5, max.y - min.y));
    const anim = new CharacterAnimator(scene, ch) as Any;
    anim.closeUp = true;
    const node = await models.instantiate(def.view.model, `w_${look}`);
    // (`slide` in a guard: the left hand's point that much further back on the shaft, model m, third person only.)
    const hold = { ...def.view.hold, support: [...def.view.hold.support!] } as Any;
    const point = hold.support[2];
    anim.hold(node, hold);
    let shieldNode: Any = null;
    const run = (n: number, s: Any = {}) => {
      for (let i = 0; i < n; i++) {
        t += 1000 / 60;
        anim.stepAt(t);
        anim.update(1 / 60, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false, ...s });
        scene.render();
      }
    };
    const at = (n: string) => (ch.joints.get(n)!.computeWorldMatrix(true), ch.joints.get(n)!.getAbsolutePosition().clone());
    const read = (moment: string, name: string, body = true) => {
      const d = anim.drawnGrip();
      const m = node.computeWorldMatrix(true);
      const shaft = Vector3.TransformNormal(new Vector3(0, 0, 1), m).normalize();
      const p = Vector3.TransformCoordinates(new Vector3(...(def.view.hold.grip as [number, number, number])), m);
      const s = Math.abs(ch.root.absoluteScaling.x);
      const right = at('upperarm_r').subtract(at('upperarm_l'));
      right.y = 0;
      right.normalize();
      const row: Any = { look, guard: name, moment, gap: d?.atL ? +(Math.hypot(d.atL[0], d.atL[1]) * 100).toFixed(1) : null, along: d?.atL ? +(d.atL[2] * 100).toFixed(1) : null, rMiss: d?.r != null ? +(d.r * 100).toFixed(1) : null, palmL: d?.palmL != null ? +d.palmL.toFixed(2) : null, up: deg(Math.asin(shaft.y)), across: deg(Math.asin(-Vector3.Dot(shaft, right))) };
      { const A = anim.arms.l; row.offset = +(A.gripOffset * 100).toFixed(1); row.palmFromWrist = +(A.palm.length() * 100).toFixed(1); row.handLong = +(A.span * 100).toFixed(1); row.curl = A.curl; }
      for (const k of ['l', 'r'] as const) {
        const S = at(`upperarm_${k}`), E = at(`lowerarm_${k}`), W = at(`hand_${k}`);
        row[`elbow${k}`] = ang(S.subtract(E), W.subtract(E));
        const arm = anim.arms?.[k];
        if (arm?.handRest) row[`wrist${k}`] = deg(2 * Math.acos(Math.min(1, Math.abs(arm.hand.rotationQuaternion.x * arm.handRest.x + arm.hand.rotationQuaternion.y * arm.handRest.y + arm.hand.rotationQuaternion.z * arm.handRest.z + arm.hand.rotationQuaternion.w * arm.handRest.w))));
        // The shaft's line from this shoulder, model m, against the straight arm.
        const v = S.subtract(p);
        row[`shoulder${k}`] = +((v.subtract(shaft.scale(Vector3.Dot(v, shaft))).length() / s) * 100).toFixed(1);
      }
      // The spear's point (its foremost vertex along the shaft), from the middle of the shoulders: ahead and up, model cm.
      const mid = at('upperarm_r').add(at('upperarm_l')).scale(0.5);
      const fwd = Vector3.Cross(right, Vector3.Up());
      const tip = p.add(shaft.scale(tipAt(node, p, shaft)));
      row.tipAhead = Math.round((Vector3.Dot(tip.subtract(mid), fwd) / s) * 100);
      row.tipUp = Math.round(((tip.y - mid.y) / s) * 100);
      row.handAhead = Math.round((Vector3.Dot(at('hand_r').subtract(mid), fwd) / s) * 100);
      // The rear hand from its own hip joint (the owner's "rear hand by the hip").
      row.handHip = +((Vector3.Distance(at('hand_r'), at('thigh_r')) / s) * 100).toFixed(1);
      // How far apart the hands are along the shaft (their drawn middles), and what the slide did.
      if (d?.atL && d?.atR) row.apart = Math.round((def.view.hold.support![2] - def.view.hold.grip[2] + d.atL[2] - d.atR[2] - (def.view.hold.support![2] - hold.support[2])) * 100);
      if (anim.supportHold) [row.slid, row.short] = [Math.round(anim.supportHold.slid * 100), +(anim.supportHold.short * 100).toFixed(1)];
      // Where the right hand and the spear are, model cm, to compare with today's.
      row.at = [...at('hand_r').subtract(mid0(at)).asArray(), ...shaft.scale(s).asArray()].map((v) => Math.round((v / s) * 1000) / 10);
      // Where the shaft goes through the body (arms and hands left out): the length of it inside the drawn skin, cm.
      if (body && moment !== 'strike') row.inside = +(insideBody(ch.meshes, p, shaft, s) * 100).toFixed(1);
      rows.push(row);
      return row;
    };
    run(60);
    for (const [name, g] of guards) {
      Object.assign(guard, shipped, g);
      hold.support[2] = point - (g.slide ?? 0);
      (globalThis as Any).__spearSlide = g.slideOn;
      anim.supportHold = null;
      (globalThis as Any).__spearReach = g.fill ? { fill: g.fill, most: g.most ?? 0.25 } : undefined;
      run(40);
      read('idle', name);
      if (process.env.JUMP) {
        // Frame by frame: the left hand along the shaft (drawn, model cm) and the slide, walking, running and as the view turns.
        const wave = (i: number, n: number) => Math.sin((i / n) * Math.PI * 2);
        for (const [mv, st, n] of [['still', () => ({}), 60], ['walk', () => ({ speed: 3 }), 90], ['run', () => ({ speed: 6 }), 90], ['look up and down, 2 s', (i: number) => ({ pitch: 0.7 * wave(i, 120) }), 120], ['turn aim, 2 s', (i: number) => ({ aimYaw: 0.5 * wave(i, 120) }), 120], ['walk and look', (i: number) => ({ speed: 3, pitch: 0.7 * wave(i, 120) }), 120]] as [string, (i: number) => Any, number][]) {
          run(40, st(0));
          const z: number[] = [];
          const sl: number[] = [];
          for (let i = 0; i < n; i++) {
            run(1, st(i));
            const at = anim.drawnGrip()?.atL;
            z.push((at[2] - (point - hold.support[2])) * 100);
            sl.push((anim.supportHold?.slid ?? 0) * 100);
          }
          const step = (v: number[]) => v.slice(1).map((x, i) => Math.abs(x - v[i]!));
          // Back and forth: steps of the slide that turn round within 6 frames of the last one.
          const ch = sl.slice(1).map((x, i) => Math.sign(+(x - sl[i]!).toFixed(3))).map((d, i) => [d, i] as const).filter(([d]) => d);
          rows.push({ look, guard: name, moment: 'jump', mv, handStep: +Math.max(...step(z)).toFixed(2), handRange: +(Math.max(...z) - Math.min(...z)).toFixed(1), slideStep: +Math.max(...step(sl)).toFixed(2), slideRange: +(Math.max(...sl) - Math.min(...sl)).toFixed(1), flips: ch.slice(1).filter(([d, i], k) => d !== ch[k]![0] && i - ch[k]![1] <= 6).length });
        }
        continue;
      }
      if (process.env.IDLE === 'only') continue;
      for (const [mv, st] of (process.env.MOVES === 'off' ? [] : ([['walk', { speed: 3 }], ['run', { speed: 6 }], ['strafe', { speed: 3, moveAngle: Math.PI / 2 }], ['crouch', { stance: 1 }], ['up', { pitch: 0.7 }], ['down', { pitch: -0.7 }]] as [string, Any][]).filter(([m]) => !process.env.MOVES || process.env.MOVES.split(',').includes(m))) as [string, Any][]) {
        run(60, st);
        const w: Any[] = [];
        for (let i = 0; i < 8; i++) {
          run(8, st);
          w.push(read(mv, name, i === 7));
          rows.pop();
        }
        const worst = w.reduce((a, b) => (b.gap > a.gap ? b : a));
        rows.push({ ...worst, inside: w[7].inside, mean: +(w.reduce((a, b) => a + b.gap, 0) / w.length).toFixed(1) });
      }
      if (process.env.STRIKE === 'off') continue;
      run(60);
      anim.trigger('melee');
      for (const f of [0, 3, 3, 3, 6, 9, 12, 24]) {
        run(f);
        const r = read('strike', name);
        r.frame = rows.filter((q) => q.look === look && q.guard === name && q.moment === 'strike').length;
      }
    }
    Object.assign(guard, shipped);
    hold.support[2] = point;
    (globalThis as Any).__spearReach = undefined;
    (globalThis as Any).__spearSlide = false;
    if (process.env.SHIELD) {
      const sd = getWeapon(process.env.SHIELD);
      shieldNode = await models.instantiate(sd.view.model, `sh_${look}`);
      anim.holdShield(shieldNode, sd.view.hold);
      for (const [name, g] of guards) {
        Object.assign(guard, shipped, g);
        run(60);
        read('shield', name);
      }
      Object.assign(guard, shipped);
    }
    anim.dispose();
    ch.dispose();
  }
  clock.mockRestore();
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(rows, null, 0).replace(/\},\{/g, '},\n{'));
  for (const r of rows.filter((q) => ['idle', 'shield'].includes(q.moment))) { if (!process.env.OUT) console.log(JSON.stringify(r)); }
  scene.dispose();
  engine.dispose();
}, 1800000);
