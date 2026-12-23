/**
 * The scoreboard (Tab, the end of a round, and the pause menu's Match tab):
 * one component that lays the match out to fit its team setup and patches
 * its DOM in place, so it stays cheap at 96 players.
 *
 * Layouts (see `boardLayout`):
 * - two teams side by side, one column each;
 * - three or four teams in a 2 × 2 grid;
 * - five to eight teams in columns that fit the width (up to four across);
 * - free-for-all as one ranked list that splits column-major (1–8 down the
 *   first column, 9–16 down the next) into two or three columns when long;
 * - co-op as one list.
 * Each team's list scrolls inside its column; the local player's row is
 * sticky, so it stays in view (pinned to the list's bottom or top edge).
 * Fireteams (docs/FIRETEAMS_PLAN.md, Part 3): each team's rows grouped by
 * squad under a line with the squad's name and points (its MVP at the end).
 * Every mode shows K / A / D: kills, assists (docs/GAME_MODES.md, "Assists"), deaths.
 */
import type { InsigniaId } from '@tiletrigger/shared';
import { keyFor } from './keyBindings.ts';
import { insigniaSvg } from './insigniaSvg.ts';
import { emblemSvg } from './emblemSvg.ts';
import { teamSymbolSvg } from './teamSymbols.ts';

/** One player's line. Strings are shown as they are (already formatted). */
export interface BoardRow {
  slot: number;
  name: string;
  /** A soldier's rank badge, shown before the name (insignia.ts); none for everyone else. */
  ins?: InsigniaId | null;
  /** A person's emblem (shared content/emblems.ts), shown after the name; none for bots and people without one. */
  em?: string | null;
  bot: boolean;
  /** A person: a verified account (signed in, playing under their username), or a guest (shown only when others are playing). */
  who?: 'acct' | 'guest';
  /** In your party (they came with you, or by your invite link): marked beside the name. */
  party?: boolean;
  /** Muted in chat on this device (chatMute.ts): marked beside the name. */
  muted?: boolean;
  /** Team colour (or the player's own colour in free-for-all). */
  color: string;
  /** Their team's place in the match's order, for its symbol beside the colour (teamSymbols.ts); -1 or none: no team. */
  sym?: number;
  /** Class name (Classes), else ''. */
  cls: string;
  k: number;
  /** Assists: enemies they hurt that someone else downed lately (their own score, not the team's). */
  a: number;
  d: number;
  /** The mode's objective stat for this player ('' when the mode has none). */
  obj: string;
  /** Round trip ('' offline or for bots). */
  ping: string;
  /** Fireteams: their squad points ('' when the board has no points column). */
  pts?: string;
  /** Fireteams: they lead their squad (marked ◆ unless a team leader's ★). */
  squadLead?: boolean;
  leader: boolean;
  dead: boolean;
  me: boolean;
  /** Highlight (owner, 2026-12-13, as the awards: game/awardWho.ts): a player on this screen (split screen: each seat), another person, none for bots. */
  hl?: 'you' | 'human';
  /** Its tag beside the name ("You", "You · P2", "Human"). */
  tag?: string;
}

export interface BoardGroup {
  id: string;
  name: string;
  color: string;
  /** The team's place in the match's order: its symbol before its name (teamSymbols.ts). */
  sym?: number;
  /** Its three-letter tag (a team identity's: teamSymbols.ts teamTag), shown for the name where columns are narrow. */
  tag?: string;
  /** The team's score in the mode's terms (captures, rounds, kills). */
  score: number;
  /** Top score among the teams (ties included). */
  lead: boolean;
  rows: BoardRow[];
  /** Fireteams: the team's squads, best first; `rows` then has them all in this order. */
  squads?: BoardSquad[];
  /** Switch team: you may move to this team ('join'), or your switch to it waits for your next spawn ('pending'). */
  join?: 'join' | 'pending';
}

/** A Fireteams squad's part of its team's list. */
export interface BoardSquad {
  id: number;
  /** Its leader's name ("Squad" for a moment without one). */
  name: string;
  points: number;
  /** The end of the match: the squad's MVP's name, else ''. */
  mvp: string;
  /** Best Squad (the end of the match). */
  best: boolean;
  /** Your squad. */
  mine: boolean;
  rows: BoardRow[];
}

