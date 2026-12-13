// Bot jobs by weapon (docs/bots/2026-12-11-roles.md): reads trace.ts runs (sample columns 12-14: the job a bot's weapons
// give, the job it plays, the role it plays) and prints, per run and per job, where the time goes (high spots, pushing,
// holding, fighting, pickups), kills and deaths, the snipers' spots and spread, bot thinking time, and crowding.
// With a second directory, before → after for runs of the same name.
//
//   node tools/bots/roles.mjs <after dir> [<before dir>] [name filter]
import { readFileSync, readdirSync } from 'node:fs';

const [dirA, dirB, filter] = process.argv.slice(2);
const r1 = (x) => Math.round(x * 10) / 10;
const r2 = (x) => Math.round(x * 100) / 100;
const pct = (a, b) => (b ? r1((100 * a) / b) : 0);
const JOBS = ['recon', 'support', 'assault', 'close'];
const ACT = {
  fight: new Set(['fight', 'closeIn', 'cover', 'retreat', 'chase', 'chaseHold', 'ambush', 'flank', 'throw', 'press', 'escape', 'dodge']),
  push: new Set(['roam', 'squad', 'regroup', 'singleFile', 'goal', 'investigate', 'stage', 'corner', 'scan', 'parkour', 'zip', 'lift']),
  hold: new Set(['post', 'perch', 'station']),
  travel: new Set(['postTravel']),
  pickup: new Set(['pickup']),
};
const quant = (xs, q) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};

function runs(dir) {
  const out = new Map();
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json') || f.endsWith('-nav.json') || f === 'summary.json' || (filter && !f.includes(filter))) continue;
    const d = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
    // (Only trace.ts runs.)
    if (d.meta?.tickRate && d.samples) out.set(f.replace(/\.json$/, ''), d);
  }
  return out;
}

/** Per job (the job its weapons give: column 12; trace files from before jobs only have that one). */
function analyse(d) {
  const per = Object.fromEntries(JOBS.map((j) => [j, { n: 0, high: 0, fight: 0, push: 0, hold: 0, travel: 0, pickup: 0, kills: 0, deaths: 0 }]));
  const dt = d.meta.tickRate / 2;
  let total = 0;
  const nearestSniper = [];
  let crowd = 0;
  let crowdN = 0;
  for (const [, rows] of d.samples) {
    const alive = rows.filter((x) => x[1] && !x[11]);
    for (const x of alive) {
      const job = x[13] ?? x[12];
      const p = per[job];
      if (!p) continue;
      total++;
      p.n++;
      if (x[5] !== null && x[5] >= 2) p.high++;
      for (const k of Object.keys(ACT)) if (ACT[k].has(x[7])) p[k]++;
      // Teammates within 8 m (crowding).
      let near = 0;
      for (const o of alive) if (o !== x && o[10] === x[10] && Math.hypot(o[2] - x[2], o[4] - x[4]) < 8) near++;
      crowd += near;
      crowdN++;
    }
    // Snipers on their spots: the nearest teammate also on a sniper's spot.
    const onSpot = alive.filter((x) => x[7] === 'post' && (x[14] ?? 'sniper') === 'sniper' && (x[13] ?? x[12]) === 'recon');
    for (const x of onSpot) {
      let best = Infinity;
      for (const o of onSpot) if (o !== x && o[10] === x[10]) best = Math.min(best, Math.hypot(o[2] - x[2], o[4] - x[4]));
      if (best < Infinity) nearestSniper.push(best);
    }
  }
  for (const k of d.kills) {
    if (k[3] && per[k[3]] && k[1] !== k[2]) per[k[3]].kills++;
    if (k[4] && per[k[4]]) per[k[4]].deaths++;
  }
  const mins = d.meta.seconds / 60;
  const jobs = {};
  for (const j of JOBS) {
    const p = per[j];
    const botMin = (p.n * dt) / d.meta.tickRate / 60;
    jobs[j] = { share: pct(p.n, total), high: pct(p.high, p.n), push: pct(p.push, p.n), hold: pct(p.hold, p.n), travel: pct(p.travel, p.n), fight: pct(p.fight, p.n), pickup: pct(p.pickup, p.n), kills: p.kills, deaths: p.deaths, kpm: botMin ? r2(p.kills / botMin) : 0, dpm: botMin ? r2(p.deaths / botMin) : 0 };
  }
  const sniperPosts = d.posts.filter((p) => p.kind === 'sniper');
  const supportPosts = d.posts.filter((p) => p.kind === 'support');
  const ai = d.ticks.ai;
  return {
    jobs,
    kpm: r1(d.kills.length / mins),
    snipers: {
      holds: sniperPosts.length,
      spots: new Set(sniperPosts.map((p) => p.spot)).size,
      height: r1(sniperPosts.reduce((a, p) => a + p.height * (p.to - p.from), 0) / Math.max(1, sniperPosts.reduce((a, p) => a + (p.to - p.from), 0))),
      shots: sniperPosts.reduce((a, p) => a + (p.shots ?? 0), 0),
      nearest: nearestSniper.length ? r1(quant(nearestSniper, 0.5)) : null,
      under30: pct(nearestSniper.filter((x) => x < 30).length, nearestSniper.length),
    },
    supportHolds: supportPosts.length,
    cpu: { mean: r2(ai.reduce((a, b) => a + b, 0) / ai.length), p95: r2(quant(ai, 0.95)), p99: r2(quant(ai, 0.99)), worst: r1(Math.max(...ai)) },
    crowd: r2(crowd / Math.max(1, crowdN)),
  };
}

