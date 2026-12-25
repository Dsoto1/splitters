import type { SetupParts } from '../frontEnd.ts';
import { el } from '../setupControls.ts';
import { asField, asLink, asNote, asStep, row, sign } from './parts.ts';

/**
 * Who is on which team, as the design's roster cards: the side's colour, its name, its bots and you. Bots & AI shows them;
 * on Match setup a press opens one, under them, to change it: name, colour, emblem, size, whose side you are on. What each
 * control does is the team editor's (setupControls.ts teamPieces), which the pause menu and MapMaker lay out their own way.
 */

type Teams = NonNullable<SetupParts['teams']>;

/** Which team's card is open on Match setup; kept over redraws, shut for another map. */
export interface OpenCard {
  team: number | null;
}

const bar = (color: string): HTMLElement => {
  const i = el('i');
  i.style.background = color;
  return i;
};
/**
 * "3 bots + you"; with `others` at this screen on it, "2 bots + you + 1" or "3 bots + 1 player", and with no bot "you + 3".
 * Counted, not named: a guest's name (16 letters) left the team's own no room; the lines under Split screen name them.
 */
export const who = (size: number, you: boolean, others = 0): string => {
  const bots = Math.max(0, size - (you ? 1 : 0) - others);
  const people = you ? `you${others ? ` + ${others}` : ''}` : others ? `${others} player${others === 1 ? '' : 's'}` : '';
  if (!bots && others) return people;
  return `${bots} bot${bots === 1 ? '' : 's'}${people ? ` + ${people}` : ''}`;
};

/** The sides, to read (Bots & AI). */
export function roster(teams: Teams): HTMLElement {
  return el('div', { class: 'd-teams' }, ...teams.sides.map((t) => el('p', { class: 'd-team' }, bar(t.color), el('b', { textContent: t.name, title: t.name }), el('span', { textContent: who(t.size, t.you, t.others) }))));
}

/** The sides, each to open and change (Match setup); `full`: no more players fit in all. */
export function rosterEditor(teams: Teams, open: OpenCard, full: boolean): HTMLElement {
  const box = el('div', { class: 'd-roster', id: 'arcade-team-cards' });
  const p = teams.pieces();
  if (open.team !== null && open.team >= teams.sides.length) open.team = null;
  // (Laid out again as a card opens or shuts; a change to a team redraws the whole tab.)
  const draw = () => {
    const cards = teams.sides.map((t, i) => {
      const emblem = p.teams[i]!.emblem;
      const b = el('button', { type: 'button', class: `d-team${open.team === i ? ' on' : ''}`, id: `arcade-team-card-${i}`, title: `${t.name}: name, colour, emblem${teams.even ? '' : ', size'}` }, bar(t.color), ...(emblem ? [emblem] : []), el('b', { textContent: t.name }), el('span', { textContent: who(t.size, t.you, t.others) }), sign('down'));
      b.dataset.team = String(i);
      b.setAttribute('aria-expanded', String(open.team === i));
      b.setAttribute('aria-controls', 'arcade-team-edit');
      b.addEventListener('click', () => {
        open.team = open.team === i ? null : i;
        // (A colour picker left open shuts with its card.)
        for (const d of box.querySelectorAll('details')) d.open = false;
        draw();
        document.getElementById(b.id)?.focus({ preventScroll: true });
      });
      return b;
    });
    const swap = p.swap && asLink(p.swap, 'swap');
    if (swap && !swap.textContent) swap.append('Switch sides');
    const links = [...(swap ? [swap] : []), ...(p.randomAll ? [asLink(p.randomAll, 'dice')] : [])];
    box.replaceChildren(
      el('div', { class: 'd-teams' }, ...cards),
      ...(open.team === null ? [] : [card(teams, p, open.team, full)]),
      el('div', { class: 'd-links' }, ...links),
      ...(p.clashing ? [asNote(p.clashing)] : []),
    );
  };
  draw();
  return box;
}

/** An open card: its team's name, colour, size (while the teams needn't be even) and, on another side than yours, a way over. */
function card(teams: Teams, p: ReturnType<Teams['pieces']>, i: number, full: boolean): HTMLElement {
  const t = p.teams[i]!;
  if (t.dice) {
    // (Random: another of the game's team identities. The design's sign for it.)
    t.dice.className = 'd-icon';
    t.dice.replaceChildren(sign('dice'));
  }
  const edit = el('div', { class: 'd-edit', id: 'arcade-team-edit', role: 'group' }, row('Name', el('div', { class: 'd-line' }, asField(t.name), ...(t.dice ? [t.dice] : []))), colour(t.swatch), ...(teams.even ? [] : [row('Players', asStep(t.size, full))]));
  edit.setAttribute('aria-label', teams.sides[i]!.name);
  if (t.join) {
    t.join.className = 'd-chip';
    t.join.id = `arcade-team-join-${i}`;
    t.join.textContent = 'Play on this team';
    edit.append(el('div', { class: 'd-links' }, t.join));
  }
  return edit;
}

/** The colour: a swatch at the line's end; opened, the picker under the whole line. */
function colour(swatch: HTMLDetailsElement): HTMLElement {
  swatch.className = 'd-colour';
  // (Its steppers are made as it opens, after the picker's own listener; then it is as high as it stays, and brought into view whole.)
  const dress = () => {
    for (const s of swatch.querySelectorAll<HTMLElement>('.stepper')) asStep(s);
  };
  dress();
  swatch.addEventListener('toggle', () => {
    dress();
    if (swatch.open) swatch.querySelector('.colour-pick')?.scrollIntoView({ block: 'nearest' });
  });
  return el('div', { class: 'd-row r-colour' }, el('span', { class: 'd-label', textContent: 'Colour' }), swatch);
}
