/**
 * Several players on one screen (docs/SPLIT_SCREEN.md, "The compact HUD"): what the strip where the views meet
 * says, once for everyone, by mode. Only what the snapshot already holds, and never more than each side may know: the
 * players may be on both (who carries the bomb stays in the attackers' own views). Teams stand in the match's order.
 * With three the goal stands in the fourth quarter instead (threeStrip).
 */
import {
  BOMB_CARRIED,
  BOMB_DEFUSED,
  BOMB_DROPPED,
  BOMB_EXPLODED,
  BOMB_PLANTED,
  BT_IN_ATTACKERS,
  BT_IN_BOTH,
  BT_IN_DEFENDERS,
  BT_OBJ_DONE,
  BT_OBJ_PLANTED,
  BT_OBJ_ACTIVE,
  BT_ROUND_ATTACKERS,
  BT_ROUND_PLAYING,
  FLAG_CARRIED,
  FLAG_DROPPED,
  FORT_BUILD,
  HOSTAGE_RESCUED,
  sectorLetter,
  type MapDocument,
  type MatchPhase,
  type ModeSnapshot,
  type SectorInfo,
} from '@tiletrigger/shared';
import { teamSymbolSvg, teamTag } from './teamSymbols.ts';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Seconds as 1:07. */
const clockText = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export interface StripTeam {
  name: string;
  color: string;
  score: number;
  alive: number;
  /** Somebody is on it (Breakthrough's clock waits for a side with nobody). */
  here: boolean;
}
export interface StripSeat {
  name: string;
  color: string;
  kills: number;
  alive: boolean;
}
export interface StripInput {
  mode: string;
  phase: MatchPhase;
  /** Seconds left of the match's own clock, and whether it has one. */
  timeLeft: number;
  timed: boolean;
  limit: number;
  md: ModeSnapshot | undefined;
  /** In the match's order; null where nobody plays in teams. */
  teams: readonly StripTeam[] | null;
  /** The four of this screen, in seat order. */
  seats: readonly StripSeat[];
  /** The best of everybody (modes without teams). */
  leader: { name: string; kills: number } | null;
  /** Everybody against the waves, or on the mission, together. */
  allied: boolean;
  /** Up, of everybody playing (allied modes). */
  up: readonly [number, number];
  map: MapDocument | null;
  sectors: readonly SectorInfo[];
  nameOf: (slot: number) => string;
}

/** The strip's parts as HTML ('' leaves one out). */
export interface Strip {
  left: string;
  /** What stands large in the middle: the clock that decides, or a wave's zombies left. */
  clock: string;
  /** Steady red: a planted bomb's fuse. */
  urgent: boolean;
  line: string;
  /** Steady amber: the last round, overtime. */
  last: boolean;
  right: string;
  goal: string;
}

const side = (top: string, under: string, color = '') => `<div class="fs-side"${color ? ` style="--c:${color}"` : ''}><div class="fs-top">${top}</div>${under ? `<small>${under}</small>` : ''}</div>`;
const goalOf = (top: string, under: string, color: string, data = '') => `<div class="fs-goal"${data} style="--c:${color}"><div class="fs-top">${top}</div>${under ? `<small>${under}</small>` : ''}</div>`;

function teamPart(teams: readonly StripTeam[], i: number, extra = ''): string {
  const t = teams[i]!;
  const crowd = teams.length > 2;
  const name = crowd ? (teamTag(i) ?? t.name) : t.name;
  return side(`${teamSymbolSvg(i, t.color)}<span class="fs-name">${escapeHtml(name)}</span><b data-team="${i}">${t.score}</b>`, `<span data-alive="${i}">${t.alive} alive</span>${extra}`, t.color);
}

