import type { WeaponDefinition } from '@tiletrigger/shared';
import { ATTACHMENTS_PER_GUN, ATTACHMENT_SLOT_NAMES, attachmentRoom, attachmentsOn, type AttachmentSlot } from '@tiletrigger/shared/attachments';
import { opticFor } from '../../game/optics.ts';
import { myOptics, setMyOptic, usedPicks } from '../../opticPrefs.ts';
import { armoryRole, armoryStats, armoryTags, armoryText } from '../armoryData.ts';
import { attachmentEffect, gunsmithPick, gunsmithSlots, hasGunsmith, type GunsmithSlot, type GunsmithStat } from '../gunsmithData.ts';
import { lockedLine, pickLocks } from '../gunItemLock.ts';
import { el } from '../setupControls.ts';
import { aboutSheet } from './aboutSheet.ts';
import type { Lock } from './characterCard.ts';
import { heading, note, sign, signButton } from './parts.ts';

/**
 * What is said of the weapon shown in the Armory (armoryPage.ts), under the stage: whether it is the one you start with, its name, whose own it is or what
 * it is for, and what to do with it: into the range, the Gunsmith, its sound, the whole loadout. The "i" beside the name opens a sheet with the rest: what
 * it is, its stats, its sight and what else goes on it (kept for your loadout: opticPrefs.ts).
 */
export interface WeaponCardOptions {
  /** The category it is listed in. */
  section(weapon: string): string;
  /** The weapon you start with. */
  yours: string;
  /** Null: it is yours to use. */
  lock(weapon: string): Lock | null;
  /** Whose own weapon it is, by name, you first. */
  owners(weapon: string): readonly string[];
  /** Into the range with it, in the Gunsmith, into the range with your whole loadout. */
  play(weapon: string): void;
  gunsmith(): void;
  loadout(): void;
  /** Its shot, to be heard; null: it has none. */
  sound(weapon: string): (() => void) | null;
  /** Its sight or an attachment is another now. */
  dressed(weapon: string): void;
  /** The screen the sheet belongs to, and when it goes. */
  host(): HTMLElement;
  gone: AbortSignal;
}

export interface WeaponCard {
  box: HTMLElement;
  /** Tell of this weapon; its main button (null: it is locked). */
  show(d: WeaponDefinition): HTMLElement | null;
  /** Tell of it in the Gunsmith: its stats with your picks, and what is on it. */
  build(d: WeaponDefinition, stats: readonly GunsmithStat[]): HTMLElement | null;
  /** That button once more, for the slim bar. */
  again(d: WeaponDefinition, id: string): HTMLElement;
}