export interface BoardData {
  /** The match's result, over the head on the final board ("Tide wins the match on flag time"). */
  result?: string;
  /** Map · mode · time line. */
  head: string;
  /** A line under it (hosting online: listed or code only, players, the join code); '' for none. */
  note?: string;
  kind: 'ffa' | 'teams' | 'coop';
  /** Teams (kind 'teams'), or a single group with every player, in display order. */
  groups: BoardGroup[];
  /** Columns shown besides name, K, A and D. */
  cls: boolean;
  obj: string | null;
  ping: boolean;
  /** The kills column's head and what it means (killsColumn); absent: K, Kills. */
  kills?: [string, string];
  /** Fireteams: a points column (squad points). */
  pts?: boolean;
}

/** The column of a player's score: kills, but Roulette's has its bonuses in it. */
export function killsColumn(mode: string): [string, string] {
  return mode === 'core.roulette' ? ['Pts', 'Points: a kill 1, and 1 for each bonus'] : ['K', 'Kills'];
}

export interface BoardLayout {
  /** Root class: sb-t2 (two teams), sb-t4 (3–4), sb-tn (5–8), sb-ffa, sb-coop. */
  name: 't2' | 't4' | 'tn' | 'ffa' | 'coop';
  /** Columns across. */
  cols: number;
  /** Small rows (many players, or little room). */
  dense: boolean;
  /**
   * Three or more teams where one dwarfs the rest (2v2v2v2v2v2v12): that
   * team's index, given the last column at full height while the small teams
   * fill the others; else -1.
   */
  tall: number;
}

/** Below this width (px) the board shows team identities' tags for their names. */
export const SHORT_NAMES_BELOW = 640;

/** About how wide one team or list column needs to be (px) to read well. */
export const BOARD_COL_MIN = 230;

/** How the board lays out for this data at this width (px available). */
export function boardLayout(data: Pick<BoardData, 'kind' | 'groups'>, width: number): BoardLayout {
  const players = data.groups.reduce((n, g) => n + g.rows.length, 0);
  const fit = Math.max(1, Math.floor(width / BOARD_COL_MIN));
  const dense = players > 24 || data.groups.some((g) => g.rows.length > 12);
  if (data.kind === 'coop') return { name: 'coop', cols: 1, dense: players > 16, tall: -1 };
  if (data.kind === 'ffa') {
    const want = players <= 12 ? 1 : players <= 36 ? 2 : 3;
    const cols = Math.max(1, Math.min(want, fit));
    return { name: 'ffa', cols, dense: Math.ceil(players / cols) > 12, tall: -1 };
  }
  const n = data.groups.length;
  if (n <= 2) return { name: 't2', cols: 2, dense, tall: -1 };
  const tall = tallTeam(data.groups);
  if (n <= 4) return { name: 't4', cols: 2, dense: dense || n > 2, tall };
  return { name: 'tn', cols: Math.max(2, Math.min(4, n, Math.floor(width / 190))), dense: true, tall };
}

/** The one team much bigger than every other (over 6 players and at least twice the next), or -1. */
export function tallTeam(groups: readonly Pick<BoardGroup, 'rows'>[]): number {
  if (groups.length < 3) return -1;
  let big = -1;
  let next = 0;
  groups.forEach((g, i) => {
    const n = g.rows.length;
    if (big < 0 || n > groups[big]!.rows.length) {
      if (big >= 0) next = Math.max(next, groups[big]!.rows.length);
      big = i;
    } else next = Math.max(next, n);
  });
  const size = groups[big]!.rows.length;
  return size > 6 && size >= next * 2 ? big : -1;
}

/** Free-for-all: split the ranked rows column-major into `cols` columns. */
export function ffaColumns<T>(rows: readonly T[], cols: number): T[][] {
  const per = Math.max(1, Math.ceil(rows.length / cols));
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += per) out.push(rows.slice(i, i + per));
  return out.length ? out : [[]];
}

const make = (tag: string, cls: string, text = ''): HTMLElement => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  return e;
};

interface RowEls {
  el: HTMLElement;
  rank: HTMLElement;
  mark: HTMLElement;
  ins: HTMLElement;
  name: HTMLElement;
  em: HTMLElement;
  tag: HTMLElement;
  cls: HTMLElement;
  k: HTMLElement;
  a: HTMLElement;
  d: HTMLElement;
  obj: HTMLElement;
  ping: HTMLElement;
  pts: HTMLElement;
  key: string;
}

