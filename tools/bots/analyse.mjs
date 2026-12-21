// Bot review analysis (docs/bots/2026-12-11-review.md): reads tools/bots/trace.ts's JSON files in a directory and
// prints, per run, the synchronised re-decisions (moments where 5+ bots change goal, state or heading within 100 ms,
// against a shuffled baseline, and what triggered them), the bots' CPU a tick, how bots spread by height band, the
// snipers' spots, and herd signs (focus fire, crowding, stuck spots). Writes <dir>/summary.json for the pictures.
//
//   node tools/bots/analyse.mjs <dir> [file filter]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = process.argv[2] ?? 'bot-review-out';
const filter = process.argv[3] ?? '';
const WINDOW = 6; // ticks: 100 ms at 60 Hz
const CROWD = 5; // bots together
const SHUFFLES = 20;

var BANDS = ['ground', 'ground (indoors)', 'floor 2', 'floor 3', 'floor 4+', 'roof / open high'];
const files = readdirSync(dir).filter((f) => f.endsWith('.json') && !f.endsWith('-nav.json') && f !== 'summary.json' && f.includes(filter)).sort();
const summary = {};
for (const f of files) {
  const d = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  const key = f.replace(/\.json$/, '');
  console.log(`\n==== ${key} (${d.meta.bots} bots, ${d.meta.seconds} s, ${d.meta.wallSeconds} s wall)`);
  summary[key] = { meta: d.meta, sync: sync(d), cpu: cpu(d), height: heights(d, key), snipers: snipers(d), herd: herd(d), group: group(d), fight: fight(d), dither: dither(d) };
}
const out = `${dir}/summary.json`;
let all = {};
try {
  all = JSON.parse(readFileSync(out, 'utf8'));
} catch {}
writeFileSync(out, JSON.stringify({ ...all, ...summary }, null, 1));
console.log(`\n→ ${out}`);

function pct(a, p) {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))];
}
function mean(a) {
  return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
}
function r2(x) {
  return Math.round(x * 100) / 100;
}

/** Moments where CROWD or more different bots do `kinds` within WINDOW ticks (non-overlapping, greedy). */
function moments(evs) {
  const out = [];
  let i = 0;
  while (i < evs.length) {
    const t = evs[i][0];
    const slots = new Map();
    let j = i;
    while (j < evs.length && evs[j][0] < t + WINDOW) {
      if (!slots.has(evs[j][1])) slots.set(evs[j][1], evs[j]);
      j++;
    }
    if (slots.size >= CROWD) {
      out.push({ t, evs: [...slots.values()] });
      i = j;
    } else i++;
  }
  return out;
}

/** A seeded shuffle baseline: each bot's events moved by its own random offset (wrapping round the match). */
function shuffled(evs, T, seed) {
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296);
  const off = new Map();
  return evs
    .map((e) => {
      if (!off.has(e[1])) off.set(e[1], Math.floor(rnd() * T));
      return [(e[0] + off.get(e[1])) % T, e[1], e[2], e[3]];
    })
    .sort((a, b) => a[0] - b[0]);
}

function causeOf(e, d, t) {
  const why = e[3];
  if (!why.length) return 'none';
  return why[0];
}

