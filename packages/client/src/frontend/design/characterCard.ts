import {
  CHARACTER_BRANCHES, CHARACTER_GROUP_LABELS, CHARACTER_PROFILES, CORE_LOOKS, DEFAULT_RULES, LOOK_BIOS, NPC_ROLE_SPECS, STAT_SPECS, THROWABLE_DEFS,
  classStats, getLook, getWeaponSet, lookBranch, lookGroup, lookStats, lookVariants, matchWeaponSet, npcLookRole, partInfo,
  type BotProfile, type MapDocument, type MatchSetup, type StatKey,
} from '@tiletrigger/shared';
import { thematicLoadout } from '@tiletrigger/shared/characterLoadouts';
import { keyFor } from '../../game/keyBindings.ts';
import { weaponTableNow } from '../../weaponTableLoader.ts';
import { el } from '../setupControls.ts';
import { weaponIcon } from '../weaponIcons.ts';
import { heading, note, openWindow, sign, signButton } from './parts.ts';
import { shortName } from './shortNames.ts';

/**
 * Who is shown on Characters (collection.ts), in the stage's lower left: whether they are yours, their name, who they are in a line or two,
 * their variants, and then the one thing to do: EQUIP or, of the one you have, their weapon and the way to the Armory. The "i" beside the
 * name opens a sheet with the rest: stats, what they start a match with, how they play as a bot, what kind they are.
 */

/** How something still locked opens, in a few words ("Reach level 4") and in a sentence. */
export interface Lock {
  how: string;
  why: string;
}

export interface CharacterCardOptions {
  name(look: string): string;
  /** The section they are listed in. */
  section(look: string): string;
  /** Whose look you play in. */
  yours: string;
  /** Null: they can be played. */
  lock(look: string): Lock | null;
  /** Whether a variant can be played (each opens by itself). */
  open(look: string): boolean;
  /** The match as it is set up now: what they would start it with, and whether its rules know stats and body sizes. */
  match: { setup: Pick<MatchSetup, 'mode' | 'weaponSet' | 'stats' | 'sizes'>; map: MapDocument | null };
  /** Another variant is to be shown. */
  look(look: string): void;
  /** Play as them (or say why not). */
  equip(look: string): void;
  /** The Armory, on this weapon. */
  armory(weapon: string): void;
  /** The screen the sheet belongs to, and when it goes. */
  host(): HTMLElement;
  gone: AbortSignal;
}

export interface CharacterCard {
  box: HTMLElement;
  /** Tell of this look; its button to play as them (null: they are yours already, or locked). */
  show(look: string): HTMLElement | null;
  /** That button once more, for the slim bar. */
  again(look: string, id: string): HTMLElement;
}

const isVariant = (look: string): boolean => !!getLook(look).variantOf;
/** The sliding row of variants fades over this much at its right end, beyond the words' edge, and at its left end (px, collection.css; there with the focus ring's room). */
const FADE = 27;
const FADE_LEFT = 13;

