// The animation census of a match (tools/perf/match-profile.mjs, step `census`): from the distances of the characters
// in view, sampled through the match, how many character evaluations a second the animation LOD makes at a frame rate,
// with the bands alone and with the crowd rule (animLod.ts crowdStep, `?perfoff=animcrowd`), so the rule is measured on
// the map's own crowd without timing anything. Also with the frame governor at its full level (frameGovernor.ts
// governedShare: far characters a rung slower), and the characters casting shadows at its levels 0 and 1 (view.ts
// updateAvatars: the nearest SHADOW_CHARACTERS, none past CROWD_SHADOW_REACH in a crowd; docs/perf/2026-12-07-big-battles.md). Run by match-profile; on its own:
//   node --experimental-transform-types tools/perf/anim-census.mjs <census.json> [fps ...]
import { readFileSync } from 'node:fs';

const lod = await import('../../packages/client/src/game/animLod.ts');
const { screenShare } = await import('../../packages/client/src/game/ragdollBudget.ts');
const gov = await import('../../packages/client/src/game/frameGovernor.ts');

/**
 * Evaluations a second at `fps` over the samples ({ dt ms, fov, d: distances of the living characters in view }), each
 * character on its own StepClock and phase as GameView gives it.
 */
export function evaluations(census, fps, crowd, level = 0) {
  const frameMs = 1000 / fps;
  const clocks = new Map();
  let frame = 0;
  let evals = 0;
  let t = 0;
  for (const s of census.samples) {
    const near = s.d.map((x) => x.dist * x.dist).sort(lod.byNumber);
    const frames = Math.max(1, Math.round(s.dt / frameMs));
    for (let f = 0; f < frames; f++, frame++, t += frameMs) {
      for (const x of s.d) {
        const share = gov.governedShare(screenShare(x.dist, s.fov), level);
        const band = lod.animStepByShare(share);
        const step = crowd ? lod.crowdStep(band, lod.rankIn(near, x.dist * x.dist), share, near.length) : band;
        let c = clocks.get(x.slot);
        if (!c) clocks.set(x.slot, (c = new lod.StepClock()));
        if (c.due(t, frame, step, (x.slot * 37) % 100, true)) evals++;
      }
    }
  }
  return evals / (t / 1000);
}

/**
 * Characters casting shadows a frame at the governor's `level` (view.ts updateAvatars: the nearest 12 in view and any
 * within 10 m; in a crowd, more than 24 players, none past 30 m; at level 1 the nearest 6 and none past 18 m).
 */
export function casters(census, level, crowd = true) {
  let n = 0;
  const reach = gov.governed(30, 0.4, level);
  const keep = gov.governedShadowCharacters(12, level);
  for (const s of census.samples) {
    const near = s.d.map((x) => x.dist).sort((a, b) => a - b);
    const cut = near.length > keep ? near[keep - 1] : Infinity;
    n += near.filter((d) => !(crowd && d > reach) && !(d > cut && d > 10)).length;
  }
  return Math.round((n / Math.max(1, census.samples.length)) * 10) / 10;
}

export function summarize(census, rates = [39, 60]) {
  const inView = census.samples.map((s) => s.d.length);
  const avg = inView.reduce((a, b) => a + b, 0) / Math.max(1, inView.length);
  const within = (m) => census.samples.reduce((a, s) => a + s.d.filter((x) => x.dist < m).length, 0) / Math.max(1, census.samples.length);
  return {
    samples: census.samples.length,
    inViewAvg: Math.round(avg * 10) / 10,
    within8m: Math.round(within(8) * 10) / 10,
    within15m: Math.round(within(15) * 10) / 10,
    within40m: Math.round(within(40) * 10) / 10,
    perSecond: Object.fromEntries(rates.map((fps) => [`${fps}fps`, { bands: Math.round(evaluations(census, fps, false)), crowd: Math.round(evaluations(census, fps, true)), governed: Math.round(evaluations(census, fps, true, 1)) }])),
    shadowCasters: { level0: casters(census, 0), level1: casters(census, 1) },
  };
}

if (process.argv[1]?.endsWith('anim-census.mjs') && process.argv[2]) {
  const census = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const rates = process.argv.slice(3).map(Number);
  console.log(JSON.stringify(summarize(census, rates.length ? rates : undefined), null, 1));
}
