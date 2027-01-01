import { pictureAfter } from '../frontend/mapThumbs.ts';
import { seatPad } from '../seatPad.ts';
import { VotePad } from './votePad.ts';
import { inputMode } from '../inputMode.ts';
import { MODE_LABELS, VOTE_RESULT_SECONDS, type VoteState } from '@tiletrigger/shared';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Between matches: the vote on the next map, under the end-of-match scoreboard (sim/mapVote.ts). Two or three map
 * cards (picture, name, mode, votes), the seconds left, your vote lit. Keys 1-3 (or a click, or a tap) vote; you
 * can change your mind until it closes.
 * A controller: d-pad left and right or the left stick move a highlight across the cards, A votes for it (the game's own
 * pad input is idle while the mouse is free over the vote). Then the winner, and "Loading in 3 s". Nothing flashes: the cards light up.
 */
export class MapVoteHud {
  readonly panel: HTMLElement;
  private state: VoteState | null = null;
  /** Your vote, as you cast it (the host's count follows a moment later). */
  private mine: number | null = null;
  /** The card a controller has lit (A votes it). */
  private readonly pad = new VotePad();
  private raf = 0;
  private drawnMode = inputMode();
  private readonly onKey = (e: KeyboardEvent) => {
    if (!this.open || this.state?.w !== undefined || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1];
    if (!n) return;
    const i = Number(n) - 1;
    if (i >= (this.state?.o.length ?? 0)) return;
    // The number keys pick weapons in play: during the vote they vote (and nothing else).
    e.preventDefault();
    e.stopImmediatePropagation();
    this.cast(i);
  };