function sync(d) {
  const T = d.meta.seconds * d.meta.tickRate;
  const kinds = {
    redecide: (k) => k === 'goal' || k.startsWith('state:'),
    reroute: (k) => k === 'goal' || k === 'route',
    turn: (k) => k === 'turn',
    any: (k) => k === 'goal' || k.startsWith('state:') || k === 'turn',
  };
  const res = {};
  for (const [name, test] of Object.entries(kinds)) {
    const evs = d.events.filter((e) => test(e[2])).sort((a, b) => a[0] - b[0]);
    const ms = moments(evs);
    const base = [];
    for (let k = 0; k < SHUFFLES; k++) base.push(moments(shuffled(evs, T, 1234 + k)).length);
    const perMin = (n) => (n * 60) / d.meta.seconds;
    // What set each moment off: the most common trigger among its bots, and how many of them share it.
    const causes = {};
    const sameTick = {};
    const share = [];
    const detail = [];
    for (const m of ms) {
      const c = {};
      for (const e of m.evs) c[causeOf(e, d, m.t)] = (c[causeOf(e, d, m.t)] ?? 0) + 1;
      const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
      // Squad goal moments: are the bots members of one squad whose goal changed in the window?
      let label = top[0];
      const sq = d.clusterGoals.filter((g) => g[0] <= m.t + WINDOW && g[0] >= m.t - 30);
      const inSquad = sq.length ? m.evs.filter((e) => sq.some((g) => g[3].includes(e[1]))).length : 0;
      if (inSquad >= 3 && (label === 'squadGoal' || label === 'none' || label === 'teamJob')) label = 'squadGoal';
      const dir = d.dirTicks.some((x) => x[0] <= m.t + WINDOW && x[0] >= m.t - 6);
      if (label === 'none' && dir) label = 'none@directorTick';
      causes[label] = (causes[label] ?? 0) + 1;
      share.push(top[1] / m.evs.length);
      const ticks = new Set(m.evs.map((e) => e[0]));
      sameTick[ticks.size === 1 ? 'one tick' : `${ticks.size} ticks`] = (sameTick[ticks.size === 1 ? 'one tick' : `${ticks.size} ticks`] ?? 0) + 1;
      detail.push([m.t, m.evs.length, label, top[1], Object.keys(c).join(',')]);
    }
    const counts = Object.entries(causes).sort((a, b) => b[1] - a[1]);
    res[name] = { events: evs.length, eventsPerBotMin: r2(evs.length / d.meta.bots / (d.meta.seconds / 60)), moments: ms.length, perMin: r2(perMin(ms.length)), baselinePerMin: r2(perMin(mean(base))), baselineMax: r2(perMin(Math.max(...base))), causes: Object.fromEntries(counts), topShare: r2(mean(share)), detail: detail.slice(0, 400) };
    console.log(`${name.padEnd(9)} events ${evs.length} (${res[name].eventsPerBotMin}/bot-min) | 5+ bots in 100 ms: ${ms.length} (${res[name].perMin}/min) vs shuffled ${res[name].baselinePerMin}/min | causes ${counts.map(([k, v]) => `${k} ${v}`).join(', ')} | trigger shared by ${(res[name].topShare * 100).toFixed(0)}%`);
  }
  // Every re-decision by its trigger (most recent within 0.5 s), and the events per tick (same-tick bunching).
  const trig = {};
  for (const e of d.events) {
    if (!(e[2] === 'goal' || e[2].startsWith('state:'))) continue;
    const c = causeOf(e);
    trig[c] = (trig[c] ?? 0) + 1;
  }
  res.triggers = trig;
  console.log(`re-decisions by trigger: ${Object.entries(trig).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  // Phase against the bot's own side's director tick (once a second): where in the second each re-route falls. Evenly
  // spread, 3 of 60 ticks (5 %) would hold any 3-tick slot.
  const sideOf = new Map(d.bots.map((b) => [b.slot, b.side]));
  // (Each side's director tick within the second, from the ticks it ran on.)
  const dirPhase = new Map();
  for (const [t, s] of d.dirTicks) if (!dirPhase.has(s)) dirPhase.set(s, t % 60);
  const phase = new Array(60).fill(0);
  const regroupPhase = new Array(60).fill(0);
  let nPh = 0;
  let nRe = 0;
  for (const e of d.events) {
    if (!(e[2] === 'goal' || e[2] === 'route')) continue;
    const k = dirPhase.get(sideOf.get(e[1]));
    if (k === undefined) continue;
    const ph = (((e[0] - k) % 60) + 60) % 60;
    phase[ph]++;
    nPh++;
    if (e[4] === 'regroup') {
      regroupPhase[ph]++;
      nRe++;
    }
  }
  res.regroupAtDirector = r2((100 * (regroupPhase[0] + regroupPhase[1] + regroupPhase[2])) / Math.max(1, nRe));
  res.regroupAtHalf = r2((100 * (regroupPhase[30] + regroupPhase[31] + regroupPhase[32])) / Math.max(1, nRe));
  res.regroupReroutes = nRe;
  res.phase = phase;
  res.atDirector = r2((100 * (phase[0] + phase[1] + phase[2])) / Math.max(1, nPh));
  res.atHalf = r2((100 * (phase[30] + phase[31] + phase[32])) / Math.max(1, nPh));
  console.log(`re-routes in the 3 ticks from the side's director tick: ${res.atDirector}% (even: 5%); 30-32 ticks after: ${res.atHalf}%; squad members regrouping on the leader: ${res.regroupReroutes} re-routes, ${res.regroupAtDirector}% on the director tick, ${res.regroupAtHalf}% half a second later`);
  // Squads: goal changes and squad sizes.
  const sizes = d.clusterGoals.map((g) => g[3].length);
  res.squadGoals = { changes: d.clusterGoals.length, perMin: r2((d.clusterGoals.length * 60) / d.meta.seconds), meanSize: r2(mean(sizes)), max: Math.max(0, ...sizes) };
  res.waves = d.waves.length;
  console.log(`squad goal changes ${d.clusterGoals.length} (${res.squadGoals.perMin}/min, squads of ${res.squadGoals.meanSize} on average, up to ${res.squadGoals.max}); team-brain waves ${d.waves.length}`);
  // Re-decisions along the match, per second (the timeline picture).
  const perSec = new Array(d.meta.seconds).fill(0);
  for (const e of d.events) if (e[2] === 'goal' || e[2].startsWith('state:')) perSec[Math.min(d.meta.seconds - 1, Math.floor(e[0] / d.meta.tickRate))]++;
  res.perSecond = perSec;
  return res;
}

function cpu(d) {
  const t = d.ticks;
  const n = t.ai.length;
  const ai = t.ai;
  const r = { ai: { mean: r2(mean(ai)), p95: r2(pct(ai, 0.95)), p99: r2(pct(ai, 0.99)), max: r2(Math.max(...ai)) }, step: { mean: r2(mean(t.step)), p95: r2(pct(t.step, 0.95)), max: r2(Math.max(...t.step)) } };
  r.think = { mean: r2(mean(t.think)), p95: r2(pct(t.think, 0.95)), max: r2(Math.max(...t.think)) };
  r.path = { mean: r2(mean(t.path)), p95: r2(pct(t.path, 0.95)), max: r2(Math.max(...t.path)), share: r2(t.path.reduce((a, b) => a + b, 0) / Math.max(1e-9, t.think.reduce((a, b) => a + b, 0))) };
  r.decide = { mean: r2(mean(t.decide)), share: r2(t.decide.reduce((a, b) => a + b, 0) / Math.max(1e-9, t.think.reduce((a, b) => a + b, 0))) };
  r.searches = { mean: r2(mean(t.searches)), p99: pct(t.searches, 0.99), max: Math.max(...t.searches) };
  r.thinksPerTick = r2(mean(t.thinks));
  r.steerPerTick = r2(mean(t.steer));
  r.deferredPerTick = r2(mean(t.deferred));
  // Spikes: the worst 1 % of ticks by bot time, and what they had in them.
  const idx = [...ai.keys()].sort((a, b) => ai[b] - ai[a]);
  const worst = idx.slice(0, Math.max(1, Math.floor(n / 100)));
  const rest = idx.slice(Math.floor(n / 100));
  r.worst1pct = { ai: r2(mean(worst.map((i) => ai[i]))), searches: r2(mean(worst.map((i) => t.searches[i]))), path: r2(mean(worst.map((i) => t.path[i]))), decide: r2(mean(worst.map((i) => t.decide[i]))), perceive: r2(mean(worst.map((i) => t.perceive[i]))) };
  r.worstTicks = idx.slice(0, 5).map((i) => [i + 1, r2(ai[i]), t.searches[i], r2(t.path[i]), r2(t.decide[i]), t.thinks[i]]);
  r.other99pct = { ai: r2(mean(rest.map((i) => ai[i]))), searches: r2(mean(rest.map((i) => t.searches[i]))), path: r2(mean(rest.map((i) => t.path[i]))) };
  // Correlation of bot time with route searches in the tick.
  const mx = mean(ai);
  const my = mean(t.searches);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (ai[i] - mx) * (t.searches[i] - my);
    sxx += (ai[i] - mx) ** 2;
    syy += (t.searches[i] - my) ** 2;
  }
  r.corrSearches = r2(sxy / Math.sqrt(sxx * syy || 1));
  // Bot time by searches in the tick.
  const by = {};
  for (let i = 0; i < n; i++) {
    const k = Math.min(t.searches[i], 6);
    (by[k] ??= []).push(ai[i]);
  }
  r.bySearches = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { ticks: v.length, mean: r2(mean(v)), p95: r2(pct(v, 0.95)) }]));
  // A per-tick timeline (ms), every tick, for the picture.
  r.timeline = ai;
  r.searchTimeline = t.searches;
  console.log(`bot ms/tick mean ${r.ai.mean} p95 ${r.ai.p95} p99 ${r.ai.p99} max ${r.ai.max} (whole step mean ${r.step.mean} p95 ${r.step.p95} max ${r.step.max}) | thinks ${r.thinksPerTick}/tick, steer ${r.steerPerTick}, deferred ${r.deferredPerTick} | paths ${(r.path.share * 100).toFixed(0)}% of think, decide ${(r.decide.share * 100).toFixed(0)}% | searches/tick mean ${r.searches.mean} max ${r.searches.max}; worst 1% ticks: ${r.worst1pct.ai} ms with ${r.worst1pct.searches} searches (${r.worst1pct.path} ms paths) vs ${r.other99pct.ai} ms with ${r.other99pct.searches}; corr(ms, searches) ${r.corrSearches}`);
  console.log(`  worst ticks [tick, ms, searches, path ms, decide ms, thinks]: ${JSON.stringify(r.worstTicks)}`);
  console.log(`  by searches in the tick: ${Object.entries(r.bySearches).map(([k, v]) => `${k}${k === '6' ? '+' : ''}: ${v.ticks} ticks ${v.mean}/${v.p95} ms`).join(' | ')}`);
  return r;
}

