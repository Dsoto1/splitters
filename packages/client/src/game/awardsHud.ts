import { awardText, type GameEvent, type MatchAward, type MatchPhase } from '@tiletrigger/shared';
import { setHidden } from './domWrites.ts';
import type { Hud } from './hud.ts';
import { awardTag, awardWho } from './awardWho.ts';
import { shippedPortrait, type PortraitOf } from './unlockPicture.ts';

/**
 * The end-of-match awards on the scoreboard (sim/awards.ts: Most Accurate, Longest Streak, Nemesis, Most Revenge Kills,
 * and Roulette's own in Roulette), every mode; and the revenge and nemesis callouts for the players they're about.
 * Fireteams (Part 3): Best Squad, and your squad's MVP (the best squad's when you're in none); every squad's MVP is
 * on its line of the scoreboard (game/squadBoard.ts).
 * Each award shows its winner's character portrait beside the name, and who won it (owner, 2026-12-13; awardWho.ts):
 * you bright green with a "You" tag (split screen: each screen's player, "You · P2"), other people a darker green with
 * a "Human" tag, bots plain. Nothing flashes: the panel and the lines just appear.
 */
export class AwardsHud {
  private readonly panel: HTMLElement;
  private aw: MatchAward[] = [];

  constructor(
    private readonly hud: Hud,
    private readonly slot: () => number,
    /** Fireteams: the id of your squad, or null. */
    private readonly squad: () => number | null = () => null,
    /** The players on this screen (split screen: every seat's slot, the first player's first); default: `slot` alone. */
    private readonly localSlots: () => readonly number[] = () => [slot()],
    /** A character's portrait (the session's: shipped, else drawn live). */
    private readonly portraitOf?: PortraitOf,
  ) {
    const host = document.getElementById('hud') ?? document.body;
    this.panel = document.createElement('div');
    this.panel.id = 'match-awards';
    this.panel.hidden = true;
    host.append(this.panel);
    window.addEventListener('resize', this.measure);
  }

  /** The room the board leaves for the panel, as it opens or closes and as the window changes size. */
  private readonly measure = (): void => this.panel.parentElement?.style.setProperty('--awards-h', this.panel.hidden ? '0px' : `${this.panel.offsetHeight + 8}px`);

  dispose(): void {
    window.removeEventListener('resize', this.measure);
    this.panel.parentElement?.classList.remove('awards-on');
    this.panel.remove();
  }

  event(ev: GameEvent): void {
    if (ev.e === 'awards') {
      this.aw = ev.aw;
      this.hud.setSquadAwards(ev.aw);
    }
    else if (ev.e === 'callout') {
      const me = this.slot();
      const them = (s: number) => this.hud.name(s);
      if (ev.a === 'revenge') {
        if (ev.s === me) this.hud.showMessage(`Revenge on ${them(ev.t)}!`, 2);
        else if (ev.t === me) this.hud.showMessage(`${them(ev.s)} got their revenge`, 2);
      } else if (ev.s === me) this.hud.showMessage(`You're ${them(ev.t)}'s nemesis: ${ev.n ?? 3} in a row`, 2.5);
      else if (ev.t === me) this.hud.showMessage(`${them(ev.s)} is your nemesis: ${ev.n ?? 3} in a row`, 2.5);
    }
  }

  /** The awards while the scoreboard is up (intermission); cleared once the next round is under way. */
  phase(phase: MatchPhase): void {
    const show = phase === 'intermission' && this.aw.length > 0;
    if (show && this.panel.hidden) {
      const local = this.localSlots();
      const title = document.createElement('h3');
      title.textContent = 'Awards';
      this.panel.replaceChildren(
        title,
        ...this.shown().map((a) => {
          const t = awardText(a, (s) => this.hud.name(s));
          if (a[0] === 'squadmvp' && a[3] === this.squad()) t.title = "Your Squad's MVP";
          const who = awardWho(a[1], local, (s) => this.hud.rosterOf(s));
          const tag = awardTag(who, a[1], local);
          const card = document.createElement('div');
          card.className = `award ${a[0]} who-${who}`;
          card.dataset.slot = String(a[1]);
          // The winner's look (Unluckiest Roll: the look they rolled).
          const look = a[0] === 'unlucky' ? String(a[3]) : this.hud.rosterOf(a[1])?.look;
          card.append(this.face(look), textBox(t.title, t.line, tag, who));
          return card;
        }),
      );
    }
    setHidden(this.panel, !show);
    // The board moves up above the panel (style.css `awards-on`), so the panel never covers its rows or your profile card.
    const hud = this.panel.parentElement;
    if (hud && hud.classList.contains('awards-on') !== show) {
      hud.classList.toggle('awards-on', show);
      this.measure();
    }
    if (phase !== 'intermission' && phase !== 'playing') {
      if (this.aw.length) this.hud.setSquadAwards([]);
      this.aw = [];
    }
  }

  /** A winner's portrait (an empty frame until it loads, or for a look with none). */
  private face(look: string | undefined): HTMLElement {
    const box = document.createElement('span');
    box.className = 'aw-face';
    box.setAttribute('aria-hidden', 'true');
    if (!look) return box;
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.addEventListener('error', () => img.remove(), { once: true });
    const shipped = shippedPortrait(look);
    if (shipped) img.src = shipped;
    else if (this.portraitOf) void this.portraitOf(look).then((src) => (img.src = src), () => img.remove());
    else return box;
    box.append(img);
    return box;
  }

  /** The awards on the panel: the match's, Best Squad, and one Squad MVP (yours, else the best squad's). */
  private shown(): MatchAward[] {
    const mine = this.squad();
    const best = this.aw.find((a) => a[0] === 'bestsquad')?.[3];
    const mvp = this.aw.find((a) => a[0] === 'squadmvp' && a[3] === mine) ?? this.aw.find((a) => a[0] === 'squadmvp' && a[3] === best);
    return this.aw.filter((a) => a[0] !== 'squadmvp' || a === mvp);
  }

  /** For tests: the awards last given, and who each one shown went to. */
  debug(): { awards: number; kinds: string[]; shown: string[]; who: string[] } {
    const local = this.localSlots();
    return { awards: this.aw.length, kinds: this.aw.map((a) => a[0]), shown: this.shown().map((a) => a[0]), who: this.shown().map((a) => awardWho(a[1], local, (s) => this.hud.rosterOf(s))) };
  }

  /** Tests and the flashing flow's picture: show these awards as the scoreboard would. */
  show(aw: MatchAward[]): void {
    this.aw = aw;
    this.hud.setSquadAwards(aw);
    this.panel.hidden = true;
    this.phase('intermission');
  }
}

/** An award's words: its title, the line (with the winner's name), and the "You" / "Human" tag. */
function textBox(title: string, line: string, tag: string | null, who: string): HTMLElement {
  const box = document.createElement('span');
  box.className = 'aw-text';
  const b = document.createElement('b');
  b.textContent = title;
  const l = document.createElement('span');
  l.className = 'aw-line';
  l.textContent = line;
  box.append(b, l);
  if (tag) {
    const i = document.createElement('i');
    i.className = `aw-tag ${who}`;
    i.textContent = tag;
    l.prepend(i, ' ');
  }
  return box;
}