export function weaponCard(o: WeaponCardOptions): WeaponCard {
  let at: WeaponDefinition | null = null;
  const plate = el('p', { class: 'c-plate a-plate' });
  const name = el('h3', { class: 'c-full', id: 'armory-name', ariaLive: 'polite' });
  const more = signButton('info', '', () => at && openSheet(`About the ${at.displayName}`, () => about(at!, o)), 'armory-more');
  const words = el('p', { class: 'c-bio' });
  const main = el('div', { class: 'a-main' });
  const others = el('div', { class: 'a-others' });
  const built = el('div', { class: 'a-built', hidden: true });
  const box = el('section', { class: 'c-who', id: 'armory-info' }, plate, el('div', { class: 'c-nameline' }, name, more), words, built, el('div', { class: 'c-do' }, el('div', { class: 'c-acts' }, main, others)));
  box.setAttribute('aria-labelledby', name.id);
  const openSheet = aboutSheet({ id: 'armory-about', box, host: o.host, gone: o.gone });

  const tryIt = (d: WeaponDefinition, id: string): HTMLElement => {
    const b = el('button', { type: 'button', class: 'c-equip', id, title: `The practice range with the ${d.displayName} in hand (Enter, controller A)` }, el('b', { textContent: 'Try it in the range' }), sign('on'));
    b.addEventListener('click', () => o.play(d.id));
    return b;
  };
  /** (In reach of the focus, so that it can say why.) */
  const locked = (d: WeaponDefinition, lock: Lock): HTMLElement => {
    const b = el('button', { type: 'button', class: 'c-equip off', id: 'armory-try', title: lock.why }, sign('lock'), el('b', { textContent: `Locked: ${lock.how}` }));
    b.setAttribute('aria-disabled', 'true');
    b.addEventListener('click', () => o.play(d.id));
    return b;
  };
  const quiet = (id: string, label: string, tip: string, press: () => void): HTMLElement => {
    const b = el('button', { type: 'button', class: 'a-quiet', id, textContent: label, title: tip });
    b.addEventListener('click', press);
    return b;
  };
  const loadout = quiet('armory-test-loadout', 'Try my loadout', 'Your class and sights in the range: no score, no clock, every gun on the racks; Esc twice (controller B) comes back here', () => o.loadout());

  /** Which one it is, whether you have it, how it is to be tried; `rest` fills in what else is said. */
  const tell = (d: WeaponDefinition, state: readonly [mark: 'check' | 'lock' | 'star', about: string, word?: string], text: string, lock: Lock | null, rest: readonly HTMLElement[]): HTMLElement | null => {
    // (What is pressed here is made anew: the focus stays with it.)
    const focused = box.contains(document.activeElement) ? document.activeElement!.id : '';
    at = d;
    const [mark, about, word] = state;
    plate.replaceChildren(sign(mark), ...(word ? [el('span', { textContent: word }), el('i', { textContent: '/' }), el('span', { textContent: about })] : [el('b', { textContent: about })]));
    name.textContent = d.displayName;
    name.style.setProperty('--c-letters', String(d.displayName.length));
    more.title = `More about the ${d.displayName}: its stats, sights and attachments`;
    more.setAttribute('aria-label', more.title);
    words.textContent = text;
    const play = lock ? null : tryIt(d, 'armory-try');
    main.replaceChildren(play ?? locked(d, lock!));
    others.replaceChildren(...rest);
    if (focused) (document.getElementById(focused) ?? main.querySelector('button'))?.focus({ preventScroll: true });
    return play;
  };

  return {
    box,
    show(d) {
      const yours = d.id === o.yours;
      const lock = o.lock(d.id);
      const [first, ...rest] = o.owners(d.id);
      const hear = o.sound(d.id);
      more.hidden = false;
      built.hidden = true;
      built.replaceChildren();
      return tell(d, [yours ? 'check' : lock ? 'lock' : 'star', o.section(d.id), yours ? 'Equipped' : lock ? 'Locked' : 'Preview'], first ? `Signature weapon of ${first}${rest.length ? ` and ${rest.length} more` : ''}.` : `${armoryRole(d)}.`, lock, [
        ...(hasGunsmith(d) && !lock ? [quiet('armory-gunsmith', 'Gunsmith', `Sights and attachments for the ${d.displayName} on one page, the gun turning as you change it (G)`, () => o.gunsmith())] : []),
        ...(hear ? [quiet('armory-sound', 'Fire sound', `Hear the ${d.displayName} fire (controller X)`, hear)] : []),
        loadout,
      ]);
    },
    build(d, stats) {
      const on = Object.values(attachmentsOn(d.id, usedPicks())).map((k) => k!.name);
      const pieces = gunsmithSlots(d).filter((x) => !x.later && x.id !== 'sights' && !(x.id in ATTACHMENT_SLOT_NAMES));
      const looks = pieces.flatMap((x) => x.choices.filter((c) => c.id && c.id === gunsmithPick(d, x, usedPicks())).map((c) => c.name));
      // (Its sheet has the same picks: here they stand beside it.)
      more.hidden = true;
      built.hidden = false;
      built.replaceChildren(statRows(stats));
      return tell(d, ['check', `${on.length} of ${ATTACHMENTS_PER_GUN} attachments`], [sightOn(d), ...on, ...looks].filter(Boolean).join(' · ') || 'As it comes.', null, []);
    },
    again: tryIt,
  };
}

/** Everything else there is to know of a weapon, and to choose on it. */
function about(d: WeaponDefinition, o: WeaponCardOptions): HTMLElement[] {
  const text = armoryText(d);
  return [
    el('h3', { class: 'd-name', textContent: d.displayName }),
    el('p', { class: 'c-tags' }, ...armoryTags(d).map((t) => el('span', { textContent: t }))),
    // (Its card says whose it is: what it is for stands here.)
    ...[armoryRole(d), text.description, text.range].filter(Boolean).map((t) => note(/[.!?]$/.test(t) ? t : `${t}.`)),
    heading('Stats'),
    statRows(armoryStats(d)),
    ...fittings(d, o),
  ];
}