/** Height band of a sample: [h over terrain (or y), open sky above]. */
function band(h, sky) {
  if (h === null) return 'ground';
  if (h < 2) return sky ? 'ground' : 'ground (indoors)';
  if (sky) return 'roof / open high';
  if (h < 6.5) return 'floor 2';
  if (h < 10.5) return 'floor 3';
  return 'floor 4+';
}

function heights(d, key) {
  const occ = Object.fromEntries(BANDS.map((b) => [b, 0]));
  const byRole = {};
  let n = 0;
  const points = [];
  for (const [, rows] of d.samples) {
    for (const r of rows) {
      if (!r[1] || r[11]) continue;
      const h = r[5] ?? r[3];
      const b = band(r[5] === null ? (d.meta.terrain ? null : r[3]) : r[5], r[6]);
      occ[b]++;
      n++;
      const role = d.bots.find((x) => x.slot === r[0])?.role ?? '?';
      byRole[role] ??= Object.fromEntries(BANDS.map((x) => [x, 0]));
      byRole[role][b]++;
      if (b !== 'ground') points.push([r[2], r[4], b, h]);
    }
  }
  const share = Object.fromEntries(Object.entries(occ).map(([k, v]) => [k, r2((100 * v) / Math.max(1, n))]));
  // Where routes ended (goals), by height over the place's terrain is unknown here: by y above the lowest goal.
  console.log(`occupancy (% of alive on-foot bot time): ${Object.entries(share).map(([k, v]) => `${k} ${v}`).join(' | ')}`);
  for (const [role, o] of Object.entries(byRole)) {
    const m = Object.values(o).reduce((a, b) => a + b, 0);
    console.log(`  ${role.padEnd(9)} ${Object.entries(o).map(([k, v]) => `${k} ${((100 * v) / Math.max(1, m)).toFixed(1)}`).join(' | ')}`);
  }
  return { share, samples: n, byRole, points: points.filter((_, i) => i % 2 === 0) };
}

