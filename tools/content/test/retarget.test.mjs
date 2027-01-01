import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import { climbInPlace, faceAhead, footDown, meshyName, plantedSpeed, qAngle, qFromTo, qinv, qmul, qrot, retargetClip, retargetFrame, reposeTurns, stripRootMotion, world } from '../retarget.mjs';
import { cutAs } from '../clip-set.mjs';
import { CLIP_SET_CLIMB_CLIPS, CLIP_SET_CLIPS, clipSetProblems } from '../character-manifests.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const axisAngle = (axis, a) => {
  const l = Math.hypot(...axis);
  return [...axis.map((x) => (x / l) * Math.sin(a / 2)), Math.cos(a / 2)];
};
const I = [0, 0, 0, 1];
const close = (a, b, eps = 1e-6) => a.every((x, i) => Math.abs(x - b[i]) < eps);

/**
 * A little skeleton in the shape both rigs share (hips, spine, one arm and one leg a side): `arm` is where the
 * upper arm points from the shoulder, `leg` where the thigh points; joint frames are turned by `frame` (rigs
 * differ in their joints' own axes) without moving the joints.
 */
function skeleton(names, { arm, leg, frame = I }) {
  const j = (n) => names[n] ?? n;
  const list = [
    [j('Hips'), null, [0, 1, 0]],
    [j('Spine'), j('Hips'), [0, 0.3, 0]],
    [j('LeftArm'), j('Spine'), [0.2, 0.2, 0]],
    [j('LeftForeArm'), j('LeftArm'), arm.map((x) => x * 0.3)],
    [j('LeftHand'), j('LeftForeArm'), arm.map((x) => x * 0.25)],
    [j('LeftUpLeg'), j('Hips'), [0.1, -0.05, 0]],
    [j('LeftLeg'), j('LeftUpLeg'), leg.map((x) => x * 0.45)],
    [j('LeftFoot'), j('LeftLeg'), leg.map((x) => x * 0.42)],
    [j('LeftToeBase'), j('LeftFoot'), [0, -0.05, 0.12]],
    [j('RightUpLeg'), j('Hips'), [-0.1, -0.05, 0]],
    [j('RightLeg'), j('RightUpLeg'), [0, -0.45, 0]],
    [j('RightFoot'), j('RightLeg'), [0, -0.42, 0]],
  ];
  const index = new Map(list.map(([n], i) => [n, i]));
  // Every joint's world frame is `frame`: locally the root carries it and the rest are identity, with offsets
  // expressed in the parent's (turned) frame.
  return {
    names: list.map(([n]) => n),
    parent: list.map(([, p]) => (p ? index.get(p) : -1)),
    rest: list.map(([, p, t]) => ({ t: p ? qrot(qinv(frame), t) : t, q: p ? I : frame, s: 1 })),
  };
}
const RIG_NAMES = { Hips: 'pelvis', Spine: 'spine_03', LeftArm: 'upperarm_l', LeftForeArm: 'lowerarm_l', LeftHand: 'hand_l', LeftUpLeg: 'thigh_l', LeftLeg: 'calf_l', LeftFoot: 'foot_l', LeftToeBase: 'ball_l', RightUpLeg: 'thigh_r', RightLeg: 'calf_r', RightFoot: 'foot_r' };
const MAP = Object.fromEntries(Object.entries(RIG_NAMES).map(([m, r]) => [r, m]));
// The source stands in an A-pose (arm 45 degrees down, legs apart); the rig in a T-pose with its own joint axes.
const SRC = skeleton({}, { arm: [Math.SQRT1_2, -Math.SQRT1_2, 0], leg: [0.12, -1, 0] });
const RIG = skeleton(RIG_NAMES, { arm: [1, 0, 0], leg: [0, -1, 0], frame: axisAngle([1, 0, 0], -Math.PI / 2) });
const byName = (skel, w) => new Map(skel.names.map((n, i) => [n, w[i]]));