export function characterCard(o: CharacterCardOptions): CharacterCard {
  let at = '';
  const plate = el('p', { class: 'c-plate' });
  const name = el('h3', { class: 'c-full', id: 'char-name', ariaLive: 'polite' });
  const more = signButton('info', '', () => openSheet(), 'char-more');
  const words = el('p', { class: 'c-bio' });
  const variants = el('div', { class: 'c-variants', id: 'char-variants', role: 'group', ariaLabel: 'Variants', hidden: true });
  const acts = el('div', { class: 'c-acts' });
  const box = el('section', { class: 'c-who', id: 'char-info' }, plate, el('div', { class: 'c-nameline' }, name, more), words, el('div', { class: 'c-do' }, variants, acts));
  box.setAttribute('aria-labelledby', name.id);

  const equip = (look: string, id: string): HTMLElement => {
    const b = el('button', { type: 'button', class: 'c-equip', id, title: `Play as ${o.name(look)} (Enter, controller A)` }, el('b', { textContent: `Equip ${shortName(look, o.name(look), isVariant(look))}` }), sign('check'));
    b.addEventListener('click', () => o.equip(look));
    return b;
  };
  /** (In reach of the focus, so that it can say why.) */
  const locked = (look: string, lock: Lock): HTMLElement => {
    const b = el('button', { type: 'button', class: 'c-equip off', id: 'char-choose', title: lock.why }, sign('lock'), el('b', { textContent: `Locked: ${lock.how}` }));
    b.setAttribute('aria-disabled', 'true');
    b.addEventListener('click', () => o.equip(look));
    return b;
  };
  /** What they hold as a match begins: their own weapon, else the set's. */
  const weapon = (look: string): HTMLElement[] => {
    const { weapons } = kitOf(look, o.match);
    const own = weapons.filter((w) => w.own).at(-1);
    const w = own ?? weapons.at(-1);
    if (!w) return [];
    const label = own ? 'Signature weapon' : 'Starting weapon';
    const picture = weaponIcon(w.id, 'c-gun');
    const b = el('button', { type: 'button', class: 'c-weapon', id: 'char-weapon', title: `${w.name} in the Armory` }, el('span', { class: 'c-gunbox' }, ...(picture ? [picture] : [])), el('span', {}, el('small', { textContent: label }), el('b', { textContent: w.name })), el('i', {}, 'Armory', sign('on')));
    b.setAttribute('aria-label', `${label}: ${w.name}. See it in the Armory`);
    b.addEventListener('click', () => o.armory(w.id));
    return [b];
  };
  const chips = (look: string): HTMLElement[] =>
    lookVariants(CORE_LOOKS, look).map((v, i) => {
      const open = o.open(v.id);
      const b = el('button', { type: 'button', class: `char-variant${v.id === look ? ' on' : ''}${open ? '' : ' locked'}`, id: `char-variant-${i}`, title: open ? `${v.variant}: ${v.name}` : `${v.variant}: locked (unlock it in Story or by playing)` }, ...(open ? [] : [sign('lock')]), v.variant!);
      b.dataset.look = v.id;
      b.setAttribute('aria-pressed', String(v.id === look));
      b.addEventListener('click', () => v.id !== at && o.look(v.id));
      return b;
    });

  /** On a phone on its side the variants stand in one row that slides (collection.css), faded at an end where there are more. */
  const ends = () => {
    variants.classList.toggle('before', variants.scrollLeft > 4);
    variants.classList.toggle('after', variants.scrollWidth - variants.clientWidth - variants.scrollLeft > 4);
  };
  variants.addEventListener('scroll', ends, { passive: true });
  /** One of them whole in that row: the one shown, or the one in focus. */
  const bring = (chip: Element | null) => {
    const on = chip?.getBoundingClientRect();
    if (on && variants.scrollWidth > variants.clientWidth) {
      const row = variants.getBoundingClientRect();
      if (on.left < row.left + FADE_LEFT) variants.scrollLeft += on.left - row.left - FADE_LEFT;
      else if (on.right > row.right - FADE) variants.scrollLeft += on.right - row.right + FADE;
    }
    ends();
  };
  const inView = () => bring(variants.querySelector('.on'));
  addEventListener('resize', inView, { signal: o.gone });
  variants.addEventListener('focusin', (e) => bring(e.target as Element));

  const show = (look: string): HTMLElement | null => {
    // (What is pressed here is made anew: the focus stays with it.)
    const focused = box.contains(document.activeElement) ? document.activeElement!.id : '';
    at = look;
    const full = o.name(look);
    const yours = look === o.yours;
    const lock = yours ? null : o.lock(look);
    const section = o.section(look);
    plate.replaceChildren(sign(yours ? 'check' : lock ? 'lock' : 'star'), el('span', { textContent: yours ? 'Equipped' : lock ? 'Locked' : 'Preview' }), ...(section ? [el('i', { textContent: '/' }), el('span', { textContent: section })] : []));
    name.textContent = full;
    // (A long name is set smaller, on its one line: collection.css.)
    name.style.setProperty('--c-letters', String(full.length));
    more.title = `More about ${full}`;
    more.setAttribute('aria-label', more.title);
    words.textContent = npcLookRole(look) ? `Play as the ${full}. Looks only: same hitbox, health and loadout as everyone else.` : (LOOK_BIOS[look] ?? '');
    words.hidden = !words.textContent;
    const all = chips(look);
    variants.replaceChildren(...all);
    variants.hidden = !all.length;
    if (all.length) requestAnimationFrame(inView);
    const play = yours || lock ? null : equip(look, 'char-choose');
    acts.replaceChildren(...(play ? [play] : lock ? [locked(look, lock)] : weapon(look)));
    if (focused) (document.getElementById(focused) ?? acts.querySelector('button'))?.focus({ preventScroll: true });
    return play;
  };

  // ---- the sheet behind the "i"
  let sheet: HTMLDialogElement | null = null;
  /** Where these words stand, as wide (420 px where there is room: no window here is narrower, editor.css), inside the window and clear of a notch at its right, down to its lower edge at most. */
  const place = () => {
    if (!sheet) return;
    const r = box.getBoundingClientRect();
    const width = Math.max(r.width, Math.min(420, innerWidth - 28));
    const top = Math.max(8, Math.min(r.top, innerHeight * 0.18));
    sheet.style.left = `max(14px, min(${r.left}px, 100vw - ${width}px - max(14px, env(safe-area-inset-right))))`;
    sheet.style.top = `${top}px`;
    sheet.style.width = `${width}px`;
    sheet.style.maxHeight = `${innerHeight - top - 8}px`;
  };
  const openSheet = () => {
    // (By whether it is open now: the browser says that one shut only with the next picture it draws, a press may come before.)
    if (sheet?.open) return;
    sheet?.remove();
    const body = el('div', { class: 'd-scroll' }, ...about(at, o));
    addEventListener('resize', place, { signal: o.gone });
    const own: HTMLDialogElement = openWindow({ id: 'char-about', cls: 'd-sheet c-about', label: `About ${o.name(at)}`, host: o.host(), closed: () => {
      if (sheet !== own) return;
      removeEventListener('resize', place);
      sheet = null;
    } }, body);
    sheet = own;
    place();
    document.getElementById('char-about-close')?.focus({ preventScroll: true });
    body.scrollTop = 0;
  };
  return { box, show, again: equip };
}