interface SquadEls {
  el: HTMLElement;
  name: HTMLElement;
  mvp: HTMLElement;
  points: HTMLElement;
  key: string;
}

interface GroupEls {
  el: HTMLElement;
  name: HTMLElement | null;
  score: HTMLElement | null;
  /** Switch team: the header's Join button (teams only). */
  join: HTMLButtonElement | null;
  list: HTMLElement;
  hd: HTMLElement;
}

export class ScoreBoard {
  private result: HTMLElement | null = null;
  private head: HTMLElement | null = null;
  private note: HTMLElement | null = null;
  private body: HTMLElement | null = null;
  private groups: GroupEls[] = [];
  private rows = new Map<number, RowEls>();
  /** Fireteams' squad lines, by `team:squad`. */
  private squadEls = new Map<string, SquadEls>();
  private shape = '';
  /** Switch team: a team header's Join button was clicked (the pause menu's board; the Tab board shows the key). */
  onJoin: ((team: number) => void) | null = null;
  /** A player's row was clicked: their card (game/playerCard.ts). Rows look clickable once it's set. */
  onRow: ((slot: number, row: HTMLElement) => void) | null = null;
  /** Which optional cells the rows have (set with the layout). */
  private cells = { rank: false, cls: false, obj: false, ping: false, pts: false };

  /**
   * `maxWidth`: the most room the board may take (px); it uses less when the
   * window is narrower. `sizeSelf`: set its own width from the layout (the HUD
   * overlay), else fill the container (pause menu).
   */
  constructor(
    readonly root: HTMLElement,
    private readonly opts: { maxWidth: number; sizeSelf: boolean },
  ) {}

  /** Forget the DOM (the container was emptied, or a new match starts). */
  clear(): void {
    this.root.replaceChildren();
    this.result = this.head = this.note = this.body = null;
    this.groups = [];
    this.rows.clear();
    this.squadEls.clear();
    this.shape = '';
  }

  render(data: BoardData): void {
    const width = Math.min(this.opts.maxWidth, (window.innerWidth || this.opts.maxWidth) * 0.96 - 24);
    const layout = boardLayout(data, width);
    const columns = data.kind === 'ffa' ? ffaColumns(data.groups[0]?.rows ?? [], layout.cols) : data.groups.map((g) => g.rows);
    const flags = `${data.kills?.[0] ?? 'K'}${data.cls ? 1 : 0}${data.obj ?? '-'}${data.ping ? 1 : 0}${data.pts ? 1 : 0}`;
    const shape = `${layout.name}|${layout.cols}|${layout.dense}|${layout.tall}|${flags}|${data.kind === 'ffa' ? columns.length : data.groups.map((g) => g.id).join(',')}`;
    if (shape !== this.shape || !this.body || this.body.parentNode !== this.root) this.build(data, layout, columns.length, shape);
    const result = data.result ?? '';
    if (this.result!.textContent !== result) this.result!.textContent = result;
    this.result!.hidden = !result;
    if (this.head!.textContent !== data.head) this.head!.textContent = data.head;
    const note = data.note ?? '';
    if (this.note!.textContent !== note) this.note!.textContent = note;
    this.note!.hidden = !note;
    // Teams: name and score.
    if (data.kind === 'teams') {
      data.groups.forEach((g, i) => {
        const ge = this.groups[i]!;
        // The team's symbol before its name (Colour vision: teamSymbols.ts).
        // Narrow columns (5 teams and more, or a phone's width): a team identity's tag for its name, the name on hover.
        const short = !!g.tag && (layout.name === 'tn' || width < SHORT_NAMES_BELOW);
        const nameKey = `${g.sym ?? -1}|${g.name}|${short ? g.tag : ''}`;
        if (ge.name!.dataset.key !== nameKey) {
          ge.name!.dataset.key = nameKey;
          ge.name!.innerHTML = teamSymbolSvg(g.sym ?? -1);
          ge.name!.append(short ? g.tag! : g.name);
          ge.name!.title = short ? g.name : '';
          ge.name!.classList.toggle('tagged', short);
        }
        const score = String(g.score);
        if (ge.score!.textContent !== score) ge.score!.textContent = score;
        ge.score!.classList.toggle('lead', g.lead && data.groups.length > 1);
        const join = ge.join!;
        join.hidden = !g.join;
        const label = g.join === 'pending' ? 'Joining' : 'Join';
        if (join.textContent !== label) join.textContent = label;
        join.classList.toggle('pending', g.join === 'pending');
        join.title = g.join === 'pending' ? `You move to ${g.name} at your next respawn (${keyFor('switchTeam')} or click to stay)` : `Switch to ${g.name} at your next respawn (${keyFor('switchTeam')})`;
      });
    }
    // Rows: patch each, then put each list in order.
    const seen = new Set<number>();
    let rank = 0;
    const squadsSeen = new Set<string>();
    columns.forEach((rows, i) => {
      const ge = this.groups[i]!;
      const want: HTMLElement[] = [ge.hd];
      const own: HTMLElement[] = [];
      const squads = data.kind === 'teams' ? data.groups[i]?.squads : undefined;
      const add = (r: BoardRow) => {
        rank++;
        seen.add(r.slot);
        const el = this.row(r, data.kind === 'ffa' ? rank : 0).el;
        want.push(el);
        if (r.me || r.hl === 'you') own.push(el);
      };
      if (squads) {
        for (const q of squads) {
          const key = `${data.groups[i]!.id}:${q.id}`;
          squadsSeen.add(key);
          want.push(this.squadLine(key, q).el);
          for (const r of q.rows) add(r);
        }
      } else for (const r of rows) add(r);
      // (Split screen: several rows of yours in one list keep to its edges side by side, not one on the other.)
      own.forEach((el, k) => {
        const at = `${k} ${own.length - 1 - k}`;
        if (el.dataset.own === at) return;
        el.dataset.own = at;
        el.style.setProperty('--own-above', String(k));
        el.style.setProperty('--own-below', String(own.length - 1 - k));
      });
      const have = ge.list.children;
      let same = have.length === want.length;
      for (let j = 0; same && j < want.length; j++) same = have[j] === want[j];
      if (!same) ge.list.replaceChildren(...want);
    });
    for (const [slot, r] of this.rows) {
      if (seen.has(slot)) continue;
      r.el.remove();
      this.rows.delete(slot);
    }
    for (const [key, q] of this.squadEls) {
      if (squadsSeen.has(key)) continue;
      q.el.remove();
      this.squadEls.delete(key);
    }
  }