describe('meshyName', () => {
  it('reads Mixamo names as Meshy names (the spine counted down from the chest)', () => {
    expect(meshyName('mixamorig:Spine')).toBe('Spine02');
    expect(meshyName('mixamorig:Spine2')).toBe('Spine');
    expect(meshyName('mixamorig:LeftArm')).toBe('LeftArm');
    expect(meshyName('Hips')).toBe('Hips');
  });
});

describe('rest-pose compensation', () => {
  const srcRest = world(SRC, SRC.rest);
  const rigRest = world(RIG, RIG.rest);
  const rigByName = byName(RIG, rigRest);
  const turns = reposeTurns(SRC, srcRest, rigByName);
  const rigParent = new Map(RIG.names.map((n, i) => [n, RIG.parent[i] >= 0 ? RIG.names[RIG.parent[i]] : null]));

  it('turns the A-pose arm and spread leg onto the rig T-pose', () => {
    const arm = qrot(turns.get('LeftArm'), [Math.SQRT1_2, -Math.SQRT1_2, 0]);
    expect(close(arm, [1, 0, 0], 1e-9)).toBe(true);
    const leg = qrot(turns.get('LeftUpLeg'), [0.12, -1, 0].map((x) => x / Math.hypot(0.12, 1)));
    expect(close(leg, [0, -1, 0], 1e-9)).toBe(true);
    // A joint with no rule takes its parent's turn (the spine none at all).
    expect(qAngle(turns.get('Spine'), I)).toBeLessThan(1e-9);
  });

  /** Where a rig joint's bone points (to its child) in a rig pose given by local rotations. */
  const rigBone = (local, joint, child) => {
    const pose = RIG.rest.map((r, i) => (local.has(RIG.names[i]) ? { ...r, q: local.get(RIG.names[i]) } : r));
    const w = world(RIG, pose);
    const [a, b] = [w[RIG.names.indexOf(joint)].t, w[RIG.names.indexOf(child)].t];
    const d = [0, 1, 2].map((k) => b[k] - a[k]);
    return { dir: d.map((x) => x / Math.hypot(...d)), w };
  };

  it('puts the rig in the source\'s own pose: at the source\'s rest, the rig\'s T-pose arm hangs as the A-pose arm did', () => {
    const local = retargetFrame(byName(SRC, srcRest), byName(SRC, srcRest), turns, rigByName, rigParent, MAP);
    expect(close(rigBone(local, 'upperarm_l', 'lowerarm_l').dir, [Math.SQRT1_2, -Math.SQRT1_2, 0], 1e-6)).toBe(true);
    const leg = [0.12, -1, 0].map((x) => x / Math.hypot(0.12, 1));
    expect(close(rigBone(local, 'thigh_l', 'calf_l').dir, leg, 1e-6)).toBe(true);
    // The spine was not re-posed: at its rig rest.
    expect(qAngle(local.get('spine_03'), RIG.rest[RIG.names.indexOf('spine_03')].q)).toBeLessThan(1e-6);
  });

  it('applies a source joint\'s world turn to the rig\'s joint (whatever either rest pose and joint axes)', () => {
    const turn = axisAngle([0.3, 1, 0.2], 0.5);
    const pose = SRC.rest.map((r, i) => (SRC.names[i] === 'LeftArm' ? { ...r, q: qmul(qmul(qinv(srcRest[SRC.parent[i]].q), turn), srcRest[i].q) } : r));
    const now = world(SRC, pose);
    const local = retargetFrame(byName(SRC, now), byName(SRC, srcRest), turns, rigByName, rigParent, MAP);
    const { dir, w } = rigBone(local, 'upperarm_l', 'lowerarm_l');
    // The arm points where the source's does now.
    expect(close(dir, qrot(turn, [Math.SQRT1_2, -Math.SQRT1_2, 0]), 1e-6)).toBe(true);
    // Its frame: the rig's T-pose frame, re-posed onto the source's rest, then turned as the source's was.
    const ia = RIG.names.indexOf('upperarm_l');
    expect(qAngle(w[ia].q, qmul(qmul(turn, qinv(turns.get('LeftArm'))), rigRest[ia].q))).toBeLessThan(1e-6);
    // The forearm keeps its place on the upper arm.
    expect(close(rigBone(local, 'lowerarm_l', 'hand_l').dir, dir, 1e-6)).toBe(true);
  });

  it('qFromTo takes one direction onto another', () => {
    expect(close(qrot(qFromTo([0, 0, 1], [1, 0, 0]), [0, 0, 1]), [1, 0, 0], 1e-9)).toBe(true);
    expect(close(qrot(qFromTo([0, 1, 0], [0, -1, 0]), [0, 1, 0]), [0, -1, 0], 1e-9)).toBe(true);
  });
});