function snipers(d) {
  const sn = d.posts.filter((p) => p.kind === 'sniper');
  const holds = sn.map((p) => (p.to - p.from) / d.meta.tickRate);
  const spots = new Set(sn.map((p) => p.spot));
  const snipersRole = d.bots.filter((b) => b.role === 'sniper').map((b) => b.slot);
  // Time of sniper-role bots by what they were doing.
  const doing = {};
  let n = 0;
  for (const [, rows] of d.samples) {
    for (const r of rows) {
      if (!snipersRole.includes(r[0]) || !r[1]) continue;
      doing[r[7]] = (doing[r[7]] ?? 0) + 1;
      n++;
    }
  }
  const doingShare = Object.fromEntries(Object.entries(doing).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, r2((100 * v) / Math.max(1, n))]));
  // Snipers on their spots at once: distances between them (any side, and same side), sampled each second.
  const near = [];
  const nearSame = [];
  for (let t = 0; t < d.meta.seconds * d.meta.tickRate; t += d.meta.tickRate) {
    const on = sn.filter((p) => p.from <= t && p.to > t);
    for (let i = 0; i < on.length; i++) {
      for (let j = i + 1; j < on.length; j++) {
        const dd = Math.hypot(on[i].x - on[j].x, on[i].z - on[j].z);
        near.push(dd);
        if (on[i].side === on[j].side) nearSame.push(dd);
      }
    }
  }
  const sniperSpots = d.spots.filter((s) => s.kind === 'sniper');
  const r = {
    roleBots: snipersRole.length,
    spells: sn.length,
    distinctSpots: spots.size,
    spotsOnMap: sniperSpots.length,
    hold: { mean: r2(mean(holds)), p50: r2(pct(holds, 0.5)), max: r2(Math.max(0, ...holds)) },
    shots: { total: sn.reduce((a, p) => a + (p.shots ?? 0), 0), spellsWithNone: sn.filter((p) => !p.shots).length },
    why: sn.reduce((m, p) => ((m[p.why] = (m[p.why] ?? 0) + 1), m), {}),
    height: { mean: r2(mean(sn.map((p) => p.height))), max: r2(Math.max(0, ...sn.map((p) => p.height))), spotsMean: r2(mean(sniperSpots.map((s) => s.height))) },
    pairDist: { n: near.length, min: r2(Math.min(Infinity, ...near)), p50: r2(pct(near, 0.5)), under25: near.filter((x) => x < 25).length },
    pairDistSameSide: { n: nearSame.length, min: r2(Math.min(Infinity, ...nearSame)), p50: r2(pct(nearSame, 0.5)), under25: nearSame.filter((x) => x < 25).length },
    doing: doingShare,
    posts: sn,
    spots: sniperSpots,
    camp: { spells: d.posts.filter((p) => p.kind === 'camp').length, hold: r2(mean(d.posts.filter((p) => p.kind === 'camp').map((p) => (p.to - p.from) / d.meta.tickRate))) },
  };
  console.log(`snipers: ${r.roleBots} bots in the role; ${r.spells} spells on ${r.distinctSpots} of ${r.spotsOnMap} sniper spots; hold mean ${r.hold.mean} s (median ${r.hold.p50}, max ${r.hold.max}); shots from spots ${r.shots.total} (${r.shots.spellsWithNone} spells without a shot); ended by ${JSON.stringify(r.why)}; spot height mean ${r.height.mean} m (all spots ${r.height.spotsMean}); pairs on spots ${r.pairDist.n} sampled, nearest ${r.pairDist.min} m, median ${r.pairDist.p50} m, under 25 m ${r.pairDist.under25} (same side ${r.pairDistSameSide.under25}/${r.pairDistSameSide.n})`);
  console.log(`  sniper-role time: ${Object.entries(doingShare).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`  campers: ${r.camp.spells} spells, hold ${r.camp.hold} s`);
  return r;
}

function herd(d) {
  // Focus fire: sampled every half second, how many bots have the same enemy as target.
  const byTick = new Map();
  for (const [t, s, target] of d.fireAt) {
    if (t % 30) continue;
    let m = byTick.get(t);
    if (!m) byTick.set(t, (m = new Map()));
    m.set(target, (m.get(target) ?? 0) + 1);
  }
  const focus = [];
  for (const m of byTick.values()) for (const v of m.values()) focus.push(v);
  // Crowding: teammates within 8 m of each bot (alive, on foot), each half second.
  const crowd = [];
  let alone = 0;
  let n = 0;
  for (const [, rows] of d.samples) {
    const alive = rows.filter((r) => r[1] && !r[11]);
    for (const a of alive) {
      let k = 0;
      for (const b of alive) if (b !== a && b[10] === a[10] && Math.hypot(a[2] - b[2], a[4] - b[4]) < 8 && Math.abs(a[3] - b[3]) < 3) k++;
      crowd.push(k);
      if (k === 0) alone++;
      n++;
    }
  }
  // Stuck spots: recoveries on a 4 m grid.
  const grid = new Map();
  for (const [, , x, z] of d.stuckAt) {
    const k = `${Math.round(x / 4) * 4},${Math.round(z / 4) * 4}`;
    grid.set(k, (grid.get(k) ?? 0) + 1);
  }
  const stuckTop = [...grid].sort((a, b) => b[1] - a[1]).slice(0, 8);
  // Pickups: bots of one side doing 'pickup' whose latest route end is the same spot (2 m), each sample.
  const ends = new Map();
  for (const e of d.pathEnds) {
    let a = ends.get(e[1]);
    if (!a) ends.set(e[1], (a = []));
    a.push(e);
  }
  const lastEnd = (slot, t) => {
    const a = ends.get(slot);
    if (!a) return null;
    let lo = 0;
    let hi = a.length - 1;
    let best = null;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (a[m][0] <= t) {
        best = a[m];
        lo = m + 1;
      } else hi = m - 1;
    }
    return best;
  };
  let pickN = 0;
  let pickInThree = 0;
  let pickMax = 0;
  let pickMaxAt = null;
  let pickMaxLate = 0;
  const pickGroups = [];
  for (const [t, rows] of d.samples) {
    const groups = new Map();
    for (const r of rows) {
      if (!r[1] || r[7] !== 'pickup') continue;
      const e = lastEnd(r[0], t);
      if (!e) continue;
      pickN++;
      const k = `${r[10]}|${Math.round(e[2] / 2)},${Math.round(e[3] / 2)},${Math.round(e[4] / 2)}`;
      groups.set(k, (groups.get(k) ?? 0) + 1);
    }
    for (const [k, v] of groups) {
      pickGroups.push(v);
      if (v >= 3) pickInThree += v;
      if (t >= 60 * 60 && v > pickMaxLate) pickMaxLate = v;
      if (v > pickMax) {
        pickMax = v;
        pickMaxAt = { t, at: k };
      }
    }
  }
  const pickBots = d.samples.map(([, rows]) => rows.filter((r) => r[1] && r[7] === 'pickup').length);
  const r = {
    pickups: { botsOnPickupMean: r2(mean(pickBots)), inGroupsOf3Plus: r2((100 * pickInThree) / Math.max(1, pickN)), maxSameSideOnOne: pickMax, maxAt: pickMaxAt, maxAfterFirstMinute: pickMaxLate },
    focus: { samples: focus.length, mean: r2(mean(focus)), p95: pct(focus, 0.95), max: Math.max(0, ...focus), fivePlus: focus.filter((x) => x >= 5).length },
    crowd: { mean: r2(mean(crowd)), p95: pct(crowd, 0.95), max: Math.max(0, ...crowd), alone: r2((100 * alone) / Math.max(1, n)), fourPlus: r2((100 * crowd.filter((x) => x >= 4).length) / Math.max(1, n)) },
    stuck: { total: d.stuckAt.length, perBotMin: r2(d.stuckAt.length / d.meta.bots / (d.meta.seconds / 60)), top: stuckTop },
    kills: d.kills.length,
  };
  console.log(`herd: shooters on one target mean ${r.focus.mean} p95 ${r.focus.p95} max ${r.focus.max} (5+ on one: ${r.focus.fivePlus} of ${r.focus.samples}) | teammates within 8 m: mean ${r.crowd.mean} p95 ${r.crowd.p95} max ${r.crowd.max}, alone ${r.crowd.alone}%, 4+ ${r.crowd.fourPlus}% | stuck ${r.stuck.total} (${r.stuck.perBotMin}/bot-min), top spots ${stuckTop.map(([k, v]) => `${k}:${v}`).join(' ')} | kills ${r.kills}`);
  console.log(`pickups: bots going for one at once mean ${r.pickups.botsOnPickupMean}; of those, ${r.pickups.inGroupsOf3Plus}% share the same one with 2+ teammates; most of one side on one pickup ${r.pickups.maxSameSideOnOne} (${JSON.stringify(r.pickups.maxAt)}), after the first minute ${r.pickups.maxAfterFirstMinute}`);
  return r;
}

function group(d) {
  // Retreats and what preceded them; how bots' states split.
  const ret = d.events.filter((e) => e[2].endsWith('>retreat'));
  const why = {};
  for (const e of ret) for (const w of new Set(e[3])) why[w] = (why[w] ?? 0) + 1;
  const states = {};
  for (const e of d.events) {
    if (!e[2].startsWith('state:')) continue;
    const to = e[2].split('>')[1];
    states[to] = (states[to] ?? 0) + 1;
  }
  const doing = {};
  let n = 0;
  for (const [, rows] of d.samples) for (const r of rows) if (r[1]) {
    doing[r[7]] = (doing[r[7]] ?? 0) + 1;
    n++;
  }
  const r = { retreats: ret.length, retreatWhy: why, statesEntered: states, doing: Object.fromEntries(Object.entries(doing).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, r2((100 * v) / n)])) };
  console.log(`group: retreats ${ret.length} (with ${JSON.stringify(why)}) | states entered ${JSON.stringify(states)}`);
  console.log(`  time by doing: ${Object.entries(r.doing).slice(0, 14).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  return r;
}

/**
 * Whether bots still fight as much (bot fixes 1, 2, 3 and 8: decisions independent, not slower): kills a minute, the
 * first engagement of the match (the first tick any bot has a target), and per life the time from spawning (alive
 * again in the half-second samples, or the match's start) to its first target; sniper-role bots per side.
 */
function fight(d) {
  const T = d.meta.tickRate;
  const first = new Map();
  for (const [t, slot] of d.fireAt) if (!first.has(slot)) first.set(slot, t);
  let matchFirst = Infinity;
  for (const t of first.values()) matchFirst = Math.min(matchFirst, t);
  // Lives: from each sample where a bot is alive after not being (or the first sample), to its first target after that.
  const byBot = new Map();
  for (const [t, s] of d.fireAt) {
    let a = byBot.get(s);
    if (!a) byBot.set(s, (a = []));
    a.push(t);
  }
  const was = new Map();
  const toFirst = [];
  for (const [t, rows] of d.samples) {
    for (const r of rows) {
      const alive = !!r[1];
      const before = was.get(r[0]);
      if (alive && !before) {
        const start = before === undefined ? 0 : t;
        const a = byBot.get(r[0]) ?? [];
        let lo = 0;
        let hi = a.length;
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (a[m] < start) lo = m + 1;
          else hi = m;
        }
        if (lo < a.length) toFirst.push((a[lo] - start) / T);
      }
      was.set(r[0], alive);
    }
  }
  const sides = {};
  for (const b of d.bots) if (b.role === 'sniper') sides[b.side] = (sides[b.side] ?? 0) + 1;
  for (const b of d.bots) sides[b.side] ??= 0;
  const r = {
    killsPerMin: r2((d.kills.length * 60) / d.meta.seconds),
    firstEngageS: matchFirst === Infinity ? null : r2(matchFirst / T),
    lifeToTargetS: { mean: r2(mean(toFirst)), p50: r2(pct(toFirst, 0.5)), lives: toFirst.length },
    snipersBySide: sides,
  };
  console.log(`fight: kills ${r.killsPerMin}/min | first engagement ${r.firstEngageS} s | per life, spawn to first target mean ${r.lifeToTargetS.mean} s (median ${r.lifeToTargetS.p50}, ${r.lifeToTargetS.lives} lives) | snipers by side ${JSON.stringify(sides)}`);
  return r;
}