const A = runs(dirA);
const B = dirB ? runs(dirB) : new Map();
const res = {};
for (const [k, d] of A) res[k] = { after: analyse(d), before: B.has(k) ? analyse(B.get(k)) : null };

const pair = (b, a) => (b === null || b === undefined ? `${a}` : `${b} → ${a}`);
console.log('\n#### Time by job (% of the job\'s alive, on-foot time; share = % of all bot time)\n');
console.log('| run | job | share | high spots | pushing | holding | fighting | pickups | kills /bot-min | deaths /bot-min |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [k, { after, before }] of Object.entries(res)) {
  for (const j of JOBS) {
    const a = after.jobs[j];
    const b = before?.jobs[j];
    console.log(`| ${k} | ${j} | ${pair(b?.share, a.share)} | ${pair(b?.high, a.high)} | ${pair(b?.push, a.push)} | ${pair(b?.hold, a.hold)} | ${pair(b?.fight, a.fight)} | ${pair(b?.pickup, a.pickup)} | ${pair(b?.kpm, a.kpm)} | ${pair(b?.dpm, a.dpm)} |`);
  }
}
console.log('\n#### Match totals\n');
console.log('| run | kills /min | sniper holds | spots used | held height m | sniper shots | nearest sniper teammate m (median) | of those under 30 m | support holds | bot ms/tick mean / p95 / p99 / worst | teammates within 8 m |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [k, { after: a, before: b }] of Object.entries(res)) {
  const cpu = (c) => `${c.mean} / ${c.p95} / ${c.p99} / ${c.worst}`;
  console.log(`| ${k} | ${pair(b?.kpm, a.kpm)} | ${pair(b?.snipers.holds, a.snipers.holds)} | ${pair(b?.snipers.spots, a.snipers.spots)} | ${pair(b?.snipers.height, a.snipers.height)} | ${pair(b?.snipers.shots, a.snipers.shots)} | ${pair(b?.snipers.nearest, a.snipers.nearest)} | ${pair(b ? b.snipers.under30 + '%' : null, a.snipers.under30 + '%')} | ${pair(b?.supportHolds, a.supportHolds)} | ${b ? cpu(b.cpu) + ' → ' : ''}${cpu(a.cpu)} | ${pair(b?.crowd, a.crowd)} |`);
}
