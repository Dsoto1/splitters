import type { WeaponDefinition } from '@tiletrigger/shared';
import { ATTACHMENT_SLOT_NAMES, ATTACHMENTS_PER_GUN, attachmentRoom, type AttachmentSlot } from '@tiletrigger/shared/attachments';
import { myOptics, setMyOptic, usedOf } from '../opticPrefs.ts';
import { sign } from './design/signs.ts';
import { lockedLine, pickLocks } from './gunItemLock.ts';
import { gunsmithPick, gunsmithSlots, type GunsmithSlot } from './gunsmithData.ts';
import './gunsmithPanel.css';

/**
 * The Gunsmith's picks (the player's menus P3, 2026-12-10: sights and attachments live in one place): a card per slot
 * of the gun (Sights, Muzzle, Underbarrel, Side rail, Magazine, Stock, Charm, Finish; gunsmithData.ts) and the slot's choices, kept for your
 * loadout (opticPrefs.ts). The Armory's Gunsmith draws it beside the turning gun; the pause menu's Loadout… draws the
 * same panel for the gun in your hands, so a pick there is the Armory's pick.
 */
/**
 * Whose picks the panel shows and changes: yours (opticPrefs.ts, the default), or a split-screen guest's (session.ts:
 * the pause menu's Loadout… opened by the player who paused), `whose` naming them in the note.
 */
export interface PickStore {
  picks(): Readonly<Record<string, string>>;
  /** Pick `kind` for `key` (a gun's sight, or `<gun>.<slot>`); null or `defaultKind`: none kept for it. */
  set(key: string, kind: string | null, defaultKind?: string): void;
  whose?: string;
}

const MINE: PickStore = { picks: () => myOptics(), set: (key, kind, defaultKind) => setMyOptic(key, kind, defaultKind) };

export interface GunsmithPicks {
  cards: HTMLElement;
  list: HTMLElement;
  note: HTMLElement;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) e.className = cls;
  Object.assign(e, rest);
  e.append(...children);
  return e;
};

/**
 * The slot cards, the open slot's choices and the note for `d`. `state.slot` is the open slot (kept by the caller
 * between redraws); `redraw(focus)` is called after a pick or a slot change, with what to focus once redrawn.
 */
export function gunsmithPicks(d: WeaponDefinition, state: { slot: GunsmithSlot['id'] | null }, redraw: (focus: { slot?: string; choice?: string }) => void, store: PickStore = MINE): GunsmithPicks {
  const kept = store.picks();
  const picks = usedOf(kept);
  const lockOf = pickLocks();
  const slots = gunsmithSlots(d);
  if (!state.slot || !slots.some((x) => x.id === state.slot && !x.later)) state.slot = slots.find((x) => !x.later)?.id ?? null;
  const cards = el('div', { class: 'gunsmith-slots', role: 'tablist' });
  for (const slot of slots) {
    const pick = gunsmithPick(d, slot, picks);
    const now = slot.choices.find((c) => c.id === pick);
    const card = el('button', { type: 'button', class: `gunsmith-slot${slot.id === state.slot ? ' on' : ''}${slot.later ? ' later' : ''}`, disabled: !!slot.later, title: slot.later ? `${slot.name}: coming later` : `${slot.name}: ${now?.name ?? 'none'}` }, el('span', { class: 'gunsmith-slot-name', textContent: slot.name }), el('b', { textContent: slot.later ? 'Coming later' : (now?.short ?? (now?.id ? now.name : 'None')) }));
    card.dataset.slot = slot.id;
    card.setAttribute('role', 'tab');
    card.setAttribute('aria-selected', String(slot.id === state.slot));
    card.addEventListener('click', () => {
      state.slot = slot.id;
      redraw({ slot: slot.id });
    });
    cards.append(card);
  }
  const slot = slots.find((x) => x.id === state.slot);
  const list = el('div', { class: 'gunsmith-choices', role: 'listbox' });
  const note = el('small', { class: 'hint gunsmith-hint', textContent: store.whose ? `Kept for ${store.whose}'s loadout: everyone sees them on their ${d.displayName}.` : `Kept for your loadout: everyone sees them on your ${d.displayName}. At most ${ATTACHMENTS_PER_GUN} attachments on a gun.` });
  // (What a press that fits nothing says is read out.)
  note.setAttribute('role', 'status');
  const refuse = (why: string) => {
    note.textContent = why;
    note.classList.add('warn');
  };
  if (slot) {
    const pick = gunsmithPick(d, slot, picks);
    for (const c of slot.choices) {
      const lock = lockOf(c.id);
      if (lock) {
        // Not earned yet: it stands in its place, in reach of the focus, and says what it asks. One picked before waits there (gunItemLock.ts).
        const waits = !!slot.key && kept[slot.key] === c.id;
        const b = el('button', { type: 'button', class: 'gunsmith-choice locked', title: `${c.name} ${lock.opens}` }, el('b', {}, sign('lock'), c.name), el('span', { textContent: c.effect }), el('span', { class: 'gunsmith-need', textContent: lockedLine(lock, waits) }));
        if (lock.far !== undefined) {
          const bar = el('i', { class: 'gunsmith-far' }, el('i'));
          (bar.firstChild as HTMLElement).style.width = `${Math.floor(lock.far * 100)}%`;
          b.append(bar);
        }
        b.dataset.choice = c.id;
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', 'false');
        b.setAttribute('aria-disabled', 'true');
        b.addEventListener('click', () => refuse(`${c.name} ${lock.opens}.${waits ? ' It is kept for you until then.' : ''}`));
        list.append(b);
        continue;
      }
      const b = el('button', { type: 'button', class: `gunsmith-choice${c.id === pick ? ' on' : ''}`, title: `${c.name}: ${c.effect}` }, el('b', { textContent: c.name }), el('span', { textContent: c.effect }));
      b.dataset.choice = c.id;
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', String(c.id === pick));
      b.addEventListener('click', () => {
        if (slot.id === 'sights') store.set(d.id, c.id, slot.choices[0]!.id);
        else {
          // At most a few attachments on a gun (content/attachments.json perGun): another is refused until one comes off. (A stock, a charm, a finish is none.)
          if (slot.id in ATTACHMENT_SLOT_NAMES && !attachmentRoom(d.id, slot.id as AttachmentSlot, c.id, picks)) return refuse(`At most ${ATTACHMENTS_PER_GUN} attachments on a gun: take one off first.`);
          store.set(slot.key!, c.id || null);
        }
        redraw({ choice: c.id });
      });
      list.append(b);
    }
  }
  return { cards, list, note };
}

/** Arrow keys / d-pad over a Gunsmith panel: left and right over the slots, up and down over a slot's choices. */
export function gunsmithMove(panel: HTMLElement, dx: number, dy: number): boolean {
  if (dx) {
    const cards = [...panel.querySelectorAll<HTMLButtonElement>('.gunsmith-slot:not([disabled])')];
    const i = cards.findIndex((c) => c.classList.contains('on'));
    cards[(i + dx + cards.length) % cards.length]?.click();
    return true;
  }
  const items = [...panel.querySelectorAll<HTMLElement>('.gunsmith-choice')];
  if (!items.length) return true;
  const f = document.activeElement as HTMLElement | null;
  const i = f ? items.indexOf(f) : -1;
  items[i < 0 ? 0 : Math.max(0, Math.min(items.length - 1, i + dy))]!.focus({ preventScroll: true });
  return true;
}
