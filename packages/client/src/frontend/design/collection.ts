import { PAD } from '../../inputMode.ts';
import type { MenuScene } from '../menuScene.ts';
import type { PortraitRenderer } from '../portraits.ts';
import { el } from '../setupControls.ts';
import { characterCard, type Lock } from './characterCard.ts';
import { CHARACTER_ART } from './characterArt.generated.ts';
import { characterList, tileOf, type CharacterSection } from './characterList.ts';
import { collectionFrame } from './collectionFrame.ts';
import type { HeaderOptions } from './parts.ts';
import type { PickKept } from './pickList.ts';
import { Stage, artUrl } from './stage.ts';
import type { MatchNow } from './startKit.ts';

/**
 * Collection, the page of the characters, as the owner's pictures have it (docs/design/2026-12-24-collection-brief.md): the portraits at the left
 * (characterList.ts), beside them the one shown, live, before their painting (stage.ts), and who they are (characterCard.ts); round them the frame that
 * the Armory has too (collectionFrame.ts). Showing someone changes nothing; only EQUIP, a double-click or a second Enter makes them yours. Its own
 * chunk: who there is, whose look you have, what is still locked and what a pick does are the front end's (frontEnd.ts, characters).
 */
export interface CollectionOptions extends Pick<HeaderOptions, 'home' | 'back' | 'player'> {
  scene: MenuScene;
  portraits: PortraitRenderer;
  /** The game's canvas into `host`; null: back over the window. */
  place(host: HTMLElement | null): void;
  sections: readonly CharacterSection[];
  /** Whose look you play in. */
  yours: string;
  /** Who was shown on this page before (its own redraw), else null: yours. */
  shown: string | null;
  /** The search and Favourites only: the page writes them, the front end keeps them. */
  kept: PickKept;
  /** Whom a match unlocked lately, newest first (recentUnlocks.ts). */
  recent: readonly string[];
  name(look: string): string;
  /** Null: they can be played. */
  lock(look: string): Lock | null;
  /** Whether a variant can be played. */
  open(look: string): boolean;
  match: MatchNow;
  /** Someone is shown now. */
  looked(look: string): void;
  /** Play as them, and back to where this page was opened from (or say why not). */
  equip(look: string): void;
  armory(weapon?: string): void;
  /** Aborted as the page goes. */
  gone: AbortSignal;
}

export interface CollectionPage {
  root: HTMLElement;
  leave(): void;
  /** The next or previous section (Q and E, LB and RB). */
  step(dir: 1 | -1): void;
  /** A key, a controller's button, its right stick: whether the page took it. */
  key(e: KeyboardEvent): boolean;
  pad(button: number): boolean;
  scroll(px: number): boolean;
  /** Say who this is without showing them (the browser tests read every one's words). */
  tell(look: string): void;
}

export function collection(o: CollectionOptions): CollectionPage {
  const { scene } = o;
  let shown = o.shown ?? o.yours;
  /** Someone was picked to be looked at: Enter (or A) once more plays as them. */
  let picked = o.shown;
  const sectionOf = new Map(o.sections.flatMap((s) => s.looks.map((l) => [l.id, s.label] as const)));

  const show = (look: string) => {
    picked = look;
    if (look === shown) return void o.looked(look);
    shown = look;
    o.looked(look);
    scene.setLook(look);
    stage.show(look);
    list.show(look);
    tell(look);
  };
  const tell = (look: string) => {
    // (Rio's beak: his words begin lower, as drawn.)
    frame.main.classList.toggle('c-lower', !!CHARACTER_ART[look]?.low);
    const play = card.show(look);
    if (play) frame.bar.show(card.again(look, 'char-choose-again'), play);
    else frame.bar.none();
  };

  /** They may be next: their figure's files and their painting ahead. */
  const soon = (look: string, near: string[] = []) => {
    scene.prefetch(look, near);
    stage.warm(look);
  };

  const stage = new Stage({ scene, place: o.place, closeUp: (look, wanted) => o.portraits.still(look, wanted) });
  const list = characterList({
    sections: o.sections,
    portraits: o.portraits,
    yours: o.yours,
    lock: o.lock,
    kept: o.kept,
    recent: o.recent,
    press(look, again) {
      frame.finding(false);
      if (again && picked === look) o.equip(look);
      else show(look);
    },
    soon,
    finding: (on) => frame.finding(on),
    host: () => frame.root,
    painted: () => stage.painted,
  });
  const card = characterCard({
    name: o.name,
    // (A variant is listed where its base is.)
    section: (look) => sectionOf.get(tileOf(look)) ?? '',
    yours: o.yours,
    lock: o.lock,
    open: o.open,
    match: o.match,
    look: show,
    meet(look) {
      show(look);
      list.bring();
    },
    soon,
    equip: o.equip,
    armory: o.armory,
    host: () => frame.root,
    gone: o.gone,
  });
  // (Someone painted is painted in the header too: the square the list shows them with; their portrait where that doesn't come, as there.)
  const painted = CHARACTER_ART[o.yours];
  const you = painted ? { ...o.player, picture: Promise.resolve(artUrl(painted.tile)), or: o.player.picture } : o.player;
  const frame = collectionFrame({
    ...o,
    player: you,
    tab: 'Characters',
    other: { id: 'char-tab-armory', tip: 'Every weapon, and your loadout', open: () => o.armory() },
    one: 'Character',
    bar: 'char-bar',
    list,
    stage,
    card: card.box,
    take: () => !!picked && (o.equip(picked), true),
  });
  // The loading bar under the figure's feet while they load (menuScene.ts places it and fills it).
  const loading = el('div', { class: 'char-loadbar', id: 'char-loadbar', ariaHidden: 'true' }, el('i'));
  frame.root.append(loading);
  scene.setLoadBar(loading);
  stage.show(shown);
  list.show(shown);
  tell(shown);

  return {
    root: frame.root,
    step: list.step,
    tell,
    leave() {
      frame.leave();
      o.portraits.rest();
    },
    key: frame.key,
    pad: (button) => (button === PAD.x ? (list.openSections(), true) : frame.pad(button)),
    scroll: frame.scroll,
  };
}