/** Its stats as bars, longer is better on all of them. In the Gunsmith with a mark where it stands as it comes, green or amber where your picks move it. */
export function statRows(stats: readonly (GunsmithStat | ReturnType<typeof armoryStats>[number])[]): HTMLElement {
  return el('div', { class: 'c-stats', id: 'armory-stats' }, ...stats.map((s) => {
    const part = (x: number) => `${Math.round(Math.max(0.02, x) * 100)}%`;
    const change = 'change' in s ? s.change : 0;
    const bar = el('i', {}, el('b', {}), ...('base' in s ? [el('u', {})] : []));
    (bar.firstChild as HTMLElement).style.width = part(s.share);
    if ('base' in s) (bar.lastChild as HTMLElement).style.left = part(s.base.share);
    const row = el('div', { class: `c-stat stat-row${change > 0 ? ' up' : change < 0 ? ' down' : ''}`, title: 'base' in s ? `${s.help} (the mark: as it comes)` : s.help }, el('span', { textContent: s.label }), bar, el('span', { class: `stat-val${change > 0 ? ' up' : change < 0 ? ' down' : ''}`, textContent: s.text }));
    row.dataset.stat = s.key;
    if ('change' in s) row.dataset.change = String(change);
    return row;
  }));
}

/** Its sight, its attachments, its stock, charm and finish: the Gunsmith's slots as lists, each kept for your loadout as it is picked. */
function fittings(d: WeaponDefinition, o: WeaponCardOptions): HTMLElement[] {
  const lockOf = pickLocks();
  const field = (id: string, label: string, slot: GunsmithSlot, pick: (value: string, field: HTMLSelectElement) => void) => {
    const now = gunsmithPick(d, slot, usedPicks());
    const option = (c: GunsmithSlot['choices'][number]) => {
      const lock = lockOf(c.id);
      // (One not earned yet can be the one kept for you, waiting.)
      return el('option', { value: c.id, textContent: lock ? `${c.name} · ${lockedLine(lock, myOptics()[slot.key!] === c.id)}` : c.name, selected: c.id === now, disabled: !!lock });
    };
    const f = el('select', { id, class: 'd-field', title: `${label} on the ${d.displayName}: kept for your loadout` }, ...slot.choices.map(option));
    f.addEventListener('change', () => pick(f.value, f));
    return el('label', { class: 'a-fit' }, el('span', { textContent: label }), f);
  };
  const slots = gunsmithSlots(d).filter((x) => !x.later);
  const sights = slots.find((x) => x.id === 'sights');
  const sight = sights
    ? field('armory-optic', 'Sight', sights, (v) => {
        setMyOptic(d.id, v, sights.choices[0]!.id);
        o.dressed(d.id);
      })
    : el('p', { class: 'a-fit' }, el('span', { textContent: 'Sight' }), el('b', { textContent: sightOn(d) ?? (d.kind === 'melee' ? 'None' : 'Iron sights') }));
  const others = slots.filter((x) => x !== sights);
  if (!others.length) return [heading('Sight'), el('div', { class: 'a-fits armory-sights' }, sight)];
  const hint = note(attachmentHint(d.id));
  hint.id = 'armory-attach-hint';
  hint.setAttribute('role', 'status');
  const rows = others.map((slot) =>
    field(`armory-attach-${slot.id}`, slot.name, slot, (v, f) => {
      // (At most a few attachments on a gun, content/attachments.json: another waits until one comes off.)
      if (slot.id in ATTACHMENT_SLOT_NAMES && !attachmentRoom(d.id, slot.id as AttachmentSlot, v, usedPicks())) {
        f.value = gunsmithPick(d, slot, usedPicks());
        hint.textContent = `At most ${ATTACHMENTS_PER_GUN} attachments on a gun: take one off first.`;
        return;
      }
      setMyOptic(slot.key!, v || null);
      hint.textContent = attachmentHint(d.id);
      o.dressed(d.id);
    }),
  );
  return [heading('Sight and attachments'), el('div', { class: 'a-fits armory-sights', id: 'armory-attachments' }, sight, ...rows), hint];
}

/** The sight on it now, by name. */
function sightOn(d: WeaponDefinition): string | undefined {
  const slot = gunsmithSlots(d).find((x) => x.id === 'sights');
  const id = slot && gunsmithPick(d, slot, usedPicks());
  const c = slot?.choices.find((x) => x.id === id);
  return c ? (c.short ?? c.name) : opticFor(d)?.kind.name;
}

/** What its attachments change, in a line, or that there is a choice. */
export function attachmentHint(weapon: string): string {
  const on = Object.values(attachmentsOn(weapon, usedPicks()));
  if (!on.length) return 'One for each place, kept for your loadout, seen by everyone on your gun.';
  return on.map((k) => `${k!.name}: ${attachmentEffect(k!.mods)}`).join(' · ');
}
