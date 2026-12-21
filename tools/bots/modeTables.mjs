/**
 * Mode review tables (docs/bots/2026-12-12-mode-review.md): reads the matches `tools/bots/modes.ts` wrote and prints,
 * per mode and per map, how long matches ran, how they ended, comebacks, spawn kills, the walk to first contact, the
 * lulls between fights and the objective numbers. Markdown out.
 *
 *   node tools/bots/modeTables.mjs <dir> [--maps] (one row per map too)
 */
import { readFileSync, readdirSync } from 'node:fs';

const dir = process.argv[2] ?? 'mode-review-out';
const perMap = process.argv.includes('--maps');
const runs = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));

const sorted = (a) => [...a].sort((x, y) => x - y);
const q = (a, p) => (a.length ? sorted(a)[Math.min(a.length - 1, Math.floor(p * a.length))] : NaN);
const med = (a) => q(a, 0.5);
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const f1 = (v) => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toString() : '–');
const pct = (n, d) => (d ? `${Math.round((100 * n) / d)} %` : '–');
const sum = (a) => a.reduce((s, v) => s + v, 0);

/** Lead changes and the winner's largest deficit, from the per-second team scores (or the free-for-all leader). */
function comeback(r) {
  if (r.scoreline.length) {
    let leader = null;
    let changes = 0;
    for (const s of r.scoreline) {
      const top = Math.max(...s);
      const at = s.filter((v) => v === top).length === 1 ? s.indexOf(top) : null;
      if (at !== null && top > 0) {
        if (leader !== null && at !== leader) changes++;
        leader = at;
      }
    }
    const fin = r.final;
    const top = Math.max(...fin);
    const w = fin.filter((v) => v === top).length === 1 ? fin.indexOf(top) : -1;
    let deficit = 0;
    if (w >= 0) for (const s of r.scoreline) deficit = Math.max(deficit, Math.max(...s.filter((_, i) => i !== w)) - s[w]);
    const limit = r.scoreLimit || Math.max(top, 1);
    const margin = fin.length > 1 ? (top - sorted(fin)[fin.length - 2]) / Math.max(top, 1) : 1;
    return { changes, deficit, deficitShare: deficit / limit, draw: w < 0, margin };
  }
  let leader = null;
  let changes = 0;
  for (const [slot, k] of r.ffaTop) {
    if (k <= 0) continue;
    if (leader !== null && slot !== leader) changes++;
    leader = slot;
  }
  const margin = r.final.length > 1 ? (r.final[0] - r.final[1]) / Math.max(r.final[0], 1) : 1;
  return { changes, deficit: 0, deficitShare: 0, draw: r.final[0] === r.final[1], margin };
}

/** Kills a minute across the match; the longest stretch with no kill; the median gap between kills. */
function pace(r) {
  const t = r.kills.map((k) => k[0]);
  const gaps = t.slice(1).map((v, i) => v - t[i]);
  return { kpm: (t.length / Math.max(r.seconds, 1)) * 60, kpmPer: (t.length / Math.max(r.seconds, 1)) * 60 / Math.max(r.players, 1), drought: gaps.length ? Math.max(...gaps, t[0] ?? 0) : r.seconds, gap: med(gaps) };
}