  /** A squad's line (Fireteams): its name, its MVP at the end, its points; patched in place. */
  private squadLine(key: string, q: BoardSquad): SquadEls {
    let e = this.squadEls.get(key);
    if (!e) {
      const el = make('div', 'sb-squad');
      el.dataset.squad = String(q.id);
      e = { el, name: make('span', 'sb-sqname'), mvp: make('span', 'sb-sqmvp'), points: make('b', 'sb-sqpts'), key: '' };
      el.append(e.name, e.mvp, e.points);
      this.squadEls.set(key, e);
    }
    const k = `${q.name}|${q.points}|${q.mvp}|${q.best ? 1 : 0}|${q.mine ? 1 : 0}`;
    if (k === e.key) return e;
    e.key = k;
    e.name.textContent = q.name;
    e.name.title = q.id >= 0 ? `${q.name}'s squad` : 'Joining a squad';
    e.mvp.textContent = q.mvp ? `MVP ${q.mvp}` : '';
    e.mvp.title = q.mvp ? `Squad MVP: ${q.mvp}` : '';
    e.mvp.hidden = !q.mvp;
    e.points.textContent = String(q.points);
    e.points.title = 'Squad points: a kill 10, an assist 5, an objective 30, a second on the hill 1';
    e.el.classList.toggle('best', q.best);
    e.el.classList.toggle('mine', q.mine);
    e.el.title = q.best ? 'Best Squad' : '';
    return e;
  }

