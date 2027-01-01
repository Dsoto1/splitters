import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HomeEntry, HomeOptions, HomePage, QuickChoice } from '../src/frontend/design/home.ts';
import { PAD } from '../src/inputMode.ts';
import { body, El, page, pageDom } from './pageDom.ts';

/**
 * Home beyond its looks (design/home.ts): where each entry leads, Quick Match's choices in the list's place, the keys and a controller through all of it,
 * the match one press away said as it is, what is said once.
 */
let module: typeof import('../src/frontend/design/home.ts');
const acts = { go: vi.fn(), play: vi.fn(), split: vi.fn(), online: vi.fn(), story: vi.fn(), characters: vi.fn(), mapmaker: vi.fn(), again: vi.fn(), tdm: vi.fn(), pick: vi.fn(), direct: vi.fn(), options: vi.fn(), profile: vi.fn(), tutorial: vi.fn(), practice: vi.fn(), signIn: vi.fn(), closed: vi.fn(), later: vi.fn() };
let splitHere = true;
let kept: { at: number; on?: string };
let account = { text: 'Guest', place: 'Playing locally', wants: false };
let name = 'Player 1';
const entry = (key: 'go' | 'play' | 'split' | 'online' | 'story' | 'characters' | 'mapmaker', label: string, group: HomeEntry['group'], shown?: () => boolean): HomeEntry => ({ id: `nav-${key}`, label, sign: 'grid', tip: `${label}: a tip`, group, act: acts[key], shown });
const ENTRIES = [entry('go', 'Quick Match', 'play'), entry('play', 'Custom Match', 'play'), entry('split', 'Split Screen', 'play', () => splitHere), entry('online', 'Online', 'play'), entry('story', 'Story', 'more'), entry('characters', 'Collection', 'more'), entry('mapmaker', 'MapMaker', 'more')];
let shown: HomePage | null = null;
const svg = () => new El('svg') as unknown as SVGElement;
const open = (o: Partial<HomeOptions> = {}, picking = false): HomePage => {
  const turn = vi.fn((to: boolean) => shown!.quick(to));
  shown = module.home({
    entries: ENTRIES,
    kept,
    art: { src: 'balam.webp', name: 'Balam Nightclaw', face: 72 },
    player: () => ({ name, level: 4, picture: Promise.resolve('me.webp'), open: acts.profile }),
    account: () => account,
    options: acts.options,
    signIn: () => null,
    direct: { id: 'home-again', tag: 'Play again', sign: 'again', map: 'Sandgate', picture: new El('div') as unknown as HTMLElement, start: 'Start Team Deathmatch', about: '8v8 · vs bots', tip: 'Again', act: acts.direct },
    quick: {
      open: picking,
      choices: (): QuickChoice[] => [
        { id: 'qp-again', label: 'Play again', about: 'Team Deathmatch · Sandgate · 8v8', sign: svg(), data: { again: 'core.tdm', map: 'sandgate' }, act: acts.again },
        { id: 'qp-tdm', label: 'Team Deathmatch', about: 'Canyon · 8v8', sign: svg(), data: { mode: 'core.tdm', map: 'canyon' }, act: acts.tdm },
        { id: 'qp-ctf', label: 'Capture the Flag', about: 'No map for it here', sign: svg(), data: { mode: 'core.ctf' }, act: null },
        { id: 'qp-pick', label: 'Pick map and rules', about: 'Any map', sign: svg(), act: acts.pick },
      ],
      note: () => 'A match against bots, on a map picked for you.',
      first: () => 'qp-again',
      tutorial: acts.tutorial,
      practice: acts.practice,
      turn,
    },
    version: '0.29.0',
    news: 'What is new.',
    privacy: '/privacy/',
    note: null,
    ...o,
  });
  body.replaceChildren(shown.root as unknown as El);
  return shown;
};
const press = (p: HomePage, key: string, more: Partial<KeyboardEvent> = {}): { took: boolean; kept: boolean } => {
  const preventDefault = vi.fn();
  const took = p.key({ key, code: '', target: page.activeElement, preventDefault, ...more } as unknown as KeyboardEvent);
  return { took, kept: preventDefault.mock.calls.length > 0 };
};
const $ = (s: string): El => body.querySelector(s)!;
const words = (e: El): string => e.textContent as string;
const lit = (): string[] => body.querySelectorAll('.h-nav .on').map((b) => b.id);
const at = (): string => page.activeElement?.id ?? '';