/** The clock's part: the one that decides the round large, the match's own under it. */
function clockOf(s: StripInput): Pick<Strip, 'clock' | 'urgent' | 'line' | 'last'> {
  const { md } = s;
  const match = s.timed && s.timeLeft > 0 ? clockText(s.timeLeft) : '';
  const out = (clock: string, line: string, last = false, urgent = false) => ({ clock, line, last, urgent });
  const goal = s.limit > 0 ? `First to ${s.limit}` : '';
  if (s.phase !== 'playing') return out('', s.phase === 'intermission' ? 'Intermission' : goal);
  if (md?.bt) {
    const [round, rounds, attack, , , secs, next, outcome] = md.bt;
    if (outcome !== BT_ROUND_PLAYING) return out(next ? clockText(next) : '', next ? 'Next round' : outcome === BT_ROUND_ATTACKERS ? 'Broken through' : 'The line held');
    const nobody = s.teams?.findIndex((t) => !t.here) ?? -1;
    if (nobody >= 0) return out(clockText(secs), nobody === attack ? 'Nobody attacks: it waits' : 'Nobody defends: it waits');
    return out(clockText(secs), rounds > 1 ? `Round ${round} of ${rounds}` : 'One round');
  }
  if (md?.fo) {
    const [phase, secs, cycle, cycles] = md.fo;
    if (md.ft) return out(clockText(secs), 'Overtime', true);
    return out(clockText(secs), `${phase === FORT_BUILD ? 'Build' : 'Fight'}${cycles > 1 ? ` ${cycle} of ${cycles}` : ''}`);
  }
  if (md?.el) {
    const [round, next] = md.el;
    if (next) return out(clockText(next), 'Next round');
    const fuse = md.bm?.[0] === BOMB_PLANTED ? md.bm[5] : null;
    // (The match's clock is out and this round plays on to its end: bomb.ts, hostage.ts.)
    const last = s.timed && s.timeLeft === 0 && (s.mode === 'core.bomb' || s.mode === 'core.hostage');
    return out(fuse !== null ? clockText(fuse) : md.rs !== undefined ? clockText(md.rs) : '', last ? 'Last round' : `Round ${round}${match ? ` · match ${match}` : ''}`, last, fuse !== null);
  }
  if (md?.lm) {
    const [round, next] = md.lm;
    if (next) return out(clockText(next), 'Next round');
    const last = s.timed && s.timeLeft === 0 && s.limit !== 1;
    return out(md.rs !== undefined ? clockText(md.rs) : '', s.limit === 1 ? 'Last one alive wins' : last ? 'Last round' : `Round ${round}${match ? ` · match ${match}` : ''}`, last);
  }
  if (md?.zb) {
    const [wave, left, wait] = md.zb;
    if (wait > 0) return out(clockText(wait), wave === 0 ? 'First wave' : `To wave ${wave + 1}`);
    // (How many are left is what the wave turns on: large, like a clock.)
    return out(String(left), match ? `left · match ${match}` : 'left');
  }
  if (md?.ft) return out(match, 'Overtime', true);
  return out(match, goal);
}

/** The objective's part: how far it is, and what it takes. */
/** `named`: the mode's name stands over it (three players' quarter), so a goal of the same name says only how it is. */
function goalPart(s: StripInput, named = ''): string {
  const { md } = s;
  if (md?.hg) {
    const total = md.hg.length;
    const saved = md.hg.filter((h) => h[4] === HOSTAGE_RESCUED).length;
    return goalOf(`<i>✚</i>${saved} of ${total} rescued`, `${Math.max(1, Math.ceil(total / 2))} to win`, '#3ddc84', ` data-rescued="${saved}"`);
  }
  if (md?.bm) {
    const [state, , , , , , , , site] = md.bm;
    const e = s.map?.entities[site];
    const at = e?.kind === 'bombsite' ? ` at ${escapeHtml(e.label)}` : '';
    // (Never who carries it: a defender may be one of the four.)
    const under = state === BOMB_PLANTED ? `Planted${at}` : state === BOMB_DROPPED ? 'Dropped' : state === BOMB_CARRIED ? 'With the attackers' : state === BOMB_DEFUSED ? 'Defused' : state === BOMB_EXPLODED ? 'Exploded' : '';
    const own = !!under && /\bBomb$/.test(named);
    return goalOf(`<i>✱</i>${own ? under : 'Bomb'}`, own ? '' : under, state === BOMB_PLANTED ? '#ff6a5a' : '#ffb03b', ` data-bomb="${state}"`);
  }
  if (md?.fl && !(md.fo && md.fo[0] === FORT_BUILD)) {
    const rows = md.fl.map(([ti, state, , , , carrier, secs]) => {
      const word = state === FLAG_CARRIED ? `Taken · ${escapeHtml(s.nameOf(carrier))}` : state === FLAG_DROPPED ? `Dropped · ${secs}s` : 'Home';
      const held = md.ft ? ` · held ${clockText(md.ft[ti] ?? 0)}` : '';
      return `<div class="fs-flag" data-flag="${ti}" data-state="${state}" style="--c:${s.teams?.[ti]?.color ?? '#f2f2f2'}">${teamSymbolSvg(ti, s.teams?.[ti]?.color)}<i>⚑</i><span>${word}${held}</span></div>`;
    });
    return `<div class="fs-goal">${rows.join('')}</div>`;
  }
  if (md?.hl) {
    const [, holder, secs] = md.hl;
    const t = holder >= 0 ? s.teams?.[holder] : undefined;
    return goalOf(`<i>▲</i>${holder === -2 ? 'Contested' : t ? `${escapeHtml(t.name)} holding` : 'Nobody holding'}`, secs ? `Moves in ${secs}s` : 'The hill', t?.color ?? (holder === -2 ? '#ffb03b' : '#f2f2f2'), ` data-hill="${holder}"`);
  }
  if (md?.bt) {
    const active = md.bt[3];
    const now = s.sectors[active];
    const strip = s.sectors.map((_, i) => `<i class="bt-sec ${i < active ? 'done' : i === active ? 'on' : 'next'}">${sectorLetter(i)}</i>`).join('');
    const states: string[] = [];
    for (const [i, state, progress, extra] of md.bo ?? []) {
      const e = s.map?.entities[i];
      if (e?.kind !== 'objective' || e.sector !== now?.order || (state !== BT_OBJ_ACTIVE && state !== BT_OBJ_PLANTED && state !== BT_OBJ_DONE)) continue;
      const word = e.objective === 'target' ? (state === BT_OBJ_DONE ? 'gone' : state === BT_OBJ_PLANTED ? `charge ${extra}s` : 'standing') : state === BT_OBJ_DONE ? 'taken' : `${progress}%${extra === BT_IN_BOTH ? ' contested' : extra === BT_IN_ATTACKERS ? ' taking' : extra === BT_IN_DEFENDERS ? ' held' : ''}`;
      states.push(`<span data-bt-obj="${escapeHtml(e.label)}">${escapeHtml(e.label)} ${word}</span>`);
    }
    const targets = (md.bo ?? []).filter(([i]) => { const e = s.map?.entities[i]; return e?.kind === 'objective' && e.objective === 'target' && e.sector === now?.order; });
    // (More targets than it takes: how many, of how many.)
    if (now?.need !== undefined && targets.length > now.need) states.push(`${targets.filter((o) => o[1] === BT_OBJ_DONE).length} of ${now.need} needed`);
    return goalOf(`${strip}<span class="fs-name">${escapeHtml(now?.name ?? '')}</span>`, states.join(' · '), '#f2f2f2', ` data-bt-sector="${active}"`);
  }
  // Last Man Standing: how many are left, and the rounds it takes (three players' quarter has a line of its own for them).
  if (md?.lm) return goalOf(`<b data-left="${md.lm[2]}">${md.lm[2]}</b> left`, s.limit > 1 && !named ? `First to ${s.limit} rounds` : '', '#f2f2f2');
  if (!s.teams && !s.allied && s.leader) return goalOf(`<span class="fs-name">${escapeHtml(s.leader.name)}</span><b>${s.leader.kills}</b>`, 'Leader', '#ff8a3d');
  return '';
}