  private build(data: BoardData, layout: BoardLayout, count: number, shape: string): void {
    this.root.replaceChildren();
    this.rows.clear();
    this.shape = shape;
    this.cells = { rank: data.kind === 'ffa', cls: data.cls, obj: !!data.obj, ping: data.ping, pts: !!data.pts };
    this.squadEls.clear();
    this.root.classList.remove('sb-t2', 'sb-t4', 'sb-tn', 'sb-ffa', 'sb-coop', 'sb-dense');
    this.root.classList.add('sb', `sb-${layout.name}`);
    this.root.classList.toggle('sb-dense', layout.dense);
    this.root.style.setProperty('--sb-cols', String(layout.cols));
    // Cell widths: rank, mark + name, class, K, A, D, objective, ping.
    const tpl = [data.kind === 'ffa' ? '2.1em' : '', 'minmax(0, 1fr)', data.cls ? 'minmax(0, 5.6em)' : '', '2.3em', '2.1em', '2.3em', data.obj ? '3.1em' : '', data.pts ? '2.9em' : '', data.ping ? '2.9em' : ''].filter(Boolean).join(' ');
    this.root.style.setProperty('--sb-tpl', tpl);
    if (this.opts.sizeSelf) this.root.style.width = `min(${Math.round(layout.cols * (layout.name === 'tn' ? 270 : 330) + 32)}px, 96vw)`;
    this.result = make('div', 'sb-result');
    this.head = make('div', 'sb-head');
    this.note = make('div', 'sb-note');
    this.body = make('div', 'sb-body');
    this.groups = [];
    for (let i = 0; i < count; i++) {
      const g = data.kind === 'teams' ? data.groups[i]! : null;
      const el = make('section', g ? 'sb-group' : 'sb-group sb-col');
      el.dataset.group = g?.id ?? `col${i}`;
      let name: HTMLElement | null = null;
      let score: HTMLElement | null = null;
      let join: HTMLButtonElement | null = null;
      if (g && i === layout.tall) {
        // The big team: the last column, as tall as the small teams' rows.
        el.style.gridColumn = String(layout.cols);
        el.style.gridRow = `1 / span ${Math.max(1, Math.ceil((count - 1) / (layout.cols - 1)))}`;
      }
      if (g) {
        el.style.setProperty('--team', g.color);
        const top = make('header', 'sb-ghead');
        name = make('span', 'sb-gname');
        score = make('b', 'sb-gscore');
        join = make('button', 'sb-join') as HTMLButtonElement;
        join.type = 'button';
        join.hidden = true;
        join.dataset.team = String(i);
        join.addEventListener('click', () => this.onJoin?.(i));
        top.append(name, join, score);
        el.append(top);
      }
      const list = make('div', 'sb-list');
      const hd = make('div', 'sb-row sb-hd');
      const th = (cls: string, text: string, title = '') => {
        const c = make('span', cls, text);
        if (title) c.title = title;
        hd.append(c);
      };
      if (data.kind === 'ffa') th('sb-rank', '#', 'Rank');
      th('sb-name', data.kind === 'teams' ? 'Player' : data.kind === 'coop' ? 'Squad' : 'Player');
      if (data.cls) th('sb-cls', 'Class');
      th('sb-n', ...(data.kills ?? killsColumn('')));
      th('sb-n sb-a', 'A', 'Assists: enemies you hurt that someone else downed (your own score, not the team\'s)');
      th('sb-n', 'D', 'Deaths');
      if (data.obj) th('sb-n', data.obj);
      if (data.pts) th('sb-n', 'Pts', 'Squad points: a kill 10, an assist 5, an objective 30, a second on the hill 1');
      if (data.ping) th('sb-n', 'Ping', 'Round trip (ms)');
      list.append(hd);
      el.append(list);
      this.body.append(el);
      this.groups.push({ el, name, score, join, list, hd });
    }
    this.root.append(this.result, this.head, this.note, this.body);
    if (this.extra) this.root.append(this.extra);
  }

  /** A strip under the board (your profile card: game/profileCard.ts), kept there across rebuilds; null removes it. */
  setExtra(el: HTMLElement | null): void {
    if (this.extra && this.extra !== el) this.extra.remove();
    this.extra = el;
    if (el && this.body && el.parentNode !== this.root) this.root.append(el);
  }
  private extra: HTMLElement | null = null;