/** What a character starts the match with: the weapon set the setup or its map asks for (Standard: the mode's own), their own weapons in the place of the set's. */
function kitOf(look: string, { setup, map }: CharacterCardOptions['match']): { set: string | null; weapons: { id: string; name: string; own: boolean }[]; randomGun: boolean; grenades: string[] } {
  const { getWeapon, setThrowables, withThematic } = weaponTableNow()!;
  const set = getWeaponSet(matchWeaponSet({ weaponSet: setup.weaponSet }, map));
  const own = thematicLoadout(look);
  return {
    set: set.id === 'standard' ? null : set.name,
    // (The last one is in their hands as they spawn.)
    weapons: withThematic(set.spawn ?? DEFAULT_RULES[setup.mode]?.startingWeapons ?? DEFAULT_RULES['core.deathmatch'].startingWeapons, look).map((id) => ({ id, name: getWeapon(id).displayName, own: !!own?.includes(id) })),
    randomGun: !!set.randomGun,
    grenades: (setThrowables(set) ?? ['frag' as const]).map((k) => THROWABLE_DEFS[k].displayName),
  };
}

const OUTFITS = { ranger: 'Ranger', peasant: 'Peasant', athlete: 'Sportswear' } as const;

/** What kind they are, in a few words each. */
function tags(look: string): string[] {
  const group = lookGroup(look);
  const label = group ? CHARACTER_GROUP_LABELS[group] : null;
  const role = npcLookRole(look);
  if (role) return ['NPC', label ?? (NPC_ROLE_SPECS[role].creature ? 'Creature' : 'Soldier')];
  const l = getLook(look);
  const branch = lookBranch(look);
  const outfits = [...new Set(l.parts.map((p) => partInfo(p)?.outfit).filter((x): x is keyof typeof OUTFITS => !!x))].map((x) => OUTFITS[x]).join(' / ');
  return [label, branch && CHARACTER_BRANCHES.find((b) => b.id === branch)!.label, ...(l.whole ? ['Original'] : [l.body === 'male' ? 'Male' : 'Female', outfits])].filter((t): t is string => !!t);
}