describe('root motion', () => {
  it('strips the travel across the ground and keeps the bob', () => {
    const n = 31;
    const pos = Array.from({ length: n }, (_, i) => [0.02 * Math.sin(i), 0.9 + 0.03 * Math.cos((i / (n - 1)) * 4 * Math.PI), -0.85 * (i / (n - 1))]);
    const out = stripRootMotion(pos);
    expect(close(out[0], pos[0], 1e-12)).toBe(true);
    expect(Math.abs(out[n - 1][2] - out[0][2])).toBeLessThan(1e-12);
    for (let i = 0; i < n; i++) expect(out[i][1]).toBe(pos[i][1]);
    // Midway the travel so far is gone (the sway stays).
    expect(out[15][2]).toBeCloseTo(0, 12);
    expect(out[15][0]).toBeCloseTo(pos[15][0] - (pos[n - 1][0] - pos[0][0]) * 0.5, 12);
  });

  it('measures a clip\'s ground speed and direction from the planted foot, and where the left foot lands', () => {
    // In place: each foot slides back under the body at 1.2 m/s for half the loop (on the ground), then swings forward.
    const n = 61;
    const dt = 1 / 30;
    const T = (n - 1) * dt;
    const foot = (offset) =>
      Array.from({ length: n }, (_, i) => {
        const p = (i / (n - 1) + offset) % 1;
        const stance = p < 0.5;
        const z = stance ? 0.3 - 1.2 * p * T : 0.3 - 1.2 * 0.5 * T + ((p - 0.5) / 0.5) * 1.2 * 0.5 * T;
        return [0.1, stance ? 0.08 : 0.08 + 0.1 * Math.sin(((p - 0.5) / 0.5) * Math.PI), z];
      });
    const left = foot(0.75);
    const r = plantedSpeed([left, foot(0.25)], dt);
    expect(r.speed).toBeCloseTo(1.2, 1);
    expect(r.dir[1]).toBeGreaterThan(0.99);
    // The left foot is set down a quarter of the loop in (its stance starts at p = 0, offset by 0.75).
    expect(footDown(left, r.dir)).toBeCloseTo(0.25, 1);
    // Walking backwards the planted foot slides forward: the direction turns round.
    const back = plantedSpeed([left, foot(0.25)].map((f) => f.map(([x, y, z]) => [x, y, -z])), dt);
    expect(back.dir[1]).toBeLessThan(-0.99);
  });
});

describe('retargetClip', () => {
  it('plays a source clip in place on the rig: hips scaled to its legs, travel stripped', () => {
    // The source walks forward 1 m in a second, bobbing 4 cm, its arm still.
    const times = Array.from({ length: 31 }, (_, i) => i / 30);
    const hips = times.flatMap((t) => [0, 1 + 0.04 * Math.sin(t * 2 * Math.PI), t]);
    const r = retargetClip(SRC, { Hips: { t: [times, hips] } }, times, RIG);
    const pelvis = RIG.names.indexOf('pelvis');
    // The rig's pelvis is its root here (no parent): the track is its world place.
    const rest = RIG.rest[pelvis].t;
    const k = r.legScale;
    expect(k).toBeGreaterThan(0.9);
    expect(k).toBeLessThan(1.1);
    expect(close(r.pelvis[0], rest, 1e-9)).toBe(true);
    expect(r.pelvis[30][2]).toBeCloseTo(rest[2], 9);
    expect(r.pelvis[8][1]).toBeCloseTo(rest[1] + 0.04 * Math.sin((8 / 30) * 2 * Math.PI) * k, 9);
    // Nothing turned: every frame the source's rest pose (the same rotations throughout).
    for (const f of r.frames) for (const [n, q] of f) expect(qAngle(q, r.frames[0].get(n))).toBeLessThan(1e-6);
  });
});

