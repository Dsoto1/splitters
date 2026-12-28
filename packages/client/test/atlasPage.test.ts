import { readFileSync } from 'node:fs';
import { emptyProgress, readCampaign, recordWin, type CampaignData, type CampaignProgress } from '@tiletrigger/shared';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AtlasKept, AtlasOptions, AtlasPage } from '../src/frontend/design/atlas.ts';
import { PAD } from '../src/inputMode.ts';
import { body, El, made, page, pageDom } from './pageDom.ts';

/**
 * Story's page beyond its looks (design/atlas.ts, atlasRows.ts): what is chosen stays chosen, a sealed mission says how it opens and not what it is, one
 * press starts one match, the keys and a controller go through all of it, and it is the same page wherever the unlocks stand.
 */
const CAMPAIGN = readCampaign(JSON.parse(readFileSync(new URL('../../../content/campaign.json', import.meta.url), 'utf8')));
const [SECTOR, OTHER] = CAMPAIGN.sectors as [CampaignData['sectors'][number], CampaignData['sectors'][number]];
const [M1, M2, M3] = SECTOR.maps.map((m) => m.map) as [string, string, string];
const winning = (...wins: string[]): CampaignProgress => wins.reduce((p, map) => recordWin(p, CAMPAIGN, SECTOR.id, map).progress, emptyProgress());

let module: typeof import('../src/frontend/design/atlas.ts');
let rowsModule: typeof import('../src/frontend/design/atlasRows.ts');
let kept: AtlasKept;
const launch = vi.fn<AtlasOptions['launch']>();
const home = vi.fn();
const open = (progress: CampaignProgress = emptyProgress(), o: Partial<AtlasOptions> = {}): AtlasPage & { root: HTMLElement & El } => {
  const p = module.atlas({
    home,
    player: { name: 'Player 1', level: 4, picture: Promise.resolve('me.webp'), open: vi.fn() },
    data: CAMPAIGN,
    progress,
    kept,
    map: (key) => ({ name: `Map ${key}`, modes: ['core.tdm', 'core.deathmatch'], picture: `shots/${key}.jpg`, hour: 6, recommended: () => 12 }),
    someone: (id) => ({ name: `Someone ${id}`, picture: Promise.resolve(`${id}.webp`) }),
    most: 64,
    skill: { now: 'easy', why: 'Your first three are against Easy bots.' },
    launch,
    ...o,
  });
  body.replaceChildren(p.root as unknown as El);
  return p as never;
};
const press = (p: AtlasPage, key: string, more: Partial<KeyboardEvent> = {}) => p.key({ key, target: page.activeElement, preventDefault: () => undefined, ...more } as unknown as KeyboardEvent);
const $ = (s: string): El => body.querySelector(s)!;
const words = (e: El): string => e.textContent as string;
/** A mission's card, and all of a sector's. */
const card = (n: number, of: string = SECTOR.id): El => $(`#story-mission-${of}-${n}`);
const cards = (of: string = SECTOR.id): El[] => $(`#story-sector-${of}`).querySelectorAll('.t-mission');
/** Everything won in these sectors. */
const repaired = (...ids: string[]): CampaignProgress => CAMPAIGN.sectors.filter((s) => ids.includes(s.id)).reduce((p, s) => s.maps.reduce((q, m) => recordWin(q, CAMPAIGN, s.id, m.map).progress, p), emptyProgress());
/** All that is said on the page, also to a screen reader and at the pointer. */
const said = (): string => body.querySelectorAll('button, i, span, b, img, small, p, h2, h3, em, div, section').map((e) => [e.id, e.title, words(e), e.getAttribute('aria-label'), (e as unknown as { ariaLabel?: string }).ariaLabel, (e as unknown as { src?: string }).src].join(' ')).join('\n');
/** The page's boxes as they lie in a window: rows of cards, the briefing at their right (the page is drawn anew with every choice). */
const lay = (): void => {
  body.querySelectorAll('.t-lane').forEach((l, row) => l.querySelectorAll('.t-mission').forEach((c, i) => (c.spot = { left: 100 + i * 200, top: 100 + row * 200, width: 190, height: 180 })));
  body.querySelectorAll('.t-panel button').forEach((b, i) => (b.spot = { left: 1000, top: 100 + i * 60, width: 400, height: 50 }));
  $('#story-log').spot = { left: 700, top: 20, width: 100, height: 30 };
  for (const b of body.querySelectorAll('.d-head button')) b.spot = { left: 0, top: -80, width: 60, height: 40 };
};
const walk = (p: AtlasPage, ...keys: string[]): void => keys.forEach((k) => (lay(), press(p, k)));