/** Everything else there is to know of a look. */
function about(look: string, o: CharacterCardOptions): HTMLElement[] {
  const { setup } = o.match;
  const kit = kitOf(look, o.match);
  const own = kit.weapons.some((w) => w.own);
  const bot = CHARACTER_PROFILES[look];
  /** (`key`: what brings it out; a touch screen has none, collection.css.) */
  const start = (text: string, picture: HTMLElement | null = null, key = '') => el('li', {}, el('span', { class: 'c-gunbox' }, ...(picture ? [picture] : [])), el('span', {}, text, ...(key ? [el('span', { class: 'c-keys', textContent: ` (${key})` })] : [])));
  const loadout = el(
    'ul',
    { class: 'c-kit' },
    ...kit.weapons.map((w) => {
      const li = start(w.name, weaponIcon(w.id, 'c-gun'));
      if (w.own) li.dataset.thematic = w.id;
      return li;
    }),
    ...(kit.randomGun ? [start('A random gun, a new one each life')] : []),
    start(`${kit.grenades.join(' / ')}${kit.grenades.length > 1 ? ', one each life' : ''}`, null, keyFor('throw')),
  );
  return [
    el('h3', { class: 'd-name', textContent: o.name(look) }),
    el('p', { class: 'c-tags' }, ...tags(look).map((t) => el('span', { textContent: t }))),
    // (An enemy's look is a look only: everyone's body and health.)
    ...(setup.stats !== false && !npcLookRole(look) ? [heading('Stats'), stats(look, setup.sizes !== false)] : []),
    heading('Loadout', kit.set ?? undefined),
    loadout,
    ...(own ? [note('In amber, what they bring along in the place of the set’s own. Your class, or a gun you took from Try it, still goes first.')] : []),
    ...(bot ? [heading('As a bot'), note(botStyle(bot))] : []),
  ];
}

/** Their stats as bars, each over its whole range (STAT_SPECS) with the standard body's mark on it: above standard green, below amber. */
function stats(look: string, sizes: boolean): HTMLElement {
  const theirs = lookStats(look, { sizes, stats: true });
  const standard = classStats('standard');
  const say = (k: StatKey, v: number) => (k === 'health' ? String(Math.round(v)) : k === 'armor' ? `${Math.round(v * 100)}%` : `×${v.toFixed(2)}`);
  return el('div', { class: 'c-stats', id: 'char-stats' }, ...STAT_SPECS.map((s) => {
    const [v, usual] = [theirs[s.key], standard[s.key]];
    const part = (x: number) => `${Math.round(Math.max(0, Math.min(1, (x - s.min) / (s.max - s.min))) * 100)}%`;
    const bar = el('i', {}, el('b', {}), el('u', {}));
    (bar.firstChild as HTMLElement).style.width = part(v);
    (bar.lastChild as HTMLElement).style.left = part(usual);
    const row = el('div', { class: `c-stat${v > usual + 1e-9 ? ' up' : v < usual - 1e-9 ? ' down' : ''}`, title: s.help }, el('span', { textContent: s.label }), bar, el('span', { textContent: say(s.key, v) }));
    row.dataset.stat = s.key;
    return row;
  }));
}

/** How they play as a bot, in a line: the style, the two strongest traits, the weapon they like best. */
function botStyle(p: BotProfile): string {
  const style = p.tags.includes('ARENA') ? 'Arena' : p.tags.includes('TACTICAL') ? 'Tactical' : p.tags.includes('BERSERKER') ? 'Berserker' : p.tags.includes('SNIPER') ? 'Sniper' : 'Balanced';
  const traits: [keyof BotProfile, string][] = [['aggression', 'aggressive'], ['accuracy', 'accurate'], ['selfPreservation', 'cautious'], ['tacticalAwareness', 'tactical'], ['itemGreed', 'item hunter'], ['exploration', 'explorer'], ['pursuitPersistence', 'relentless'], ['teamLoyalty', 'team player'], ['objectivePriority', 'objective-minded'], ['rangePreference', 'long range']];
  const most = traits.map(([k, label]) => [p[k] as number, label] as const).filter(([v]) => v >= 70).sort((a, b) => b[0] - a[0]).slice(0, 2).map(([, l]) => l);
  const fav = p.weaponPreferences[0] ? weaponTableNow()!.getWeapon(p.weaponPreferences[0]).displayName : '';
  return [style, most.join(', '), fav ? `favours the ${fav}` : ''].filter(Boolean).join(' · ');
}