  /** The row for a player, patched to `r` (only the cells that changed). */
  private row(r: BoardRow, rank: number): RowEls {
    let e = this.rows.get(r.slot);
    if (!e) {
      const el = make('div', 'sb-row');
      el.dataset.slot = String(r.slot);
      const rk = make('span', 'sb-rank');
      const nameCell = make('span', 'sb-name');
      const mark = make('i', 'sb-mark');
      const ins = make('i', 'sb-ins');
      ins.hidden = true;
      const name = make('span', 'sb-nm');
      const em = make('i', 'sb-em');
      em.hidden = true;
      const tag = make('i', 'sb-tag');
      tag.hidden = true;
      nameCell.append(mark, ins, name, em, tag);
      if (this.onRow) {
        el.classList.add('sb-click');
        el.addEventListener('click', () => this.onRow?.(r.slot, el));
      }
      e = { el, rank: rk, mark, ins, name, em, tag, cls: make('span', 'sb-cls'), k: make('span', 'sb-n'), a: make('span', 'sb-n sb-a'), d: make('span', 'sb-n'), obj: make('span', 'sb-n'), ping: make('span', 'sb-n sb-ping'), pts: make('span', 'sb-n sb-pts'), key: '' };
      // Same cells as the header row.
      const f = this.cells;
      if (f.rank) el.append(rk);
      el.append(nameCell);
      if (f.cls) el.append(e.cls);
      el.append(e.k, e.a, e.d);
      if (f.obj) el.append(e.obj);
      if (f.pts) el.append(e.pts);
      if (f.ping) el.append(e.ping);
      this.rows.set(r.slot, e);
    }
    const key = `${rank}|${r.ins ?? ''}|${r.em ?? ''}|${r.name}|${r.bot}|${r.who ?? ''}|${r.color}|${r.sym ?? -1}|${r.cls}|${r.k}|${r.a}|${r.d}|${r.obj}|${r.ping}|${r.pts ?? ''}|${r.squadLead ? 1 : 0}|${r.leader}|${r.dead}|${r.me}|${r.party ? 1 : 0}|${r.muted ? 1 : 0}|${r.hl ?? ''}|${r.tag ?? ''}`;
    if (key === e.key) return e;
    e.key = key;
    const set = (el: HTMLElement, text: string) => {
      if (el.textContent !== text) el.textContent = text;
    };
    set(e.rank, rank ? String(rank) : '');
    set(e.name, r.name);
    e.name.classList.toggle('bot', r.bot);
    e.name.classList.toggle('acct', r.who === 'acct');
    e.name.classList.toggle('guest', r.who === 'guest');
    e.name.classList.toggle('party', !!r.party);
    e.name.classList.toggle('muted', !!r.muted);
    e.name.title = [r.party ? 'In your party' : '', r.muted ? 'Muted in chat (on this device)' : '', r.who === 'acct' ? 'Signed in: a verified account' : r.who === 'guest' ? 'Guest: not signed in, so the name is just what they typed' : ''].filter(Boolean).join(' · ');
    // Leaders' marks, else the team's symbol (Colour vision: teamSymbols.ts), else a dot.
    const sym = !r.leader && !r.squadLead && (r.sym ?? -1) >= 0 ? r.sym! : -1;
    if (sym >= 0) {
      if (e.mark.dataset.sym !== String(sym)) {
        e.mark.dataset.sym = String(sym);
        e.mark.innerHTML = teamSymbolSvg(sym);
      }
    } else {
      delete e.mark.dataset.sym;
      set(e.mark, r.leader ? '★' : r.squadLead ? '◆' : '●');
    }
    // A soldier's rank badge, in the row's colour (insignia.ts).
    if ((e.ins.dataset.ins ?? '') !== (r.ins ?? '')) {
      e.ins.dataset.ins = r.ins ?? '';
      e.ins.innerHTML = r.ins ? insigniaSvg(r.ins) : '';
      e.ins.hidden = !r.ins;
    }
    e.ins.style.color = r.color;
    if ((e.em.dataset.em ?? '') !== (r.em ?? '')) {
      e.em.dataset.em = r.em ?? '';
      e.em.innerHTML = emblemSvg(r.em);
      e.em.hidden = !e.em.innerHTML;
    }
    e.mark.style.color = r.leader ? '' : r.color;
    e.mark.classList.toggle('leader', r.leader);
    e.mark.title = r.leader ? 'Team leader' : r.squadLead ? 'Squad leader' : '';
    set(e.pts, r.pts ?? '');
    set(e.cls, r.cls);
    set(e.k, String(r.k));
    set(e.a, String(r.a));
    set(e.d, String(r.d));
    set(e.obj, r.obj);
    set(e.ping, r.ping);
    e.el.classList.toggle('me', r.me);
    e.el.classList.toggle('dead', r.dead);
    e.el.classList.toggle('who-you', r.hl === 'you');
    e.el.classList.toggle('who-human', r.hl === 'human');
    set(e.tag, r.tag ?? '');
    e.tag.className = `sb-tag${r.hl ? ` ${r.hl}` : ''}`;
    e.tag.hidden = !r.tag;
    return e;
  }
}
