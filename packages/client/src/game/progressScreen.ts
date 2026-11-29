import type { LevelInfo, MatchProgress } from '@tiletrigger/shared';
import { reduceFlashing } from './reduceFlashing.ts';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pctOf = (l: LevelInfo) => (l.need ? Math.min(100, (l.into / l.need) * 100) : 100);
const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** What a new unlock is called on its card ("New character"). */
const UNLOCK_NOUN: Record<string, string> = { character: 'character', weapon: 'weapon', map: 'map', mode: 'mode', tileset: 'tileset' };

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

  constructor(host: HTMLElement) {
    this.el = document.createElement('div');
    this.el.id = 'match-progress';
    this.el.hidden = true;
    host.append(this.el);
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  /** Show a match's progress (again, if hidden for the Tab board: the bar stays where it got to). */
  show(p: MatchProgress): void {
    this.el.hidden = false;
    this.el.parentElement?.classList.add('progress-on');
    if (this.shownFor === p) return;
    this.shownFor = p;
    this.clearTimers();
    const ups = p.after.level - p.before.level;
    const s = p.stats;
    const stat = (label: string, v: string) => `<div><b>${escapeHtml(v)}</b><span>${label}</span></div>`;
    this.el.classList.remove('level-up', 'calm');
    this.el.dataset.done = '';
    this.el.innerHTML = `<div class="mp-head"><h3>Match XP</h3><b class="mp-gain">+${p.xp} XP</b></div>
<div class="mp-lines">${p.lines.map((l) => `<span class="mp-line ${l.id}">${escapeHtml(l.label)} <b>+${l.xp}</b></span>`).join('')}</div>
<div class="mp-level"><b class="mp-lvl">Level ${p.before.level}</b><div class="mp-bar" role="progressbar" aria-label="Level progress"><i class="mp-fill"></i></div><span class="mp-num"></span></div>
<div class="mp-up" aria-live="polite"></div>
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
<div class="mp-unlocks"><h4>Unlocked</h4>${p.unlocked.length ? p.unlocked.map((u) => `<div class="mp-unlock ${u.kind}" data-key="${escapeHtml(`${u.kind}:${u.id}`)}"><small>New ${UNLOCK_NOUN[u.kind]}</small><b>${escapeHtml(u.name)}</b></div>`).join('') : '<span class="mp-none">Nothing new this match</span>'}</div>`;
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
    // Once the bar is done: the unlocks come in one by one, each easing in (Reduce flashing: slower), then it's done.
    const done = () => {
      const cards = [...this.el.querySelectorAll<HTMLElement>('.mp-unlock')];
      const calm = reduceFlashing();
      if (calm) this.el.classList.add('calm-cards');
      const gap = calm ? 600 : 350;
      cards.forEach((c, i) => later(i * gap, () => c.classList.add('shown')));
      later(cards.length ? (cards.length - 1) * gap + (calm ? 1200 : 600) : 0, () => (this.el.dataset.done = '1'));
    };
    const later = (ms: number, f: () => void) => this.timers.push(window.setTimeout(f, ms));
    // Next frame, so the starting width is drawn before it fills.
    later(50, () => {
      if (!ups) {
        setBar(pctOf(p.after), FILL_MS);
        label(p.after);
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
        later(LEVEL_PAUSE_MS, () => {
          setBar(pctOf(p.after), FILL_MS * 0.6);
          later(FILL_MS * 0.6, done);
        });
      });
    });
  }

  /** Hide it (the Tab board, or the intermission over). `forget`: the match is over, so the next show starts afresh. */
  hide(forget = false): void {
    this.el.hidden = true;
    this.el.parentElement?.classList.remove('progress-on');
    if (forget) {
      this.clearTimers();
      this.shownFor = null;
    }
  }

  dispose(): void {
    this.clearTimers();
    this.el.parentElement?.classList.remove('progress-on');
    this.el.remove();
  }

  private clearTimers(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }
}