  constructor(
    private readonly vote: (i: number) => void,
    /** A map's picture (its own, else the shipped one), by suite ID; null: none. */
    private readonly picture: (id: string) => string | null = () => null,
  ) {
    const host = document.getElementById('hud') ?? document.body;
    this.panel = document.createElement('div');
    this.panel.id = 'map-vote';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'group');
    this.panel.setAttribute('aria-label', 'Vote for the next map');
    host.append(this.panel);
    // Capture: ahead of the game's own number keys (weapon slots).
    window.addEventListener('keydown', this.onKey, { capture: true });
    window.addEventListener('resize', this.layout);
    if (typeof requestAnimationFrame === 'function') {
      const loop = () => {
        this.pollPad();
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }
    this.panel.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-i]');
      if (b && !b.disabled) this.cast(Number(b.dataset.i));
    });
  }

  get open(): boolean {
    return !!this.state && !this.panel.hidden;
  }

  /** Seconds until the vote on the screen closes, as the host last said (0 once it has; null: there is none). */
  get left(): number | null {
    return this.open ? this.state!.left : null;
  }

  /** The vote as the host sends it (null: over). */
  update(v: VoteState | null): void {
    const fresh = !!v && (!this.state || this.state.o.map((o) => o.map).join() !== v.o.map((o) => o.map).join());
    if (fresh || !v) this.mine = null;
    this.state = v;
    this.render();
  }

  /** The leading map now (the winner once closed), for the scoreboard's "Next map" line. */
  leader(): { map: string; mode: VoteState['o'][number]['mode'] } | null {
    const s = this.state;
    if (!s) return null;
    const i = s.w ?? s.n.reduce((best, n, k) => (n > (s.n[best] ?? 0) ? k : best), 0);
    const o = s.o[i];
    return o ? { map: o.name, mode: o.mode } : null;
  }

  /** A controller while the vote is up (once a frame): left / right and the stick move the highlight, A votes. */
  pollPad(): void {
    const pad = seatPad();
    const mode = inputMode();
    if (mode !== this.drawnMode) {
      this.drawnMode = mode;
      this.render();
    }
    const s = this.state;
    const live = !!s && this.open && s.w === undefined;
    const r = this.pad.poll(live ? (pad ?? undefined) : undefined, s?.o.length ?? 0);
    if (r.moved) this.render();
    if (r.cast !== null) this.cast(r.cast);
  }

  private cast(i: number): void {
    if (!this.state || this.state.w !== undefined) return;
    this.mine = i;
    this.vote(i);
    this.render();
  }

  /** The ballot drawn for (its maps): the cards are built once and updated in place, so a tap never lands on a card being replaced. */
  private built = '';

  private render(): void {
    const s = this.state;
    this.panel.hidden = !s;
    document.getElementById('hud')?.classList.toggle('vote-on', !!s);
    if (!s) {
      this.built = '';
      return void this.panel.replaceChildren();
    }
    const key = s.o.map((o) => `${o.map}:${o.mode}`).join();
    if (key !== this.built) {
      this.built = key;
      const cards = s.o
        .map((o, i) => {
          const pic = this.picture(o.map);
          return `<button type="button" class="mv-card" data-i="${i}" data-map="${escapeHtml(o.map)}">`
            + `<span class="mv-pic"${pic ? ` style="background-image:url('${encodeURI(pic)}')"` : ''}><kbd>${i + 1}</kbd></span>`
            + `<span class="mv-name">${escapeHtml(o.name)}</span><span class="mv-mode">${escapeHtml(MODE_LABELS[o.mode] ?? o.mode)}</span>`
            + `<span class="mv-votes"><i></i><b></b><span></span></span>`
            + `</button>`;
        })
        .join('');
      this.panel.innerHTML = `<div class="mv-head"><h3></h3><span class="mv-left" aria-live="polite"></span></div><div class="mv-cards">${cards}</div><p class="mv-hint"></p>`;
      // (A picture that doesn't come: the map's automatic one.)
      this.panel.querySelectorAll<HTMLElement>('.mv-pic').forEach((el, i) => {
        const src = this.picture(s.o[i]!.map);
        const next = src && pictureAfter(src);
        if (next) Object.assign(new Image(), { onerror: () => (el.style.backgroundImage = `url('${next}')`), src });
      });
    }
    const done = s.w !== undefined;
    const total = s.n.reduce((a, b) => a + b, 0);
    const set = (el: Element | null, text: string) => {
      if (el && el.textContent !== text) el.textContent = text;
    };
    const h3 = this.panel.querySelector('h3')!;
    const title = done ? `Next map: ${s.o[s.w!]?.name ?? ''}` : 'Vote for the next map';
    if (h3.dataset.t !== title) {
      h3.dataset.t = title;
      h3.innerHTML = done ? `Next map: <b>${escapeHtml(s.o[s.w!]?.name ?? '')}</b>` : 'Vote for the next map';
    }
    set(this.panel.querySelector('.mv-left'), done ? `${s.by === 'host' ? 'Tie: the host decided · ' : s.by === 'order' ? 'Tie · ' : s.by === 'none' ? 'No votes · ' : ''}Loading in ${VOTE_RESULT_SECONDS} s` : `${s.left} s`);
    this.panel.querySelectorAll<HTMLButtonElement>('.mv-card').forEach((b, i) => {
      b.classList.toggle('mine', this.mine === i);
      b.classList.toggle('cursor', inputMode() === 'pad' && this.pad.cursor === i && !done);
      b.classList.toggle('won', done && s.w === i);
      b.classList.toggle('lost', done && s.w !== i);
      b.disabled = done;
      b.setAttribute('aria-pressed', String(this.mine === i));
      const n = s.n[i] ?? 0;
      (b.querySelector('.mv-votes i') as HTMLElement).style.width = `${total ? Math.round((n / total) * 100) : 0}%`;
      set(b.querySelector('.mv-votes b'), String(n));
      set(b.querySelector('.mv-votes span'), n === 1 ? 'vote' : 'votes');
    });
    const hint = this.panel.querySelector<HTMLElement>('.mv-hint')!;
    hint.hidden = done;
    set(hint, inputMode() === 'pad' ? (this.mine === null ? '◀ ▶ choose · A vote' : 'Voted: ◀ ▶ choose · A to change it') : this.mine === null ? `Press 1-${s.o.length}, click or tap a map` : 'Voted: change it any time until the vote closes');
    this.panel.classList.toggle('closed', done);
    this.layout();
  }

  /**
   * The scoreboard, the awards and the post-match card make room above the cards (style.css `vote-on`): measured as the
   * vote changes and as the window does (a phone turned: the old height left the card over the vote for up to a second).
   */
  private readonly layout = (): void => {
    const hud = document.getElementById('hud');
    if (!hud || !this.open) return;
    hud.style.setProperty('--vote-h', `${this.panel.offsetHeight + 16}px`);
    const aw = document.getElementById('match-awards');
    hud.style.setProperty('--awards-h', aw && !aw.hidden && aw.offsetHeight ? `${aw.offsetHeight + 8}px` : '0px');
  };

  /** For tests: what the panel shows. */
  debug(): { open: boolean; maps: string[]; votes: number[]; left: number; mine: number | null; winner: string | null } {
    const s = this.state;
    return { open: this.open, maps: s?.o.map((o) => o.map) ?? [], votes: s?.n ?? [], left: s?.left ?? 0, mine: this.mine, winner: s && s.w !== undefined ? (s.o[s.w]?.map ?? null) : null };
  }

  dispose(): void {
    if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKey, { capture: true });
    window.removeEventListener('resize', this.layout);
    document.getElementById('hud')?.classList.remove('vote-on');
    this.panel.remove();
  }
}
