import { unlockShown, type LevelInfo, type MatchProgress, type Unlock } from '@tiletrigger/shared';
import { reduceFlashing } from './reduceFlashing.ts';
import { unlockPicture, type PortraitOf } from './unlockPicture.ts';
import { VotePad } from './votePad.ts';
import type { CardResult } from './afterMatch.ts';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pctOf = (l: LevelInfo) => (l.need ? Math.min(100, (l.into / l.need) * 100) : 100);
const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** What a new unlock is called on its card ("New character"). */
const UNLOCK_NOUN: Record<string, string> = { character: 'character', weapon: 'weapon', map: 'map', mode: 'mode', tileset: 'Style Pack' };

/** At most this many unlock cards on the row (a big level jump): the rest as "+N more" (each in its picker, open). */
export const MAX_CARDS = 6;
/** At most this many small pictures on the "Next" line. */
const NEXT_PICS = 4;

/** An unlock's card: its picture, "New weapon" and its name (a Story win's: the look the Story list promised). */
function unlockCard(u: Unlock, portraitOf?: PortraitOf): HTMLElement {
  const as = unlockShown(u);
  const card = document.createElement('div');
  card.className = `mp-unlock ${u.kind}`;
  card.dataset.key = `${u.kind}:${u.id}`;
  const small = document.createElement('small');
  small.textContent = `New ${UNLOCK_NOUN[u.kind]}`;
  const name = document.createElement('b');
  name.textContent = as.name;
  card.append(unlockPicture(u.kind, as.id, portraitOf), small, name);
  return card;
}

/** The card's first line: how the match ended, and the score as the scoreboard has it (game/afterMatch.ts cardResult). */
function resultLine(r: CardResult): HTMLElement {
  const line = document.createElement('div');
  line.className = `mp-result ${r.kind}`;
  const title = document.createElement('h2');
  title.textContent = r.title;
  const score = document.createElement('div');
  score.className = 'mp-score';
  for (const s of r.score) {
    const one = document.createElement('span');
    const n = document.createElement('b');
    n.textContent = String(s.n);
    n.style.color = s.color;
    one.append(s.name, ' ', n);
    score.append(one);
  }
  line.append(title, score);
  return line;
}

/** A choice on the card's foot (P5): Play again · Next map · Edit a copy in MapMaker · Menu, or Ready / Vote online. */
export interface AfterAction {
  id: string;
  label: string;
  title?: string;
  primary?: boolean;
  act: () => void;
}

/** How long the bar takes to fill (ms), and the pause at a level-up before it fills on. */
export const FILL_MS = 1200;
const LEVEL_PAUSE_MS = 500;

/**
 * The post-match screen (owner, 2026-11-28; shared net/progression.ts): after the scoreboard, in the intermission, the
 * match's XP line by line, your level's bar filling to where the match took it, a level-up, the match's numbers and
 * the "Unlocked" row (a card for each reward the match unlocked: net/unlocks.ts). Nothing of it shows during play.
 *
 * A level-up is a calm glow: the panel's edge warms to gold over most of a second, once (with Reduce flashing on, over
 * longer and dimmer); nothing blinks, nothing covers the screen.
 */
export class ProgressScreen {
  readonly el: HTMLElement;
  private timers: number[] = [];
  private shownFor: MatchProgress | null = null;
  /** The choices drawn on the foot (their ids and labels), redrawn only when they change. */
  private actionsKey = '';
  private actions: readonly AfterAction[] = [];
  /** A controller over the choices: d-pad left / right or the left stick move along them, A picks (as over the vote). */
  private readonly pad = new VotePad();