beforeAll(async () => {
  pageDom();
  module = await import('../src/frontend/design/atlas.ts');
  rowsModule = await import('../src/frontend/design/atlasRows.ts');
});
beforeEach(() => {
  body.replaceChildren();
  page.activeElement = body;
  kept = module.atlasKept();
  launch.mockReset().mockResolvedValue(undefined);
  home.mockReset();
});

describe('a sector’s missions', () => {
  it('a new player: every sector a row, its first mission open, the others sealed, with nothing of theirs on the page', () => {
    open();
    expect(body.querySelectorAll('.t-lane').map((l) => l.id)).toEqual(CAMPAIGN.sectors.map((s) => `story-sector-${s.id}`));
    for (const s of CAMPAIGN.sectors) expect(cards(s.id).map((c) => c.classList.contains('locked'))).toEqual(s.maps.map((_, i) => i > 0));
    expect(card(1).getAttribute('aria-pressed')).toBe('true');
    expect(words($('.t-name'))).toBe(`Map ${M1}`);
    expect($(`#story-launch-${M1}`)).toBeTruthy();
    const sealed = CAMPAIGN.sectors.flatMap((s) => s.maps.slice(1).flatMap((m) => [m.map, m.unlock]));
    // (Someone may be known already from elsewhere: who fights at one's side.)
    const open_ = CAMPAIGN.sectors.flatMap((s) => [s.maps[0]!.unlock, ...s.expedition.allies]);
    for (const x of sealed.filter((id) => !open_.includes(id))) expect(said()).not.toMatch(new RegExp(`\\b${x.replace('.', '\\.')}\\b`));
    // (How it opens: on it and read out.)
    expect(words(card(2))).toContain('Win mission 1 first.');
    expect((card(2) as unknown as { ariaLabel: string }).ariaLabel).toBe('Mission 2, sealed. Win mission 1 first.');
    card(2).click();
    expect(words($('.t-name'))).toBe(`Map ${M1}`);
  });

  it('behind it the open mission’s map, the larger picture, the card’s where that one can’t be had; for a sealed one none is asked for', () => {
    const map: AtlasOptions['map'] = (key) => ({ name: key, modes: ['core.tdm'], picture: `shots/${key}.jpg`, wide: `story/${key}.webp`, hour: 6, recommended: () => 12 });
    made.length = 0;
    open(winning(M1), { map });
    // (The cards' own pictures are of class t-shot.)
    const pictures = () => made.filter((e) => /^(story|shots)\//.test((e as unknown as { src?: string }).src ?? '') && !e.classList.contains('t-shot')) as (El & { src: string })[];
    const behind = () => $('.t-scene').querySelectorAll('img').map((i) => (i as unknown as { src: string }).src);
    expect(pictures().map((i) => i.src)).toEqual([`story/${M2}.webp`]);
    // (Nothing until it is there.)
    expect(behind()).toEqual([]);
    pictures()[0]!.dispatch('load');
    expect(behind()).toEqual([`story/${M2}.webp`]);
    // The first mission's can't be had: its card's, and the second's stays till then.
    card(1).click();
    pictures().at(-1)!.dispatch('error');
    expect(pictures().map((i) => i.src).slice(1)).toEqual([`story/${M1}.webp`, `shots/${M1}.jpg`]);
    expect(behind()).toEqual([`story/${M2}.webp`]);
    pictures().at(-1)!.dispatch('load');
    expect(behind()).toEqual([`shots/${M1}.jpg`]);
    // Neither of the two: nothing behind the words, no broken picture.
    card(2).click();
    for (let i = 0; i < 2; i++) pictures().at(-1)!.dispatch('error');
    expect(behind()).toEqual([]);
    expect(made.some((e) => ((e as unknown as { src?: string }).src ?? '').includes(M3))).toBe(false);
  });

  it('whom a win unlocks is named in full; three and more in smaller letters, so that the button under them stays whole', () => {
    open(winning(M1, M2));
    const who = $('.t-prize');
    expect(words(who).split(',').length).toBeGreaterThan(2);
    for (const id of SECTOR.rewards) expect(words(who)).toContain(`Someone ${id}`);
    expect(who.classList.contains('many')).toBe(true);
    card(1).click();
    expect(words($('.t-prize')).split(',')).toHaveLength(1);
    expect($('.t-prize').classList.contains('many')).toBe(false);
  });

  it('one press starts one match, with the difficulty shown, however often it is pressed while the map loads', async () => {
    let done: () => void = () => undefined;
    launch.mockReturnValue(new Promise((r) => (done = r)));
    open();
    for (let i = 0; i < 3; i++) $('.t-panel .t-start').click();
    expect(launch.mock.calls).toEqual([[SECTOR.id, M1, 'easy']]);
    done();
    await new Promise((r) => setTimeout(r));
    $('.t-panel .t-start').click();
    expect(launch).toHaveBeenCalledTimes(2);
  });

  it('a card pressed is the chosen one and starts nothing; the chosen one pressed by a key or the controller starts, by a finger or the mouse it does not', () => {
    open(winning(M1));
    const by = (e: El, detail: number) => e.dispatch('click', { detail });
    by(card(1), 0);
    expect(words($('.t-name'))).toBe(`Map ${M1}`);
    by(card(1), 1);
    expect(launch).not.toHaveBeenCalled();
    by(card(1), 0);
    expect(launch.mock.calls).toEqual([[SECTOR.id, M1, 'easy']]);
    by(card(3), 0);
    expect(launch).toHaveBeenCalledTimes(1);
  });

  it('the Enter that opened the page starts nothing; the next one does', () => {
    const p = open();
    expect(press(p, 'Enter', { repeat: true })).toBe(true);
    expect(launch).not.toHaveBeenCalled();
    press(p, 'Enter');
    expect(launch).toHaveBeenCalledTimes(1);
  });

  it('1 2 3 and the triggers set the difficulty, ← → on its own buttons, from Easy no further down; it stays for the visit, and the line for new players goes', () => {
    const p = open();
    expect(words($('.t-why'))).toBe('Your first three are against Easy bots.');
    p.pad(PAD.lt);
    expect(kept.skill).toBeNull();
    p.pad(PAD.rt);
    expect(kept.skill).toBe('normal');
    press(p, '3');
    p.pad(PAD.rt);
    expect(kept.skill).toBe('hard');
    expect($('#story-skill-hard').getAttribute('aria-pressed')).toBe('true');
    expect(body.querySelector('.t-why')).toBeNull();
    $('#story-skill-hard').focus();
    press(p, 'ArrowLeft');
    expect(kept.skill).toBe('normal');
    expect(page.activeElement).toBe($('#story-skill-normal'));
    press(p, 'ArrowRight');
    open();
    $('.t-panel .t-start').click();
    expect(launch.mock.calls[0]![2]).toBe('hard');
  });

  it('what is in focus is in focus still when another mission is chosen', () => {
    open(winning(M1));
    expect(words($('.t-name'))).toBe(`Map ${M2}`);
    $('.t-panel .t-start').focus();
    card(1).click();
    expect(page.activeElement).toBe($(`#story-launch-${M1}`));
    expect(words($('.t-panel .t-start'))).toContain('Replay mission');
    card(2).focus();
    card(2).click();
    expect(page.activeElement).toBe(card(2));
    expect(card(2).getAttribute('aria-pressed')).toBe('true');
    expect(card(1).getAttribute('aria-pressed')).toBe('false');
  });
});

describe('every sector', () => {
  it('the arrows and the d-pad walk the cards, from the chosen one, over the sealed ones: a mission reached is chosen, a sealed one only looked at', () => {
    const p = open(winning(M1));
    walk(p, 'ArrowLeft');
    expect([page.activeElement === card(1), words($('.t-name'))]).toEqual([true, `Map ${M1}`]);
    walk(p, 'ArrowRight', 'ArrowRight');
    expect([page.activeElement === card(3), words($('.t-name'))]).toEqual([true, `Map ${M2}`]);
    walk(p, 'ArrowDown');
    // (The row below: its third is sealed as well, its first is not.)
    expect(page.activeElement).toBe(card(3, OTHER.id));
    expect([kept.place, kept.mission]).toEqual([SECTOR.id, 2]);
    lay();
    p.pad(PAD.left);
    lay();
    p.pad(PAD.left);
    expect(page.activeElement).toBe(card(1, OTHER.id));
    expect([kept.place, kept.mission]).toEqual([OTHER.id, 1]);
    expect(words($('.t-name'))).toBe(`Map ${OTHER.maps[0]!.map}`);
  });

  it('Q and E, LB and RB: the next sector’s row, on its mission next to win, and back round; it stays where one was', () => {
    const p = open(winning(M1));
    p.step(1);
    expect([kept.place, kept.mission]).toEqual([OTHER.id, 1]);
    expect($(`#story-sector-${OTHER.id}`).classList.contains('on')).toBe(true);
    p.pad(PAD.lb);
    expect([kept.place, kept.mission]).toEqual([SECTOR.id, 2]);
    p.pad(PAD.lb);
    expect(kept.place).toBe(CAMPAIGN.sectors.at(-1)!.id);
    open(winning(M1));
    expect($(`#story-sector-${CAMPAIGN.sectors.at(-1)!.id}`).classList.contains('on')).toBe(true);
  });

  it('there is no page behind it: Esc and B are the menu’s (Home)', () => {
    const p = open();
    expect(press(p, 'Escape')).toBe(false);
    expect(p.pad(PAD.b)).toBe(false);
  });

  it('who waits at a sector’s end is said once its last mission is open, its allies from the start', () => {
    open();
    const row = () => $(`#story-sector-${SECTOR.id}`).querySelector('.t-lane-head')!.title;
    const secret = [SECTOR.boss.character, ...SECTOR.boss.companions].filter((id) => !SECTOR.expedition.allies.includes(id));
    expect(secret.length).toBeGreaterThan(0);
    for (const id of secret) expect(row()).not.toContain(`Someone ${id}`);
    for (const id of SECTOR.expedition.allies) expect(row()).toContain(`Someone ${id}`);
    open(winning(M1, M2));
    for (const id of secret) expect(row()).toContain(`Someone ${id}`);
  });

  it('a convergence not found has no name, and nothing gives away whose it is; found, it is a row over the later of its two', () => {
    const [c] = CAMPAIGN.convergences as [CampaignData['convergences'][number]];
    open();
    for (const x of CAMPAIGN.convergences) expect(said()).not.toContain(x.name);
    // (Every row ends in the same tile.)
    const ends = body.querySelectorAll('.t-end').map((e) => e.querySelectorAll('.t-unknown').map(words).join());
    expect(ends).toHaveLength(CAMPAIGN.sectors.length);
    for (const e of ends) expect(e).toContain('Unknown');
    open(repaired(...c.sectors));
    const rows = body.querySelectorAll('.t-lane').map((l) => l.id);
    const later = CAMPAIGN.sectors.filter((s) => c.sectors.includes(s.id)).at(-1)!;
    expect(rows.indexOf(`story-conv-${c.id}`)).toBe(rows.indexOf(`story-sector-${later.id}`) - 1);
    const lane = $(`#story-conv-${c.id}`);
    for (const id of c.sectors) expect(words(lane)).toContain(CAMPAIGN.sectors.find((s) => s.id === id)!.name);
    lane.querySelector('.t-mission')!.click();
    expect(kept.place).toBe(c.id);
  });
});

describe('where the unlocks stand', () => {
  const faces = (e: El): string[] => e.querySelectorAll('img').filter((i) => !i.classList.contains('t-shot')).map((i) => i.title);

  it('one line decides: the page as it is opened is the one of UNLOCKS_AT', () => {
    open(winning(M1));
    expect($('.t-lanes').classList.contains(`by-${rowsModule.UNLOCKS_AT}`)).toBe(true);
  });

  it('on the cards: a won mission’s in colour, the open one’s dim, a sealed one shows none; of three and more one face and how many besides', () => {
    open(winning(M1), { unlocks: 'cards' });
    const [a, b, sealed] = cards() as [El, El, El];
    expect(faces(a)).toEqual([`Someone ${SECTOR.maps[0]!.unlock}`]);
    expect(a.querySelector('.to-come')).toBeNull();
    expect(faces(b)).toEqual([`Someone ${SECTOR.maps[1]!.unlock}`]);
    expect(b.querySelector('.to-come')).toBeTruthy();
    expect(faces(sealed)).toEqual([]);
    open(winning(M1, M2), { unlocks: 'cards' });
    const all = 1 + SECTOR.rewards.length;
    expect(all).toBeGreaterThan(2);
    expect(faces(card(3))).toHaveLength(1);
    expect(words(card(3).querySelector('.t-faces')!)).toBe(`+${all - 1}`);
  });

  it('at the row’s end: those won, and a place without a name for each mission still to win; none on a card', () => {
    open(winning(M1), { unlocks: 'end' });
    for (const c of cards()) expect(faces(c)).toEqual([]);
    const end = $(`#story-sector-${SECTOR.id}`).querySelector('.t-earned')!;
    expect(faces(end)).toEqual([`Someone ${SECTOR.maps[0]!.unlock}`]);
    expect(end.querySelectorAll('i').map(words)).toEqual(['?', '?']);
    const other = $(`#story-sector-${OTHER.id}`).querySelector('.t-earned')!;
    expect([faces(other), other.querySelectorAll('i').length]).toEqual([[], OTHER.maps.length]);
  });

  it('the briefing says in words whom the chosen mission’s win unlocks, in both', () => {
    for (const unlocks of ['cards', 'end'] as const) {
      kept = module.atlasKept();
      open(winning(M1), { unlocks });
      expect(words($('.t-prize')), unlocks).toContain(`Someone ${SECTOR.maps[1]!.unlock}`);
    }
  });
});

describe('the page', () => {
  it('on a phone the slim bar says which mission and against which bots; a press on it brings the briefing, its button starts', () => {
    open(winning(M1));
    expect(words($('#story-brief'))).toBe(`02 · EasyMap ${M2}`);
    card(1).click();
    $('#story-skill-hard').click();
    expect(words($('#story-brief'))).toBe(`01 · HardMap ${M1}`);
    const to = vi.fn();
    ($('.t-panel') as unknown as { scrollIntoView: unknown }).scrollIntoView = to;
    $('#story-brief').click();
    expect(to).toHaveBeenCalledWith({ block: 'start' });
    expect(launch).not.toHaveBeenCalled();
    expect(words($('#story-again'))).toBe('Replay');
    $('#story-again').click();
    expect(launch.mock.calls).toEqual([[SECTOR.id, M1, 'hard']]);
    // (Keys and a screen reader have the real ones.)
    expect([$('#story-brief').tabIndex, $('#story-again').tabIndex]).toEqual([-1, -1]);
  });

  it('opens with the chosen card in view, however many rows there are', async () => {
    kept.place = CAMPAIGN.sectors.at(-1)!.id;
    const seen: string[] = [];
    const spy = vi.spyOn(El.prototype, 'scrollIntoView').mockImplementation(function (this: El) {
      seen.push(this.id);
    });
    open();
    await Promise.resolve();
    spy.mockRestore();
    expect(seen).toEqual([`story-mission-${kept.place}-1`]);
  });

  it('has no id twice, however far one has come: the rows with the slim bar, the Recovery log over them', () => {
    const doubled = () => body.all().flatMap((e) => (e instanceof El && e.id ? [e.id] : [])).filter((id, i, ids) => ids.indexOf(id) !== i);
    for (const progress of [emptyProgress(), winning(M1), winning(M1, M2, M3), repaired(...CAMPAIGN.sectors.map((s) => s.id))]) {
      kept = module.atlasKept();
      open(progress);
      expect(doubled()).toEqual([]);
      $('#story-log').click();
      expect(body.querySelector('dialog')).toBeTruthy();
      expect(doubled()).toEqual([]);
      body.querySelector('dialog')!.close();
    }
  });
});