/**
 * Hold/engage dither (review fix 9, CTF): a bot switching hold → engage → hold, or engage → hold → engage, within a
 * second (counted at the second switch), per bot-minute and in all; and route searches a minute for each minute a bot
 * spends fighting (the review's "150 a minute each while fighting").
 */
function dither(d) {
  const T = d.meta.tickRate;
  const last = new Map();
  let flips = 0;
  for (const e of d.events) {
    if (!e[2].startsWith('state:')) continue;
    const [from, to] = e[2].slice(6).split('>');
    const prev = last.get(e[1]);
    if (prev && e[0] - prev.t <= T && ((prev.from === 'hold' && prev.to === 'engage' && to === 'hold') || (prev.from === 'engage' && prev.to === 'hold' && to === 'engage'))) flips++;
    last.set(e[1], { t: e[0], from, to });
  }
  let fightSamples = 0;
  let aliveSamples = 0;
  for (const [, rows] of d.samples) for (const r of rows) if (r[1]) {
    aliveSamples++;
    // (Closing in on its target, OPT_PRESS, is fighting: it shoots as it goes.)
    if (r[7] === 'fight' || r[7] === 'closeIn') fightSamples++;
  }
  const fightMin = fightSamples / 2 / 60;
  let fightRoutes = 0;
  let fightGoals = 0;
  for (const e of d.events) {
    const fighting = e[4] === 'fight' || e[4] === 'closeIn';
    if ((e[2] === 'goal' || e[2] === 'route') && fighting) fightRoutes++;
    if (e[2] === 'goal' && fighting) fightGoals++;
  }
  const botMin = aliveSamples / 2 / 60;
  const r = { flips, flipsPerBotMin: r2(flips / Math.max(botMin, 1e-9)), fightRoutesPerFightMin: r2(fightRoutes / Math.max(fightMin, 1e-9)), fightGoalsPerFightMin: r2(fightGoals / Math.max(fightMin, 1e-9)), fightShare: r2((100 * fightSamples) / Math.max(1, aliveSamples)) };
  console.log(`dither: hold/engage flips within 1 s ${flips} (${r.flipsPerBotMin}/bot-min) | route searches a fighting minute ${r.fightRoutesPerFightMin} (new goals ${r.fightGoalsPerFightMin}) | fighting ${r.fightShare}% of alive time`);
  return r;
}