  constructor(
    host: HTMLElement,
    /** A character's portrait (the session's: shipped, else drawn live), for the unlock cards. */
    private readonly portraitOf?: PortraitOf,
  ) {
    this.el = document.createElement('div');
    this.el.id = 'match-progress';
    this.el.hidden = true;
    host.append(this.el);
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  /**
   * Show a match's progress (again, if hidden for the Tab board: the bar stays where it got to), with its choices.
   * `result`: how the match ended, for the card's first line (asked once, as the card is drawn; null: none).
   */
  show(p: MatchProgress, actions: readonly AfterAction[] = [], result: () => CardResult | null = () => null): void {
    const first = this.el.hidden;
    this.el.hidden = false;
    this.el.parentElement?.classList.add('progress-on');
    if (this.shownFor === p) {
      this.markResult();
      this.drawActions(actions, first);
      this.pollPad();
      return;
    }
    this.shownFor = p;
    this.clearTimers();
    const ups = p.after.level - p.before.level;
    const s = p.stats;
    const stat = (label: string, v: string) => `<div><b>${escapeHtml(v)}</b><span>${label}</span></div>`;
    this.el.classList.remove('level-up', 'calm');
    this.el.dataset.done = '';
    // The order (owner, 2026-12-13: unlocks "more up front but remain integrated"): the XP, the level bar, what the
    // match unlocked (large cards with pictures) and what comes next, then the match's numbers and the choices.
    this.el.innerHTML = `<div class="mp-head"><h3>Match XP</h3><b class="mp-gain">+${p.xp} XP</b></div>
<div class="mp-lines">${p.lines.map((l) => `<span class="mp-line ${l.id}">${escapeHtml(l.label)} <b>+${l.xp}</b></span>`).join('')}</div>
<div class="mp-level"><b class="mp-lvl">Level ${p.before.level}</b><div class="mp-bar" role="progressbar" aria-label="Level progress"><i class="mp-fill"></i></div><span class="mp-num"></span></div>
<div class="mp-up" aria-live="polite"></div>
<div class="mp-unlocks${p.unlocked.length ? ' some' : ''}"><h4>Unlocked</h4><div class="mp-cards"></div></div>
<div class="mp-next" hidden></div>
<div class="mp-stats">${[
      stat('Kills', String(s.kills)),
      stat('Deaths', String(s.deaths)),
      stat('Assists', String(s.assists)),
      stat('Accuracy', s.accuracy === null ? '–' : `${s.accuracy}%`),
      stat('Headshots', String(s.headshots)),
      stat('Best streak', String(s.bestStreak)),
      ...(s.waves !== undefined ? [stat('Waves survived', String(s.waves))] : []),
      stat('Time', time(s.seconds)),
    ].join('')}</div>
<div class="mp-actions" role="group" aria-label="After the match"></div>`;
    const how = result();
    if (how) this.el.prepend(resultLine(how));
    this.markResult();
    const cardsBox = this.el.querySelector<HTMLElement>('.mp-cards')!;
    if (p.unlocked.length) {
      cardsBox.append(...p.unlocked.slice(0, MAX_CARDS).map((u) => unlockCard(u, this.portraitOf)));
      const more = p.unlocked.length - MAX_CARDS;
      if (more > 0) {
        const m = document.createElement('div');
        m.className = 'mp-unlock mp-more';
        m.title = p.unlocked.slice(MAX_CARDS).map((u) => unlockShown(u).name).join(', ');
        m.innerHTML = `<b>+${more}</b><small>more, in their pickers</small>`;
        cardsBox.append(m);
      }
    } else cardsBox.innerHTML = '<span class="mp-none">Nothing new this match</span>';
    this.drawNext(p);
    this.actionsKey = '';
    this.drawActions(actions, true);
    const fill = this.el.querySelector<HTMLElement>('.mp-fill')!;
    const num = this.el.querySelector<HTMLElement>('.mp-num')!;
    const lvl = this.el.querySelector<HTMLElement>('.mp-lvl')!;
    const bar = this.el.querySelector<HTMLElement>('.mp-bar')!;
    const setBar = (pct: number, ms: number) => {
      fill.style.transition = ms ? `width ${ms}ms ease-out` : 'none';
      fill.style.width = `${pct}%`;
      bar.setAttribute('aria-valuenow', String(Math.round(pct)));
    };
    const label = (l: LevelInfo) => (num.textContent = l.need ? `${l.into} / ${l.need} XP` : `${l.xp} XP`);
    setBar(pctOf(p.before), 0);
    label(p.before);
    // The unlocks come in one by one, each easing in (Reduce flashing: slower and further apart), as the level-up
    // lands (no level-up: as the bar starts to fill), so they are on screen early; the screen is done once the bar and
    // the cards are.
    const later = (ms: number, f: () => void) => this.timers.push(window.setTimeout(f, ms));
    let barDone = false;
    let cardsDone = false;
    const finish = () => barDone && cardsDone && (this.el.dataset.done = '1');
    const reveal = () => {
      const cards = [...this.el.querySelectorAll<HTMLElement>('.mp-unlock, .mp-next')];
      const calm = reduceFlashing();
      if (calm) this.el.classList.add('calm-cards');
      const gap = calm ? 600 : 350;
      cards.forEach((c, i) => later(i * gap, () => c.classList.add('shown')));
      later(cards.length ? (cards.length - 1) * gap + (calm ? 1200 : 600) : 0, () => ((cardsDone = true), finish()));
    };
    const done = () => ((barDone = true), finish());
    // Next frame, so the starting width is drawn before it fills.
    later(50, () => {
      if (!ups) {
        setBar(pctOf(p.after), FILL_MS);
        label(p.after);
        reveal();
        later(FILL_MS, done);
        return;
      }
      // Up to the end of the old level, then the new level from empty to where the match left it.
      setBar(100, FILL_MS * 0.6);
      later(FILL_MS * 0.6, () => {
        lvl.textContent = `Level ${p.after.level}`;
        this.el.classList.add('level-up', ...(reduceFlashing() ? ['calm'] : []));
        this.el.querySelector('.mp-up')!.textContent = ups > 1 ? `Level up ×${ups}: level ${p.after.level}` : `Level up: level ${p.after.level}`;
        setBar(0, 0);
        label(p.after);
        reveal();
        later(LEVEL_PAUSE_MS, () => {
          setBar(pctOf(p.after), FILL_MS * 0.6);
          later(FILL_MS * 0.6, done);
        });
      });
    });
  }

  /**
   * "Next": the nearest goals across the ways to earn (owner, 2026-12-13): the next level with rewards and the XP still to
   * go, and the challenges or milestones nearest done with their count; a small picture of each reward (a few).
   */
  private drawNext(p: MatchProgress): void {
    const box = this.el.querySelector<HTMLElement>('.mp-next')!;
    const n = p.next;
    if (!n) return;
    const rows: { head: string; what: string; unlocks: readonly Unlock[]; left: string; kind: string }[] = [];
    if (n.level?.unlocks.length) rows.push({ head: 'Next', what: `Level ${n.level.level}`, unlocks: n.level.unlocks, left: `${n.level.xp.toLocaleString('en')} XP to go`, kind: 'level' });
    for (const c of n.challenges) rows.push({ head: 'Goal', what: c.label, unlocks: c.unlocks, left: `${c.count.toLocaleString('en')} / ${c.goal.toLocaleString('en')}`, kind: 'challenge' });
    if (!rows.length) return;
    box.hidden = false;
    for (const r of rows) {
      const row = document.createElement('div');
      row.className = `mp-next-row ${r.kind}`;
      const head = document.createElement('span');
      head.className = 'mp-next-head';
      const small = document.createElement('small');
      small.textContent = r.head;
      const b = document.createElement('b');
      b.textContent = r.what;
      head.append(small, ' ', b);
      const pics = document.createElement('span');
      pics.className = 'mp-next-pics';
      for (const u of r.unlocks.slice(0, NEXT_PICS)) {
        const item = document.createElement('span');
        item.className = 'mp-next-item';
        item.title = `${u.name} (${UNLOCK_NOUN[u.kind]})`;
        const nm = document.createElement('span');
        nm.textContent = u.name;
        item.append(unlockPicture(u.kind, u.id, this.portraitOf), nm);
        pics.append(item);
      }
      if (r.unlocks.length > NEXT_PICS) {
        const more = document.createElement('span');
        more.className = 'mp-next-more';
        more.textContent = `+${r.unlocks.length - NEXT_PICS}`;
        pics.append(more);
      }
      const togo = document.createElement('span');
      togo.className = 'mp-next-xp';
      togo.textContent = r.left;
      row.append(head, pics, togo);
      box.append(row);
    }
  }

  /** The foot's choices: drawn when they change; `focus`: the first (main) one takes the keyboard as the card shows. */
  private drawActions(actions: readonly AfterAction[], focus: boolean): void {
    this.actions = actions;
    const key = actions.map((a) => `${a.id}:${a.label}:${a.title ?? ''}`).join('|');
    const box = this.el.querySelector<HTMLElement>('.mp-actions');
    if (!box) return;
    if (key !== this.actionsKey) {
      this.actionsKey = key;
      box.replaceChildren(
        ...actions.map((a) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.id = a.id;
          b.textContent = a.label;
          if (a.title) b.title = a.title;
          if (a.primary) b.className = 'primary';
          // (Looked up by id at the click: the session's latest copy of what it does.)
          b.addEventListener('click', () => this.actions.find((x) => x.id === a.id)?.act());
          return b;
        }),
      );
    }
    box.hidden = !actions.length;
    if (focus) {
      this.pad.cursor = 0;
      // (A button already held as the card comes up, a jump or a shot, doesn't pick: the pad's state now is the start.)
      const pads = typeof navigator !== 'undefined' ? [...(navigator.getGamepads?.() ?? [])] : [];
      this.pad.poll(pads.find((g) => g?.connected && g.mapping === 'standard') ?? undefined, 0);
      box.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    }
  }

