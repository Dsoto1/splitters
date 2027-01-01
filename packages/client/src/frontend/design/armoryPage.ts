import { getWeapon, type WeaponDefinition } from '@tiletrigger/shared';
import { SOUNDS, type AudioSystem, type SoundId } from '../../audio/audio.ts';
import { browserTookEscape } from '../../fullscreen.ts';
import { PAD } from '../../inputMode.ts';
import { myOptics } from '../../opticPrefs.ts';
import { armorySections } from '../armoryData.ts';
import { gunsmithStats, hasGunsmith, type GunsmithSlot } from '../gunsmithData.ts';
import { gunsmithMove, gunsmithPicks } from '../gunsmithPanel.ts';
import type { MenuScene } from '../menuScene.ts';
import { el } from '../setupControls.ts';
import { hasPicture, showPicture } from '../weaponPictures.ts';
import type { Lock } from './characterCard.ts';
import { collectionFrame } from './collectionFrame.ts';
import { heading, link, type HeaderOptions } from './parts.ts';
import { pickList } from './pickList.ts';
import { ownersOf, startWeapon, type MatchNow } from './startKit.ts';
import { weaponCard } from './weaponCard.ts';
import { WeaponStage } from './weaponStage.ts';
import './armoryPage.css';

/**
 * The Armory, the Collection's other tab, as the owner's picture has it (docs/design/2026-12-26-armory-story-brief.md): every weapon there is at the left,
 * by category, beside them the one shown, live in its ring (weaponStage.ts), under it what it is and what to do with it (weaponCard.ts); round them the
 * frame Characters has too (collectionFrame.ts). The Gunsmith is a mode of the page: a gun's sights and attachments stand in the list's place, its stats
 * under the stage. Its own chunk: what is still locked, whose look you have and what a match is are the front end's (frontEnd.ts, armoryScreen).
 */
export interface ArmoryOptions extends Pick<HeaderOptions, 'home' | 'back' | 'player'> {
  scene: MenuScene;
  audio: Pick<AudioSystem, 'unlock' | 'ensure' | 'play'>;
  /** The game's canvas into `host`; null: back over the window. */
  place(host: HTMLElement | null): void;
  /** Whose look you play in, and everyone there is to play as (you first): whose own weapon one is. */
  yours: string;
  crew: readonly { id: string; name: string }[];
  /** The weapon somebody asked for (Characters' card, back from the range with it); else the one shown here last, at first the one you start with. */
  shown: string | null;
  /** Open in the Gunsmith on it. */
  gunsmith: boolean;
  /** The one shown last, the search and Favourites only: the page writes them, the front end keeps them. */
  kept: { query: string; favsOnly: boolean; shown: string };
  /** Null: it is yours to use. */
  lock(weapon: string): Lock | null;
  match: MatchNow;
  /** Into the practice range with it, or with your whole loadout. (The page stays up until the match takes the screen.) */
  play(weapon: string): void;
  loadout(): void;
  /** A line in the menu's own place: why something can't be done. */
  say(text: string): void;
  characters(): void;
  /** Aborted as the page goes. */
  gone: AbortSignal;
}

export interface ArmoryPage {
  root: HTMLElement;
  leave(): void;
  /** The next or previous category (Q and E, LB and RB). */
  step(dir: 1 | -1): void;
  /** A key, a controller's button, its right stick: whether the page took it. */
  key(e: KeyboardEvent): boolean;
  pad(button: number): boolean;
  scroll(px: number): boolean;
  /** Say what this one is without showing it (the browser tests read every one's words). */
  tell(weapon: string): void;
}