describe('climbing clips on the spot', () => {
  it('take the rise off and keep the hips over the rest point', () => {
    const path = [[0.9, 0.8, 0.4], [0.95, 1.1, 0.45], [1.0, 1.25, 0.5]];
    const still = climbInPlace(path, [0, 1, 0]);
    expect(still[0]).toEqual([0, 0.8, 0]);
    // The last frame back where the first one was: the clip loops on the spot.
    for (let k = 0; k < 3; k++) expect(still[2][k]).toBeCloseTo(still[0][k], 9);
    // The bob within it is kept: the middle frame sits 0.075 m above the straight line from first to last.
    expect(still[1][1]).toBeCloseTo(0.875, 9);
    expect(still[1][0]).toBe(0);
    expect(still[1][2]).toBe(0);
  });

  it('turn the hips back to face ahead, keeping their lean', () => {
    const lean = axisAngle([1, 0, 0], 0.3);
    const turned = qmul(axisAngle([0, 1, 0], 2.5), lean);
    const [, v] = faceAhead([[0], turned]);
    expect(qAngle(v, lean)).toBeLessThan(1e-6);
  });
});

describe('a clip cut to what the game plays of it', () => {
  /** One joint turning evenly about the vertical through `degrees` in `seconds`, and moving up a metre. */
  const turning = (seconds, degrees, fps = 30) => {
    const doc = new Document();
    const buffer = doc.createBuffer();
    const node = doc.createNode('pelvis');
    const times = Array.from({ length: seconds * fps + 1 }, (_, i) => i / fps);
    const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer);
    const anim = doc.createAnimation('clip_climb_loop');
    const add = (path, type, values) => {
      const output = doc.createAccessor().setType(type).setArray(new Float32Array(values.flat())).setBuffer(buffer);
      const sampler = doc.createAnimationSampler().setInput(input).setOutput(output);
      anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
    };
    const half = (t) => ((t / seconds) * degrees * Math.PI) / 360;
    add('rotation', 'VEC4', times.map((t) => [0, Math.sin(half(t)), 0, Math.cos(half(t))]));
    add('translation', 'VEC3', times.map((t) => [0, t / seconds, 0]));
    return { doc, anim };
  };
  const report = { from: 'Climb', seconds: 2, rise: 0.5 };

  it('keeps that part at that rate, where the clip had it, the turns in 16 bits', () => {
    const { doc, anim } = turning(2, 90);
    const r = cutAs(doc, 'clip_climb_loop', { use: [0.25, 0.75], fps: 10 }, report);
    expect(r).toEqual({ from: 'Climb', seconds: 1, rise: 0.5, use: [0.25, 0.75], fps: 10 });
    const [turn, up] = anim.listSamplers().map((s) => s.getOutput());
    expect(anim.listSamplers()[0].getInput().getCount()).toBe(11);
    expect(turn.getArray()).toBeInstanceOf(Int16Array);
    for (const [i, share] of [[0, 0.25], [5, 0.5], [10, 0.75]]) {
      const [, y, , w] = turn.getElement(i, []);
      expect((Math.atan2(y, w) * 360) / Math.PI).toBeCloseTo(share * 90, 1);
      expect(up.getElement(i, [])[1]).toBeCloseTo(share, 4);
    }
  });

  it('leaves one cut so already as it is, and won’t cut one again another way', () => {
    const { doc, anim } = turning(2, 90);
    const cut = { use: [0.25, 0.75], fps: 10 };
    const r = cutAs(doc, 'clip_climb_loop', cut, report);
    const was = anim.listSamplers()[0].getOutput().getArray();
    expect(cutAs(doc, 'clip_climb_loop', cut, r)).toBe(r);
    expect(anim.listSamplers()[0].getOutput().getArray()).toBe(was);
    expect(() => cutAs(doc, 'clip_climb_loop', { use: [0, 1], fps: 10 }, r)).toThrow(/needs its download/);
    expect(cutAs(doc, 'clip_climb_loop', undefined, report)).toBe(report);
  });

  it('the set says it right', () => {
    const def = JSON.parse(readFileSync(join(ROOT, 'content/clip-sets/shooter.json'), 'utf8'));
    expect(clipSetProblems(def)).toEqual([]);
    const wrong = (cut) => clipSetProblems({ ...def, clips: { ...def.clips, clip_climb_loop: { ...def.clips.clip_climb_loop, cut } } });
    for (const cut of [{}, { use: [0.5, 0.2], fps: 10 }, { use: [0, 1.2], fps: 10 }, { use: [0, 1], fps: 60 }]) expect(wrong(cut).join()).toMatch(/clip_climb_loop\.cut/);
  });
});