beforeAll(async () => {
  pageDom();
  module = await import('../src/frontend/design/home.ts');
}, 60_000);
beforeEach(() => {
  for (const f of Object.values(acts)) f.mockReset();
  body.replaceChildren();
  page.activeElement = body;
  kept = { at: 0 };
  splitHere = true;
  account = { text: 'Guest', place: 'Playing locally', wants: false };
  name = 'Player 1';
});

describe('where to go', () => {
  it('one list: Quick Match first, then the other ways to play, then Story, the Collection and MapMaker; each leads where it says', () => {
    open();
    expect($('.h-nav').querySelectorAll('button').map((b) => words(b.querySelector('b')!))).toEqual(['Quick Match', 'Custom Match', 'Split Screen', 'Online', 'Story', 'Collection', 'MapMaker']);
    expect(lit()).toEqual(['nav-go']);
    for (const x of ENTRIES) $(`#${x.id}`).click();
    for (const k of ['go', 'play', 'split', 'online', 'story', 'characters', 'mapmaker'] as const) expect(acts[k], k).toHaveBeenCalledTimes(1);
    expect(lit()).toEqual(['nav-mapmaker']);
  });

  it('up and down go round it, over what isn’t offered here; the one lit is kept for the next time', () => {
    splitHere = false;
    const p = open();
    p.focus();
    expect(at()).toBe('nav-go');
    const way: string[] = [];
    for (let i = 0; i < 6; i++) way.push((press(p, 'ArrowDown'), at()));
    expect(way).toEqual(['nav-play', 'nav-online', 'nav-story', 'nav-characters', 'nav-mapmaker', 'nav-go']);
    press(p, 'ArrowUp');
    expect(at()).toBe('nav-mapmaker');
    // (Drawn anew, as after a match: the same one.)
    const again = open();
    again.focus();
    expect(at()).toBe('nav-mapmaker');
    expect(lit()).toEqual(['nav-mapmaker']);
  });

  it('the mouse over an entry takes the focus along with the light, so Enter opens the one lit; not from the player or the match', () => {
    open().focus();
    $('#nav-online').dispatch('mouseenter');
    expect([lit(), at()]).toEqual([['nav-online'], 'nav-online']);
    $('#profile-badge').focus();
    $('#nav-story').dispatch('mouseenter');
    expect([lit(), at()]).toEqual([['nav-story'], 'profile-badge']);
  });

  it('split screen comes and goes with a controller: gone while it is the one lit, the next one is', () => {
    const p = open();
    p.focus();
    press(p, 'ArrowDown');
    press(p, 'ArrowDown');
    expect(at()).toBe('nav-split');
    splitHere = false;
    p.again();
    expect($('#nav-split').hidden).toBe(true);
    expect(at()).toBe('nav-online');
    splitHere = true;
    p.again();
    expect($('#nav-split').hidden).toBe(false);
  });

  it('Q and E, LB and RB: from the ways to play to the rest and back', () => {
    const p = open();
    p.focus();
    p.step(1);
    expect(at()).toBe('nav-story');
    p.step(1);
    expect(at()).toBe('nav-go');
    p.pad(PAD.lb);
    expect(at()).toBe('nav-story');
  });

  it('Enter opens the one lit from anywhere on the page, once: held down it does nothing more; on another button or a link it is that one’s', () => {
    const p = open();
    press(p, 'ArrowDown');
    page.activeElement = body;
    expect(press(p, 'Enter')).toEqual({ took: true, kept: true });
    expect(acts.play).toHaveBeenCalledTimes(1);
    expect(press(p, 'Enter', { repeat: true })).toEqual({ took: true, kept: true });
    expect(acts.play).toHaveBeenCalledTimes(1);
    // (The browser presses the button in focus itself; held, it would press it again and again.)
    page.activeElement = $('#home-again');
    expect(press(p, 'Enter')).toEqual({ took: false, kept: false });
    expect(press(p, 'Enter', { repeat: true })).toEqual({ took: true, kept: true });
    page.activeElement = $('.h-links').querySelector('a');
    expect(press(p, 'Enter')).toEqual({ took: false, kept: false });
    expect(acts.play).toHaveBeenCalledTimes(1);
  });

  it('P is the Collection, O the options; with Ctrl they are the browser’s', () => {
    const p = open();
    expect(press(p, 'p', { ctrlKey: true }).took).toBe(false);
    press(p, 'p');
    press(p, 'O');
    expect(acts.characters).toHaveBeenCalledTimes(1);
    expect(acts.options).toHaveBeenCalledTimes(1);
  });
});