export function armoryPage(o: ArmoryOptions): ArmoryPage {
  const sections = armorySections();
  const labels = new Map(sections.flatMap((s) => s.weapons.map((d) => [d.id, s.label] as const)));
  const yours = startWeapon(o.yours, o.match)?.id ?? '';
  const lock = (id: string): Lock | null => (id === yours ? null : o.lock(id));
  let shown = [o.shown, o.kept.shown, yours].find((id) => !!id && labels.has(id)) ?? sections[0]!.weapons[0]!.id;
  /** One was picked to be looked at: Enter (or A) once more goes into the range with it. */
  let picked = o.shown === shown ? shown : null;
  // (One asked for stands in the list, whatever was looked for there before.)
  if (picked && !getWeapon(picked).displayName.toLowerCase().includes(o.kept.query.trim().toLowerCase())) o.kept.query = '';

  const tell = (d: WeaponDefinition) => {
    const play = smithing ? card.build(d, gunsmithStats(d, myOptics())) : card.show(d);
    if (play) frame.bar.show(card.again(d, 'armory-try-again'), play);
    else frame.bar.none();
  };
  const show = (id: string) => {
    picked = id;
    if (id === shown) return;
    o.kept.shown = shown = id;
    const d = getWeapon(id);
    stage.show(d);
    list.show(id);
    tell(d);
  };
  const play = (id: string) => {
    const l = lock(id);
    if (l) o.say(l.why);
    else o.play(id);
  };

  const stage = new WeaponStage({ scene: o.scene, place: o.place, stands: (id) => (id ? (root.dataset.shown = id) : delete root.dataset.shown) });
  const list = pickList({
    id: 'armory',
    where: 'armory-where',
    data: 'weapon',
    favourites: 'tiletrigger.armoryFavs',
    words: { one: 'weapon', many: 'weapons', all: 'Weapons', tile: 'weapon', ticked: 'Equipped', mine: 'the one you start with' },
    sections: sections.map((s) => ({ id: s.id, label: s.label, items: s.weapons.map((d) => ({ id: d.id, name: d.displayName })) })),
    ticked: yours,
    lock,
    face() {
      const img = el('img', { class: 'armory-icon', alt: '' });
      return { pic: el('i', { class: 'c-pic a-pic' }, img), img };
    },
    fill: async (id, { img }) => void (await showPicture(getWeapon(id), img)),
    late: (id) => !hasPicture(getWeapon(id)),
    kept: o.kept,
    press(id, again) {
      frame.finding(false);
      if (again && picked === id) play(id);
      else show(id);
    },
    soon: (id, near) => stage.soon(getWeapon(id), near.map((n) => getWeapon(n))),
    finding: (on) => frame.finding(on),
    host: () => root,
  });
  list.box.id = 'armory-grid';
  const card = weaponCard({
    section: (id) => labels.get(id) ?? '',
    yours,
    lock,
    owners: (id) => ownersOf(id, o.crew).map((c) => c.name),
    play,
    loadout: () => o.loadout(),
    gunsmith: () => openGunsmith(),
    sound: (id) => {
      const fire = getWeapon(id).view.sound ?? `fire.${id.replace(/^core\./, '')}`;
      if (!SOUNDS[fire]) return null;
      return () => {
        o.audio.unlock();
        void o.audio.ensure(fire).then(() => o.audio.play(fire as SoundId));
      };
    },
    dressed: () => stage.dress(),
    host: () => root,
    gone: o.gone,
  });
  const frame = collectionFrame({
    ...o,
    tab: 'Armory',
    other: { id: 'armory-tab-characters', tip: 'Everyone there is to play as', open: () => o.characters() },
    one: 'Weapon',
    bar: 'armory-bar',
    list,
    stage,
    card: card.box,
    take: () => !!picked && (play(picked), true),
  });
  const { root, main } = frame;
  root.classList.add('armory');

  // ---------------------------------------------------------------- the Gunsmith

  let smithing = false;
  let byButton = false;
  const open: { slot: GunsmithSlot['id'] | null } = { slot: null };
  const smith = el('section', { class: 'a-smith', id: 'gunsmith', ariaLabel: 'Gunsmith', hidden: true });
  main.insertBefore(smith, card.box);
  const drawSmith = () => {
    const d = getWeapon(shown);
    // (The places and what goes there: gunsmithPanel.ts, the pause menu's Loadout… draws the same.)
    const { cards, list: choices, note } = gunsmithPicks(d, open, (focus) => {
      drawSmith();
      if (focus.choice !== undefined) {
        stage.dress();
        tell(d);
      }
      smith.querySelector<HTMLElement>(focus.choice !== undefined ? `.gunsmith-choice[data-choice="${focus.choice}"]` : '.gunsmith-choice.on')?.focus({ preventScroll: true });
      // (What goes into the place just opened may lie under the fold: up to six of it into view, the place itself still there; then the one that is on.)
      if (focus.slot) for (const e of [[...smith.querySelectorAll('.gunsmith-choice')].slice(0, 6).at(-1), smith.querySelector('.gunsmith-slot.on'), smith.querySelector('.gunsmith-choice.on')]) e?.scrollIntoView({ block: 'nearest' });
    });
    choices.id = 'gunsmith-choices';
    note.id = 'gunsmith-hint';
    smith.replaceChildren(heading('Gunsmith', link('Armory', () => closeGunsmith(), { id: 'gunsmith-back', tip: 'Back to the weapons (Esc, controller B)', sign: 'back' })), cards, choices, note);
  };
  const setSmith = (on: boolean) => {
    smithing = on;
    root.classList.toggle('smithing', on);
    for (const e of [list.box, list.foot]) e.hidden = on;
    smith.hidden = !on;
    stage.turnAlone(on);
    frame.arrows(on ? [['← →', 'LB RB', 'Slot'], ['↑ ↓', '✛', 'Choice']] : null);
    root.scrollTop = 0;
    tell(getWeapon(shown));
  };
  const openGunsmith = (): boolean => {
    if (smithing || !hasGunsmith(getWeapon(shown)) || lock(shown)) return false;
    byButton = document.activeElement?.id === 'armory-gunsmith';
    drawSmith();
    setSmith(true);
    smith.querySelector<HTMLElement>('.gunsmith-slot.on')?.focus({ preventScroll: true });
    return true;
  };
  const closeGunsmith = () => {
    if (!smithing) return;
    setSmith(false);
    smith.replaceChildren();
    // (Back on the button that opened it; opened by its key or from another page, on the gun in the list, which stood hidden and is at its top again.)
    const button = byButton ? document.getElementById('armory-gunsmith') : null;
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: 'nearest' });
    if (button) return;
    list.bring();
    list.move(0, 0);
  };
  /** Left and right through the places, up and down through what goes there, on down to what stands under the stage and back up. */
  const smithMove = (dx: number, dy: number): boolean => {
    const at = document.activeElement;
    const choices = [...smith.querySelectorAll<HTMLElement>('.gunsmith-choice')];
    const below = card.box.contains(at);
    if (dy > 0 && !below && (!choices.length || at === choices.at(-1))) card.box.querySelector<HTMLElement>('#armory-try')?.focus({ preventScroll: true });
    else if (dy < 0 && below) choices.at(-1)?.focus({ preventScroll: true });
    else if (!below || dx) gunsmithMove(smith, dx, dy);
    if (dy) document.activeElement?.scrollIntoView({ block: 'nearest' });
    return true;
  };

  const first = getWeapon(shown);
  o.kept.shown = shown;
  stage.show(first);
  list.show(shown);
  tell(first);
  if (o.gunsmith) queueMicrotask(() => openGunsmith());

  return {
    root,
    step: (dir) => (smithing ? void gunsmithMove(smith, dir, 0) : list.step(dir)),
    leave: () => frame.leave(),
    tell: (weapon) => tell(getWeapon(weapon)),
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if (!smithing) {
        if (e.key !== 'g' && e.key !== 'G') return frame.key(e);
        if (!e.repeat) openGunsmith();
        return true;
      }
      if (e.key === 'Escape' || e.key === 'Backspace') {
        // (One press, one step: held down, or gone into leaving fullscreen, it closes nothing.)
        if (!e.repeat && !browserTookEscape(e)) closeGunsmith();
      } else if (e.key.startsWith('Arrow')) smithMove(e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0);
      else if (e.key === ',' || e.key === '.') stage.turn(e.key === '.' ? 1 : -1);
      else if (!(e.key === 'Enter' && e.repeat)) return false;
      e.preventDefault();
      return true;
    },
    pad(button) {
      if (!smithing) return button === PAD.x ? (document.getElementById('armory-sound')?.click(), true) : frame.pad(button);
      if (button === PAD.b) closeGunsmith();
      else if (button === PAD.lb || button === PAD.rb) gunsmithMove(smith, button === PAD.rb ? 1 : -1, 0);
      else if (button === PAD.lt || button === PAD.rt) stage.turn(button === PAD.rt ? 1 : -1);
      else if (button === PAD.up || button === PAD.down || button === PAD.left || button === PAD.right) smithMove(button === PAD.right ? 1 : button === PAD.left ? -1 : 0, button === PAD.down ? 1 : button === PAD.up ? -1 : 0);
      else return false;
      return true;
    },
    scroll(px) {
      if (!smithing || root.querySelector('dialog[open]') || smith.scrollHeight <= smith.clientHeight + 1) return frame.scroll(px);
      smith.scrollTop += px;
      return true;
    },
  };
}
