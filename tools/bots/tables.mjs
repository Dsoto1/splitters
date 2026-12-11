// Bot review tables: the Markdown tables of docs/bots/2026-12-11-review.md from analyse.mjs's summary.json.
// Usage: node tools/bots/tables.mjs <dir>   (after node tools/bots/analyse.mjs <dir>)
//        node tools/bots/tables.mjs <after dir> --before=<before dir>   (the "After the fixes" table: each run before → after)
import { readFileSync } from 'node:fs';

const dir = process.argv[2] ?? 'bot-review-out';
const s = JSON.parse(readFileSync(`${dir}/summary.json`, 'utf8'));
const beforeDir = process.argv.find((a) => a.startsWith('--before='))?.slice(9);
if (beforeDir) {
  const b = JSON.parse(readFileSync(`${beforeDir}/summary.json`, 'utf8'));
  const keys = Object.keys(s).filter((k) => b[k]).sort((x, y) => x.localeCompare(y, 'en', { numeric: true }));
  const ba = (f) => (k) => `${f(b[k])} → ${f(s[k])}`;
  const sides = (x) => (x.fight ? Object.values(x.fight.snipersBySide).join(' / ') : '–');
  const cols = [
    ['run', (k) => k],
    ['5+ re-decide in 100 ms /min (chance)', ba((x) => `${x.sync.redecide.perMin} (${x.sync.redecide.baselinePerMin})`)],
    ['5+ re-route in 100 ms /min (chance)', ba((x) => `${x.sync.reroute.perMin} (${x.sync.reroute.baselinePerMin})`)],
    ['regroup re-routes on director tick / +0.5 s', ba((x) => (x.sync.regroupReroutes ? `${x.sync.regroupAtDirector} / ${x.sync.regroupAtHalf} %` : '–'))],
    ['bot ms a tick: mean / p95 / p99 / worst', ba((x) => `${x.cpu.ai.mean} / ${x.cpu.ai.p95} / ${x.cpu.ai.p99} / ${x.cpu.ai.max}`)],
    ['snipers per side', ba(sides)],
    ['kills /min', ba((x) => x.fight?.killsPerMin ?? '–')],
    ['first engagement s (per life, mean)', ba((x) => (x.fight ? `${x.fight.firstEngageS} (${x.fight.lifeToTargetS.mean})` : '–'))],
  ];
  const line = (cells) => `| ${cells.join(' | ')} |`;
  console.log([line(cols.map((c) => c[0])), line(cols.map(() => '---')), ...keys.map((k) => line(cols.map((c) => c[1](k))))].join('\n'));
  process.exit(0);
}
const order = (k) => {
  const [map, mode, bots] = k.split('-');
  return `${mode}|${map}|${String(bots).padStart(3, '0')}|${k}`;
};
const runs = Object.keys(s).sort((a, b) => order(a).localeCompare(order(b)));
const row = (cells) => `| ${cells.join(' | ')} |`;
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');
const pct = (x) => `${x} %`;

console.log('### Synchronised re-decisions\n');
console.log(
  table(
    ['run', 're-decisions /bot-min', '5+ re-decide in 100 ms /min (chance)', '5+ re-route in 100 ms /min (chance)', 're-routes on own director tick (+0–2)', 'regroup re-routes on director tick / +0.5 s', 'squad goal changes /min'],
    runs.map((k) => {
      const y = s[k].sync;
      return [k, y.redecide.eventsPerBotMin, `${y.redecide.perMin} (${y.redecide.baselinePerMin})`, `${y.reroute.perMin} (${y.reroute.baselinePerMin})`, pct(y.atDirector), y.regroupReroutes ? `${y.regroupAtDirector} % / ${y.regroupAtHalf} % of ${y.regroupReroutes}` : '–', y.squadGoals.perMin];
    }),
  ),
);
console.log('\nTop causes of the 5+ re-decide moments (trigger most of the bots in the moment shared):\n');
for (const k of runs) {
  const c = Object.entries(s[k].sync.redecide.causes).sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.log(`- ${k}: ${c.map(([a, b]) => `${a} ${b}`).join(', ')}`);
}

console.log('\n### Bot thinking time (ms per 60 Hz tick, all bots together)\n');
console.log(
  table(
    ['run', 'mean', 'p95', 'p99', 'worst', 'full thinks /tick', 'route share of think', 'searches /tick (max)', 'worst 1 % of ticks: mean ms, searches'],
    runs.map((k) => {
      const c = s[k].cpu;
      return [k, c.ai.mean, c.ai.p95, c.ai.p99, c.ai.max, c.thinksPerTick, pct(Math.round(c.path.share * 100)), `${c.searches.mean} (${c.searches.max})`, `${c.worst1pct.ai} ms, ${c.worst1pct.searches}`];
    }),
  ),
);

console.log('\n### Where bots are (share of alive, on-foot bot time)\n');
const bands = ['ground', 'ground (indoors)', 'floor 2', 'floor 3', 'floor 4+', 'roof / open high'];
console.log(table(['run', ...bands], runs.map((k) => [k, ...bands.map((b) => s[k].height.share[b] ?? 0)])));

console.log('\n### Snipers\n');
console.log(
  table(
    ['run', 'sniper bots', 'holds', 'spots used / on map', 'hold s mean (median)', 'holds without a shot', 'how holds ended', 'held spot height m (all spots)', 'sniper time: on spot / travelling', 'nearest two snipers on spots m (same side under 25 m)'],
    runs.map((k) => {
      const n = s[k].snipers;
      return [k, n.roleBots, n.spells, `${n.distinctSpots} / ${n.spotsOnMap}`, `${n.hold.mean} (${n.hold.p50})`, n.shots.spellsWithNone, Object.entries(n.why).map(([a, b]) => `${a} ${b}`).join(', '), `${n.height.mean} (${n.height.spotsMean})`, `${n.doing.post ?? 0} % / ${n.doing.postTravel ?? 0} %`, `${n.pairDist.min ?? '–'} (${n.pairDistSameSide.under25} of ${n.pairDistSameSide.n})`];
    }),
  ),
);

console.log('\n### Herd signs\n');
console.log(
  table(
    ['run', 'going for a pickup at once (mean bots)', 'of those, sharing one pickup with 2+ teammates', 'most of one side on one pickup', 'shooters on one target mean (p95, max)', 'teammates within 8 m mean (p95)', 'alone', 'stuck recoveries /bot-min'],
    runs.map((k) => {
      const h = s[k].herd;
      return [k, h.pickups.botsOnPickupMean, pct(h.pickups.inGroupsOf3Plus), h.pickups.maxSameSideOnOne, `${h.focus.mean} (${h.focus.p95}, ${h.focus.max})`, `${h.crowd.mean} (${h.crowd.p95})`, pct(h.crowd.alone), h.stuck.perBotMin];
    }),
  ),
);

console.log('\n### What bots spend their time doing (top 6, % of bot time)\n');
for (const k of runs) {
  const t = Object.entries(s[k].group.doing).sort((a, b) => b[1] - a[1]).slice(0, 6);
  console.log(`- ${k}: ${t.map(([a, b]) => `${a} ${b}`).join(', ')}`);
}