describe('Quick Match’s choices', () => {
  it('stand in the list’s place: the first one in focus, a mode without a map can’t be had; pressed again Quick Match puts them away', () => {
    const p = open();
    p.quick(true);
    expect(shown!.root.classList.contains('picking')).toBe(true);
    expect($('#nav-go').getAttribute('aria-expanded')).toBe('true');
    expect(at()).toBe('qp-again');
    expect($('#quick-play').querySelectorAll('.qp-mode').map((b) => [b.id, words(b.querySelector('b')!), words(b.querySelector('small')!)])).toEqual([
      ['qp-again', 'Play again', 'Team Deathmatch · Sandgate · 8v8'],
      ['qp-tdm', 'Team Deathmatch', 'Canyon · 8v8'],
      ['qp-ctf', 'Capture the Flag', 'No map for it here'],
      ['qp-pick', 'Pick map and rules', 'Any map'],
    ]);
    expect(($('#qp-ctf') as unknown as { disabled: boolean }).disabled).toBe(true);
    expect([$('#qp-again').dataset.map, $('#qp-tdm').dataset.mode]).toEqual(['sandgate', 'core.tdm']);
    $('#qp-tdm').click();
    expect(acts.tdm).toHaveBeenCalledTimes(1);
    $('#nav-go').click();
    expect(acts.go).not.toHaveBeenCalled();
    expect($('#quick-play')).toBeNull();
    expect(at()).toBe('nav-go');
  });

  it('the arrows and the d-pad go through them; the Enter that opened them, still held, starts none; Escape is the menu’s', () => {
    const p = open({}, true);
    p.focus();
    expect(press(p, 'Enter', { repeat: true })).toEqual({ took: true, kept: true });
    expect(press(p, 'Enter')).toEqual({ took: false, kept: false });
    expect(press(p, 'Escape').took).toBe(false);
    const way: string[] = [];
    for (const k of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown']) way.push((press(p, k), at()));
    // (The one that can't be had is passed over.)
    expect(way).toEqual(['qp-tdm', 'qp-pick', 'qp-tutorial', 'qp-practice', 'qp-again']);
    p.pad(PAD.up);
    expect(at()).toBe('qp-practice');
    p.pad(PAD.a);
    expect(acts.practice).toHaveBeenCalledTimes(1);
    // (Q and E leave them open.)
    p.step(1);
    expect(shown!.root.classList.contains('picking')).toBe(true);
    p.pad(PAD.b);
    expect(shown!.root.classList.contains('picking')).toBe(false);
  });
});

describe('a controller', () => {
  it('up and down in the list, A opens, X the Collection, Y the profile, Menu the options; B is the menu’s', () => {
    const p = open();
    p.pad(PAD.down);
    p.pad(PAD.a);
    expect(acts.play).toHaveBeenCalledTimes(1);
    p.pad(PAD.x);
    p.pad(PAD.y);
    p.pad(PAD.start);
    expect([acts.characters, acts.profile, acts.options].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
    expect(p.pad(PAD.b)).toBe(false);
  });

  it('left and right leave the list for what stands there: the match one press away, who plays', () => {
    const p = open();
    const place = (id: string, left: number, top: number, width = 200, height = 40) => ($(`#${id}`).spot = { left, top, width, height });
    ENTRIES.forEach((x, i) => place(x.id, 60, 260 + i * 60));
    place('home-again', 1170, 560, 370, 230);
    place('nav-options', 1300, 20, 40);
    place('profile-badge', 1400, 20, 150);
    for (const id of ['news']) place(id, 300, 850, 60, 20);
    p.focus();
    for (let i = 0; i < 6; i++) p.pad(PAD.down);
    expect(at()).toBe('nav-mapmaker');
    p.pad(PAD.right);
    expect(at()).toBe('home-again');
    p.pad(PAD.a);
    expect(acts.direct).toHaveBeenCalledTimes(1);
    p.pad(PAD.up);
    expect(['nav-options', 'profile-badge']).toContain(at());
  });

  it('reaches the Privacy link in the footer, and comes back from it', () => {
    const p = open();
    const place = (e: El, left: number, top: number, width = 200, height = 40) => (e.spot = { left, top, width, height });
    ENTRIES.forEach((x, i) => place($(`#${x.id}`), 60, 260 + i * 60));
    const privacy = body.querySelectorAll('a').find((a) => words(a) === 'Privacy')!;
    place($('#news'), 300, 850, 60, 20);
    place(privacy, 380, 850, 60, 20);
    place($('#home-again'), 1170, 560, 370, 230);
    $('#news').focus();
    p.pad(PAD.right);
    expect(page.activeElement === privacy).toBe(true);
    p.pad(PAD.left);
    expect(at()).toBe('news');
  });

  it('back from Options or the Profile stands on what opened them, not on an entry of the list', () => {
    for (const id of ['nav-options', 'profile-badge']) {
      open();
      $(`#${id}`).focus();
      open().focus();
      expect(at()).toBe(id);
      // (On in the list from there, the list has it again.)
      $('#nav-story').focus();
      open().focus();
      expect(at()).toBe('nav-story');
    }
  });
});

describe('who plays, the match one press away, what is said once', () => {
  it('the match says its mode, its map, its size and against whom, read out as one', () => {
    open();
    expect($('#home-again').getAttribute('aria-label')).toBe('Play again: Start Team Deathmatch, Sandgate, 8v8 · vs bots');
    expect(words($('.h-start'))).toBe('Start Team Deathmatch8v8 · vs bots');
    // (How many letters the map's name has: a long one is set smaller, home.css.)
    expect($('.h-map').style['--h-letters']).toBe('8');
    // (Where the face ends in the painting; and one that a phone's title would lie over is moved beside it.)
    expect([$('.h-art').className, $('.h-art').style['--h-face']]).toEqual(['h-art', '72']);
    open({ art: { src: 'badger.webp', name: 'Badge Burrows', face: 78, beside: true } });
    expect([$('.h-art').className, $('.h-art').style['--h-face']]).toEqual(['h-art h-beside', '78']);
  });

  it('who plays is drawn again as the profile arrives, and nothing else is; what the account wants stands in the level’s place', () => {
    const p = open();
    const list = $('.h-nav');
    expect(words($('#profile-badge'))).toBe('Player 1Level 04');
    expect($('#profile-badge').title).toBe('Profile: Player 1, level 4 (Guest). Controller Y');
    expect(words($('.d-place'))).toBe('Playing locallyv0.29.0');
    name = 'Balam';
    account = { text: 'Pick a username', place: 'Signed in', wants: true };
    p.again();
    expect(words($('#profile-badge'))).toBe('BalamPick a username');
    expect(words($('.d-place'))).toBe('Signed inv0.29.0');
    expect($('.h-nav')).toBe(list);
  });

  it('an account found while the page is up: Sign in goes, and whoever stood on the player still does', () => {
    let known = false;
    const p = open({ signIn: () => (known ? null : acts.signIn) });
    expect($('#sign-in')).toBeTruthy();
    $('#profile-badge').focus();
    known = true;
    p.again();
    expect($('#sign-in')).toBeNull();
    expect(page.activeElement === $('#profile-badge')).toBe(true);
  });

  it('Sign in only while there is somewhere to; the news in a window; the page on your data in a tab of its own', () => {
    open();
    expect($('#sign-in')).toBeNull();
    $('#news').click();
    expect(words($('#news-card'))).toContain('What is new.');
    const privacy = $('.h-links').querySelector('a')! as unknown as { href: string; target: string };
    expect([privacy.href, privacy.target]).toEqual(['/privacy/', '_blank']);
    open({ signIn: () => acts.signIn });
    $('#sign-in').click();
    expect(acts.signIn).toHaveBeenCalledTimes(1);
  });

  it('a painting that doesn’t come: no name over the empty ground, and it is asked for again the next time Home is drawn', () => {
    open();
    const first = $('.h-art img');
    expect(words($('.h-star'))).toBe('FeaturedBalam Nightclaw');
    open();
    expect($('.h-art img') === first).toBe(true);
    first.dispatch('error');
    expect(body.querySelector('.h-star')).toBeNull();
    expect(body.querySelector('.h-art img')).toBeNull();
    open();
    expect($('.h-art img') === first).toBe(false);
    expect(words($('.h-star'))).toBe('FeaturedBalam Nightclaw');
  });

  it('the painting, kept from one Home to the next, holds on to the last page only', () => {
    const art = { src: 'kept.webp', name: 'Balam Nightclaw', face: 72 };
    open({ art });
    const img = $('.h-art img') as unknown as { listeners: Map<string, unknown[]> };
    const first = img.listeners.get('error')!.length;
    for (let i = 0; i < 5; i++) open({ art });
    expect($('.h-art img') as unknown === img).toBe(true);
    expect(img.listeners.get('error')).toHaveLength(first);
  });

  it('the painting of who you play as that doesn’t come: Balam’s in its place, with their name, and never the empty ground again while it is asked for', () => {
    const asked: El[] = [];
    vi.stubGlobal('Image', class extends El {
      constructor() {
        super('img');
        asked.push(this);
      }
    });
    const art = { src: 'field-medic.webp', name: 'Field Medic', face: 60, beside: true, other: { src: 'balam-again.webp', name: 'Balam Nightclaw', face: 72 } };
    const src = (e: El) => (e as unknown as HTMLImageElement).src;
    const stands = () => [src($('.h-art img')), words($('.h-star b')), $('.h-art').style['--h-face'], $('.h-art').classList.contains('h-beside')];
    open({ art });
    expect(stands()).toEqual(['field-medic.webp', 'Field Medic', '60', true]);
    $('.h-art img').dispatch('error');
    expect(stands()).toEqual(['balam-again.webp', 'Balam Nightclaw', '72', false]);
    // Home drawn again: Balam's at once, and theirs asked for beside it; once it is there, the next Home has it.
    open({ art });
    expect(stands()).toEqual(['balam-again.webp', 'Balam Nightclaw', '72', false]);
    expect(asked.map(src)).toEqual(['field-medic.webp']);
    asked[0]!.dispatch('load');
    open({ art });
    expect(stands()).toEqual(['field-medic.webp', 'Field Medic', '60', true]);
    // Neither comes: nobody's name over the empty ground.
    $('.h-art img').dispatch('error');
    $('.h-art img').dispatch('error');
    expect(body.querySelector('.h-art img')).toBeNull();
    expect(body.querySelector('.h-star')).toBeNull();
  });

  it('a first visit: the tutorial or not now, and then the painting’s name again', () => {
    open({ note: { label: 'New here?', text: 'New here? A short tutorial.', offer: { start: acts.tutorial, later: acts.later }, close: acts.closed } });
    expect(shown!.root.classList.contains('first-visit')).toBe(true);
    expect($('#setup-note-close')).toBeNull();
    expect($('#setup-note-options')).toBeNull();
    $('#first-run-start').click();
    expect(acts.tutorial).toHaveBeenCalledTimes(1);
    $('#first-run-dismiss').click();
    expect(acts.later).toHaveBeenCalledTimes(1);
    expect($('#setup-note')).toBeNull();
    expect(shown!.root.classList.contains('first-visit')).toBe(false);
  });

  it('what was set up for this device: Change in Options, or close it', () => {
    const options = vi.fn();
    open({ note: { label: 'Set up for this device', text: 'Set up for a phone.', options, close: acts.closed } });
    $('#setup-note-options').click();
    expect(options).toHaveBeenCalledTimes(1);
    $('#setup-note-close').focus();
    $('#setup-note-close').click();
    expect(acts.closed).toHaveBeenCalledTimes(1);
    expect($('#setup-note')).toBeNull();
    // (It was closed from the keyboard: the keys go on in the list.)
    expect((page.activeElement as El).id).toBe('nav-go');
  });

  it('no id twice, with the choices open, a note, the news', () => {
    const doubled = () => body.all().flatMap((e) => (e instanceof El && e.id ? [e.id] : [])).filter((id, i, ids) => ids.indexOf(id) !== i);
    open({ note: { label: 'New here?', text: 'New here? A short tutorial.', offer: { start: acts.tutorial, later: acts.later }, close: acts.closed }, signIn: () => acts.signIn });
    expect(doubled()).toEqual([]);
    $('#nav-go').click();
    shown!.quick(true);
    expect($('#quick-play')).toBeTruthy();
    expect(doubled()).toEqual([]);
    $('#news').click();
    expect(doubled()).toEqual([]);
    shown!.again();
    expect(doubled()).toEqual([]);
  });
});