describe('the shared clip set', () => {
  const file = join(ROOT, 'packages/client/public/characters/shooter_clips.glb');
  it.skipIf(!existsSync(file))('holds the clips its definition names, on the rig\'s joints, with their measured loops', async () => {
    const doc = await new NodeIO().read(file);
    const def = JSON.parse(readFileSync(join(ROOT, 'content/clip-sets/shooter.json'), 'utf8'));
    const names = doc.getRoot().listAnimations().map((a) => a.getName());
    expect(names.sort()).toEqual(Object.keys(def.clips).sort());
    for (const n of names) expect([...CLIP_SET_CLIPS, ...CLIP_SET_CLIMB_CLIPS]).toContain(n);
    const top = doc.getRoot().listScenes()[0].listChildren()[0];
    const loops = top.getExtras().clips;
    const rigNodes = new Set((await new NodeIO().read(join(ROOT, 'packages/client/public/characters/rig.glb'))).getRoot().listNodes().map((n) => n.getName()));
    for (const a of doc.getRoot().listAnimations()) {
      for (const ch of a.listChannels()) expect(rigNodes.has(ch.getTargetNode().getName())).toBe(true);
      // Only the hips move; every other joint only turns.
      expect(a.listChannels().filter((c) => c.getTargetPath() === 'translation').map((c) => c.getTargetNode().getName())).toEqual(['pelvis']);
      const l = loops[a.getName()];
      expect(l.seconds).toBeGreaterThan(0.3);
      // A ladder clip plays on the spot and records its rise instead of a ground speed (climbInPlace).
      if (CLIP_SET_CLIMB_CLIPS.includes(a.getName())) expect(l.speed).toBe(0);
      else expect(l.speed).toBeGreaterThan(0.1);
      // Each clip records the download it came from, as its definition says.
      expect(l.src).toBe(def.sources[def.clips[a.getName()].from].community.model);
      expect(l.from).toBe(def.clips[a.getName()].clip);
      // Cut as its definition says (`cut`).
      const { cut } = def.clips[a.getName()];
      expect([l.use, l.fps]).toEqual([cut?.use, cut?.fps]);
    }
    // Walking forward and back: which way each goes, and the run is the fastest; the running shot runs forward.
    expect(loops.clip_run.dir[1]).toBeGreaterThan(0.95);
    expect(loops.clip_shoot_run.dir[1]).toBeGreaterThan(0.95);
    expect(loops.clip_shoot_back.dir[1]).toBeLessThan(-0.95);
    // The ladder clips go up: the fast climb rises quickest, the loop faster than the slow one.
    if (loops.clip_climb_loop) {
      expect(loops.clip_climb_fast.rise).toBeGreaterThan(loops.clip_climb_loop.rise);
      expect(loops.clip_climb_loop.rise).toBeGreaterThan(loops.clip_climb_slow.rise * 0.8);
      for (const c of CLIP_SET_CLIMB_CLIPS) expect(loops[c].rise).toBeGreaterThan(0.1);
    }
    expect(loops.clip_run.speed).toBeGreaterThan(loops.clip_walk.speed);
  });
});