export function fourStrip(s: StripInput): Strip {
  const { md, teams } = s;
  let left = '';
  let right = '';
  if (teams && teams.length > 1) {
    // Breakthrough: the reinforcements stand with the side they belong to.
    const pool = (i: number) => (md?.bt && md.bt[2] === i ? ` · <span data-bt-pool="${md.bt[4]}">${md.bt[4]} in reserve</span>` : '');
    const parts = teams.map((_, i) => teamPart(teams, i, pool(i)));
    const half = Math.ceil(parts.length / 2);
    left = parts.slice(0, half).join('');
    right = parts.slice(half).join('');
  } else if (s.allied) {
    if (md?.zb) left = side(`Wave <b>${md.zb[0]}</b>`, md.zb[3] > 0 ? `Best ${md.zb[3]}` : '');
    right = side(`<b>${s.up[0]}</b> of ${s.up[1]} up`, '');
  } else {
    const parts = s.seats.map((p, i) => side(`<span class="fs-seat">${i + 1}</span><b data-seat-kills="${i}">${p.kills}</b>`, `<span class="fs-name">${escapeHtml(p.name)}</span>`, p.color));
    const half = Math.ceil(parts.length / 2);
    left = parts.slice(0, half).join('');
    right = parts.slice(half).join('');
  }
  const clock = clockOf(s);
  if (s.mode === 'core.coop' && !clock.line) clock.line = 'Co-op Mission';
  return { left, ...clock, right, goal: goalPart(s) };
}

/** Three players' fourth quarter: the mode, its goal and how far it is, and what wins the match ('' leaves one out). */
export interface ThreePanel {
  title: string;
  goal: string;
  win: string;
}

/** Three players: the strip with the round alone, and the goal, once, for the fourth quarter beside the shared map. */
export function threeStrip(s: StripInput, title: string): { strip: Strip; panel: ThreePanel } {
  const { md } = s;
  const strip = fourStrip({ ...s, limit: 0 });
  let goal = goalPart(s, title);
  if (md?.zb) {
    goal = goalOf(md.zb[0] ? `Wave <b>${md.zb[0]}</b>` : 'First wave', md.zb[3] > 0 ? `Best ${md.zb[3]}` : '', '#f2f2f2');
    strip.left = '';
  }
  // (Breakthrough and Fort Wars are won by their own rules, not by a score.)
  const win = s.limit > 0 && !s.allied && !md?.bt && !md?.fo ? `First to ${s.limit}${md?.el || md?.lm ? ' rounds' : ''}` : '';
  return { strip: { ...strip, line: strip.line === title ? '' : strip.line, goal: '' }, panel: { title, goal, win } };
}

export function stripHtml(s: Strip): string {
  return `${s.left}<div class="fs-mid${s.last ? ' last' : ''}${s.urgent ? ' urgent' : ''}">${s.clock ? `<b class="fs-clock">${s.clock}</b>` : ''}${s.line ? `<small>${escapeHtml(s.line)}</small>` : ''}</div>${s.right}${s.goal}`;
}

export function panelHtml(p: ThreePanel): string {
  return `<div class="cp-title">${escapeHtml(p.title)}</div>${p.goal}${p.win ? `<div class="cp-win">${escapeHtml(p.win)}</div>` : ''}`;
}