  /** Once a frame while shown: a controller's move puts the keyboard focus (and its ring) on the next choice; A picks it. */
  private pollPad(): void {
    const pads = typeof navigator !== 'undefined' ? [...(navigator.getGamepads?.() ?? [])] : [];
    const pad = pads.find((g) => g?.connected && g.mapping === 'standard') ?? undefined;
    const buttons = [...this.el.querySelectorAll<HTMLButtonElement>('.mp-actions button')];
    const r = this.pad.poll(pad, buttons.length);
    if (r.moved) buttons[this.pad.cursor]?.focus({ preventScroll: true });
    if (r.cast !== null) buttons[r.cast]?.click();
  }

  /** The card says how the match ended: the score at the top steps aside (style.css, #hud.result-on). */
  private markResult(): void {
    this.el.parentElement?.classList.toggle('result-on', !!this.el.querySelector('.mp-result'));
  }

  /** Hide it (the Tab board, or the intermission over). `forget`: the match is over, so the next show starts afresh. */
  hide(forget = false): void {
    this.el.hidden = true;
    this.el.parentElement?.classList.remove('progress-on', 'result-on');
    if (forget) {
      this.clearTimers();
      this.shownFor = null;
    }
  }

  dispose(): void {
    this.clearTimers();
    this.el.parentElement?.classList.remove('progress-on', 'result-on');
    this.el.remove();
  }

  private clearTimers(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }
}