function block(title, rs) {
  const L = [];
  const ends = {};
  for (const r of rs) ends[r.endedBy] = (ends[r.endedBy] ?? 0) + 1;
  const cb = rs.map(comeback);
  const pc = rs.map(pace);
  const walks = rs.flatMap((r) => r.walks);
  const lulls = rs.flatMap((r) => r.lulls);
  const deaths = sum(rs.map((r) => r.kills.length));
  const lims = [...new Set(rs.map((r) => (r.pool ? `pool ${r.pool}/attacker, ${r.sectorSeconds} s a sector` : `${r.scoreLimit || '–'} / ${r.timeLimit ? r.timeLimit / 60 + ' min' : 'no time'}`)))].join('; ');
  L.push(`#### ${title}`);
  L.push('');
  L.push(`- Matches: ${rs.length} (${[...new Set(rs.map((r) => r.players))].join('/')} bots); limits ${lims}`);
  L.push(`- Length: median ${f1(med(rs.map((r) => r.seconds / 60)))} min (${f1(Math.min(...rs.map((r) => r.seconds / 60)))}–${f1(Math.max(...rs.map((r) => r.seconds / 60)))}); ended by ${Object.entries(ends).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  const ffa = rs.every((r) => !r.scoreline.length);
  L.push(`- Comebacks: lead changes median ${f1(med(cb.map((c) => c.changes)))} (max ${Math.max(...cb.map((c) => c.changes))}); ${ffa ? '(free-for-all: the leader only) ' : ''}winner's largest deficit median ${f1(med(cb.map((c) => c.deficit)))} (max ${Math.max(...cb.map((c) => c.deficit))}, ${pct(cb.filter((c) => c.deficitShare >= 0.1).length, rs.length)} of matches won from ≥10 % of the limit behind); final margin median ${pct(med(cb.map((c) => c.margin)) * 100, 100)} of the winner's score; draws ${cb.filter((c) => c.draw).length}`);
  L.push(`- Pace: ${f1(mean(pc.map((p) => p.kpm)))} kills/min (${f1(mean(pc.map((p) => p.kpmPer)))} per player); median gap between kills ${f1(med(pc.map((p) => p.gap)))} s, longest kill drought median ${f1(med(pc.map((p) => p.drought)))} s`);
  L.push(`- Spawn kills: ${pct(sum(rs.map((r) => r.spawnKills)), deaths)} of deaths within 3 s of spawning (${pct(sum(rs.map((r) => r.spawnKillsWide)), deaths)} within 5 s; ${sum(rs.map((r) => r.spawnKillsNoContact))} before the victim fired or was hurt first); team kills ${sum(rs.map((r) => r.teamKills))}`);
  L.push(`- Walk to first contact: median ${f1(med(walks))} s (p75 ${f1(q(walks, 0.75))}, p90 ${f1(q(walks, 0.9))}); lives with no contact at all ${pct(sum(rs.map((r) => r.lifeLens.length)) - walks.length, sum(rs.map((r) => r.lifeLens.length)))}; median life ${f1(med(rs.flatMap((r) => r.lifeLens)))} s`);
  L.push(`- Between fights: median lull ${f1(med(lulls))} s (p75 ${f1(q(lulls, 0.75))}); time in a fight ${f1(mean(rs.map((r) => r.fightShare)))} % of time alive`);
  const o = (k) => sum(rs.map((r) => r.obj[k] ?? 0));
  const mode = rs[0].mode;
  if (mode === 'core.ctf' || mode === 'core.forts') {
    const carries = rs.flatMap((r) => r.obj.carries ?? []);
    const capped = carries.filter((c) => c[1] === 'capture');
    const escSec = sum(carries.map((c) => c[3]));
    const carrySec = sum(carries.map((c) => c[4]));
    L.push(`- Flags: ${f1(o('flag_take') / rs.length)} takes, ${f1(o('flag_capture') / rs.length)} captures, ${f1(o('flag_drop') / rs.length)} drops, ${f1(o('flag_return') / rs.length)} returns a match; first take after median ${f1(med(rs.map((r) => r.obj.firstTake ?? r.seconds)))} s; ${pct(capped.length, carries.length)} of carries reach home (capped carry median ${f1(med(capped.map((c) => c[0])))} s)`);
    L.push(`- Escorts: a carrier had a teammate within 15 m ${pct(escSec, carrySec)} of carry time (mean ${f1(mean(carries.filter((c) => c[4]).map((c) => c[2])))} escorts); chased by a defender within 30 m ${pct(o('chasedSeconds'), o('carrySeconds'))} of carry time; a flag was away from home ${pct(o('carriedSeconds') + o('droppedSeconds'), o('ctfSamples') * 2)} of the time`);
    // The carrier's armour and the tie-break (docs/bots/2026-12-13-mode-fixes6-ctf.md).
    const dropped = carries.filter((c) => c[1] === 'drop');
    const ot = rs.filter((r) => r.endedBy === 'overtime');
    const whyOf = (r) => (r.end?.why ? r.end.why : r.end?.team ? (r.obj.overtimeOver ? 'away' : 'capture') : 'draw');
    L.push(`- Carriers (armour ${[...new Set(rs.map((r) => r.carrierArmour ?? '–'))].join('/')}): a carry lasts median ${f1(med(carries.map((c) => c[0])))} s (p75 ${f1(q(carries.map((c) => c[0]), 0.75))}); a carrier killed after median ${f1(med(dropped.map((c) => c[0])))} s (p75 ${f1(q(dropped.map((c) => c[0]), 0.75))}); ${pct(dropped.length, carries.length)} of carries end with the carrier killed`);
    L.push(`- Overtime: ${ot.length} matches; decided by ${['capture', 'flag', 'kills', 'away', 'draw'].map((k) => `${k} ${ot.filter((r) => whyOf(r) === k).length}`).join(', ')}`);
    L.push(`- Where bots stand: by their own flag ${pct(o('atHome'), o('botSamples'))}, by the enemy's ${pct(o('atEnemyBase'), o('botSamples'))}, in between ${pct(o('between'), o('botSamples'))}`);
  }
  if (mode === 'core.koth') {
    const unreached = rs.flatMap((r) => r.obj.hillUnreached ?? []);
    L.push(`- Hill: held ${pct(o('hillHeld'), o('hillSamples'))}, contested ${pct(o('hillContested'), o('hillSamples'))}, empty ${pct(o('hillEmpty'), o('hillSamples'))} of the time; ${f1(o('hillBotSum') / Math.max(o('hillSamples'), 1))} bots on it on average, ${pct(o('hillBotSum'), o('aliveSum'))} of living bots on it, ${pct(o('hillNearSum'), o('aliveSum'))} within 25 m; hills nobody reached before they moved: ${unreached.length}`);
  }
  if (mode === 'core.elim' || mode === 'core.bomb' || mode === 'core.hostage') {
    const rounds = rs.flatMap((r) => r.obj.rounds ?? []);
    const timeUp = mode === 'core.elim' ? 120 : mode === 'core.bomb' ? 115 : 150;
    const byTime = rounds.filter((x) => x.len >= timeUp - 1 && !x.explode);
    L.push(`- Rounds: ${f1(rounds.length / rs.length)} a match, median ${f1(med(rounds.map((x) => x.len)))} s (p90 ${f1(q(rounds.map((x) => x.len), 0.9))}); ${pct(byTime.length, rounds.length)} ran to the round clock (${timeUp} s); draws ${rounds.filter((x) => !x.winner).length}`);
    if (mode !== 'core.elim') {
      const attWins = sum(rs.map((r) => (r.obj.rounds ?? []).filter((x) => x.winner === r.teams[0]).length));
      L.push(`- The first team (${mode === 'core.bomb' ? 'attackers' : 'rescuers'}) won ${pct(attWins, rounds.length)} of rounds`);
    }
    if (mode === 'core.bomb') {
      L.push(`- Bomb: planted in ${pct(rounds.filter((x) => x.plants > 0).length, rounds.length)} of rounds (median ${f1(med(rounds.filter((x) => x.plantAt !== undefined).map((x) => x.plantAt)))} s in), blew ${pct(rounds.filter((x) => x.explode).length, rounds.length)}, defused ${pct(rounds.filter((x) => x.defused).length, rounds.length)}; ${f1(mean(rounds.map((x) => x.drops)))} drops a round; attackers within 25 m of a site ${pct(o('attNearSite'), o('attAlive'))} of their time, defenders ${pct(o('defNearSite'), o('defAlive'))}`);
    }
    if (mode === 'core.hostage') {
      L.push(`- Hostages: a hostage led in ${pct(rounds.filter((x) => x.follows > 0).length, rounds.length)} of rounds (first after median ${f1(med(rounds.filter((x) => x.followAt !== undefined).map((x) => x.followAt)))} s), rescues ${f1(mean(rounds.map((x) => x.rescues)))} a round, ${f1(mean(rounds.map((x) => x.stops)))} left behind a round; rescuers within 25 m of a hostage ${pct(o('rescNearHostage'), o('rescAlive'))} of their time`);
    }
    if (mode === 'core.elim') L.push(`- Survivors when a round is won: median ${f1(med(rounds.map((x) => Math.max(...x.alive))))}`);
  }
  if (mode === 'core.breakthrough') {
    const sectors = rs.flatMap((r) => r.obj.sectors ?? []);
    const evs = rs.flatMap((r) => r.obj.bt ?? []);
    const cnt = (a) => evs.filter((e) => e[1] === a).length;
    L.push(`- Sectors taken ${f1(cnt('sector') / rs.length)} a match (median ${f1(med(sectors))} s each); captures ${cnt('capture')}, plants ${cnt('plant')}, defuses ${cnt('defuse')}, destroyed ${cnt('destroy')}; round results ${rs.map((r) => (r.obj.bt ?? []).filter((e) => e[1] === 'round').map((e) => e[3]).join('/')).join(', ')}`);
    L.push(`- Attackers within 25 m of a live objective ${pct(o('btAttNear'), o('btAttAlive'))} of their time, defenders ${pct(o('btDefNear'), o('btDefAlive'))}; an attacker in a zone ${pct(o('btAttInZone'), o('btSamples'))} of the time, contested ${pct(o('btContested'), o('btSamples'))}`);
  }
  if (mode === 'core.zombies') L.push(`- Best wave reached: ${rs.map((r) => r.obj.wave ?? 0).join(', ')}; zombies downed a match: ${rs.map((r) => r.obj.npcKills ?? 0).join(', ')}`);
  if (mode === 'core.coop') L.push(`- Outcomes: ${rs.map((r) => r.end?.outcome ?? r.endedBy).join(', ')}`);
  L.push('');
  return L.join('\n');
}

const modes = [...new Set(runs.map((r) => r.mode))];
for (const mode of modes) {
  const rs = runs.filter((r) => r.mode === mode);
  console.log(block(`${mode} (all maps: ${[...new Set(rs.map((r) => r.map))].join(', ')})`, rs));
  if (perMap) for (const map of [...new Set(rs.map((r) => r.map))]) console.log(block(`${mode} on ${map}`, rs.filter((r) => r.map === map)));
}
