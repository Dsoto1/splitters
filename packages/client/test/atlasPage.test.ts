import { readFileSync } from 'node:fs';
import { emptyProgress, readCampaign, recordWin, type CampaignData, type CampaignProgress } from '@tiletrigger/shared';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AtlasKept, AtlasOptions, AtlasPage } from '../src/frontend/design/atlas.ts';
import { PAD } from '../src/inputMode.ts';
import { body, El, made, page, pageDom } from './pageDom.ts';

/**
 * Story's page beyond its looks (design/atlas.ts, atlasList.ts): what is chosen stays chosen, a sealed mission says how it opens and not what it is, one press
 * starts one match, the keys and a controller go through all of it.
 */
const CAMPAIGN = readCampaign(JSON.parse(readFileSync(new URL('../../../content/campaign.json', import.meta.url), 'utf8')));
const [SECTOR, OTHER] = CAMPAIGN.sectors as [CampaignData['sectors'][number], CampaignData['sectors'][number]];
const [M1, M2, M3] = SECTOR.maps.map((m) => m.map) as [string, string, string];
const winning = (...wins: string[]): CampaignProgress => wins.reduce((p, map) => recordWin(p, CAMPAIGN, SECTOR.id, map).progress, emptyProgress());

let module: typeof import('../src/frontend/design/atlas.ts');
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

beforeAll(async () => {
  pageDom();
  module = await import('../src/frontend/design/atlas.ts');
});
beforeEach(() => {
  body.replaceChildren();
  page.activeElement = body;
  kept = module.atlasKept();
  launch.mockReset().mockResolvedValue(undefined);
  home.mockReset();
});

describe('a sector’s missions', () => {
  it('a new player: the first one open and chosen, the others sealed, with nothing of theirs on the page', () => {
    open();
    expect($(`#story-detail-${SECTOR.id}`)).toBeTruthy();
    expect(body.querySelectorAll('.t-stop').map((s) => s.classList.contains('locked'))).toEqual([false, true, true]);
    expect(words($('.t-name'))).toBe(`Map ${M1}`);
    expect($(`#story-launch-${M1}`)).toBeTruthy();
    const said = body.querySelectorAll('button, i, span, b, img, small, p, h2, h3, em').map((e) => [e.id, e.title, words(e), e.getAttribute('aria-label'), (e as unknown as { src?: string }).src].join(' ')).join('\n');
    for (const m of [M2, M3]) expect(said).not.toContain(m);
    // (How it opens: on it and read out.)
    expect(words($('#story-mission-2'))).toContain('Win mission 1 first.');
    expect($('#story-mission-2').getAttribute('aria-label')).toBe('Mission 2, sealed. Win mission 1 first.');
    $('#story-mission-2').click();
    expect(words($('.t-name'))).toBe(`Map ${M1}`);
  });

  it('behind it the open mission’s map, the larger picture, the card’s where that one can’t be had; for a sealed one none is asked for', () => {
    const pictures = () => made.filter((e) => /^(story|shots)\//.test((e as unknown as { src?: string }).src ?? '')) as (El & { src: string })[];
    const map: AtlasOptions['map'] = (key) => ({ name: key, modes: ['core.tdm'], picture: `shots/${key}.jpg`, wide: `story/${key}.webp`, hour: 6, recommended: () => 12 });
    made.length = 0;
    const p = open(winning(M1), { map });
    const behind = () => $('.t-scene').querySelectorAll('img').map((i) => (i as unknown as { src: string }).src);
    expect(pictures().map((i) => i.src)).toEqual([`story/${M2}.webp`]);
    // (Nothing until it is there.)
    expect(behind()).toEqual([]);
    pictures()[0]!.dispatch('load');
    expect(behind()).toEqual([`story/${M2}.webp`]);
    // The first mission's can't be had: its card's, and the second's stays till then.
    press(p, 'ArrowUp');
    pictures().at(-1)!.dispatch('error');
    expect(pictures().map((i) => i.src).slice(1)).toEqual([`story/${M1}.webp`, `shots/${M1}.jpg`]);
    expect(behind()).toEqual([`story/${M2}.webp`]);
    pictures().at(-1)!.dispatch('load');
    expect(behind()).toEqual([`shots/${M1}.jpg`]);
    // Neither of the two: nothing behind the words, no broken picture.
    press(p, 'ArrowDown');
    for (let i = 0; i < 2; i++) pictures().at(-1)!.dispatch('error');
    expect(behind()).toEqual([]);
    expect(pictures().some((i) => i.src.includes(M3))).toBe(false);
  });

  it('whom a win unlocks is named in full; three and more in smaller letters, so that the button under them stays whole', () => {
    open(winning(M1, M2));
    const who = $('.t-prize');
    expect(words(who).split(',').length).toBeGreaterThan(2);
    for (const id of SECTOR.rewards) expect(words(who)).toContain(`Someone ${id}`);
    expect(who.classList.contains('many')).toBe(true);
    $('#story-mission-1').click();
    expect(words($('.t-prize')).split(',')).toHaveLength(1);
    expect($('.t-prize').classList.contains('many')).toBe(false);
  });

  it('one press starts one match, with the difficulty shown, however often it is pressed while the map loads', async () => {
    let done: () => void = () => undefined;
    launch.mockReturnValue(new Promise((r) => (done = r)));
    open();
    for (let i = 0; i < 3; i++) $('.t-start').click();
    expect(launch.mock.calls).toEqual([[SECTOR.id, M1, 'easy']]);
    done();
    await new Promise((r) => setTimeout(r));
    $('.t-start').click();
    expect(launch).toHaveBeenCalledTimes(2);
  });

  it('the Enter that opened the page starts nothing; the next one does', () => {
    const p = open();
    expect(press(p, 'Enter', { repeat: true })).toBe(true);
    expect(launch).not.toHaveBeenCalled();
    press(p, 'Enter');
    expect(launch).toHaveBeenCalledTimes(1);
  });

  it('← → set the difficulty, from Easy no further down; it stays for the visit, and the line for new players goes', () => {
    const p = open();
    expect(words($('.t-why'))).toBe('Your first three are against Easy bots.');
    press(p, 'ArrowLeft');
    expect(kept.skill).toBeNull();
    press(p, 'ArrowRight');
    press(p, 'ArrowRight');
    press(p, 'ArrowRight');
    expect(kept.skill).toBe('hard');
    expect($('#story-skill-hard').getAttribute('aria-pressed')).toBe('true');
    expect(body.querySelector('.t-why')).toBeNull();
    open();
    $('.t-start').click();
    expect(launch.mock.calls[0]![2]).toBe('hard');
  });

  it('↑ ↓ go through the open missions; what is in focus is in focus still', () => {
    const p = open(winning(M1));
    expect(words($('.t-name'))).toBe(`Map ${M2}`);
    $('.t-start').focus();
    press(p, 'ArrowUp');
    expect(words($('.t-name'))).toBe(`Map ${M1}`);
    expect(page.activeElement).toBe($(`#story-launch-${M1}`));
    expect(words($('.t-start'))).toContain('Replay mission');
    press(p, 'ArrowUp');
    expect(words($('.t-name'))).toBe(`Map ${M1}`);
    press(p, 'ArrowDown');
    press(p, 'ArrowDown');
    // (The third is sealed yet.)
    expect(words($('.t-name'))).toBe(`Map ${M2}`);
    $('#story-mission-1').focus();
    $('#story-mission-1').click();
    expect(page.activeElement).toBe($('#story-mission-1'));
    expect($('#story-mission-1').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('every sector', () => {
  it('Q and E, LB and RB: the next sector and back round; it stays where one was', () => {
    const p = open();
    p.step(1);
    expect($(`#story-detail-${OTHER.id}`)).toBeTruthy();
    expect(kept.place).toBe(OTHER.id);
    p.pad(PAD.lb);
    expect($(`#story-detail-${SECTOR.id}`)).toBeTruthy();
    p.pad(PAD.lb);
    expect(kept.place).toBe(CAMPAIGN.sectors.at(-1)!.id);
  });

  it('LIST VIEW and back: Esc and B close it, the sector’s line in focus; a sector picked there is shown', () => {
    const p = open();
    $('#story-back').click();
    expect(body.querySelectorAll('.t-card')).toHaveLength(CAMPAIGN.sectors.length);
    expect(page.activeElement).toBe($(`#story-sector-${SECTOR.id}`));
    // (The two never stand in the page at once: they share ids.)
    expect(body.querySelector('.t-route')).toBeNull();
    expect(press(p, 'Escape')).toBe(true);
    expect($('.t-route')).toBeTruthy();
    expect(page.activeElement).toBe($('#story-back'));
    p.pad(PAD.x);
    $(`#story-sector-${OTHER.id}`).click();
    expect($(`#story-detail-${OTHER.id}`)).toBeTruthy();
    p.pad(PAD.x);
    p.pad(PAD.b);
    expect($(`#story-detail-${OTHER.id}`)).toBeTruthy();
    // (On the Atlas itself Esc and B are the menu's: Home.)
    expect(press(p, 'Escape')).toBe(false);
    expect(p.pad(PAD.b)).toBe(false);
  });

  it('who waits at a sector’s end, and who joins there, is said once its last mission is open; its allies from the start', () => {
    open();
    $('#story-back').click();
    const card = () => words($(`#story-sector-${SECTOR.id}`));
    const secret = [SECTOR.boss.character, ...SECTOR.boss.companions, ...SECTOR.rewards].filter((id) => !SECTOR.expedition.allies.includes(id));
    for (const id of secret) expect(card()).not.toContain(`Someone ${id}`);
    for (const id of SECTOR.expedition.allies) expect(card()).toContain(`Someone ${id}`);
    kept = module.atlasKept();
    open(winning(M1, M2));
    $('#story-back').click();
    for (const id of secret) expect(card()).toContain(`Someone ${id}`);
  });

  it('what is not logged yet has no name there', () => {
    open();
    $('#story-back').click();
    const said = words(body);
    for (const c of CAMPAIGN.convergences) expect(said).not.toContain(c.name);
    expect(said).toContain('Unknown');
  });
});

describe('the page', () => {
  it('has no id twice, however far one has come: the Atlas with its slim bar, the Recovery log over it, LIST VIEW', () => {
    const doubled = () => body.all().flatMap((e) => (e instanceof El && e.id ? [e.id] : [])).filter((id, i, ids) => ids.indexOf(id) !== i);
    const all = CAMPAIGN.sectors.reduce((p, s) => s.maps.reduce((q, m) => recordWin(q, CAMPAIGN, s.id, m.map).progress, p), emptyProgress());
    for (const progress of [emptyProgress(), winning(M1), winning(M1, M2, M3), all]) {
      kept = module.atlasKept();
      open(progress);
      expect(doubled()).toEqual([]);
      $('#story-log').click();
      expect(body.querySelector('dialog')).toBeTruthy();
      expect(doubled()).toEqual([]);
      body.querySelector('dialog')!.close();
      $('#story-back').click();
      expect(doubled()).toEqual([]);
    }
  });
});

describe('the way', () => {
  it('goes through every station, for one mission to six', () => {
    for (const n of [1, 2, 3, 4, 6]) {
      const at = module.stations(n);
      expect(at).toHaveLength(n);
      expect(at[0]).toEqual({ t: 0, d: 0 });
      const d = module.pathThrough(at);
      for (const s of at) expect(d).toContain(`${Math.round(s.t * 10000) / 10} ${Math.round(-122 * s.d * 10) / 10}`);
      expect(d).not.toMatch(/NaN|undefined/);
    }
    // (As drawn: the second at 45 hundredths and 122 up, the third 61 up.)
    const [, b, c] = module.stations(3);
    expect(b!.t).toBeCloseTo(0.45, 2);
    expect(b!.d).toBeCloseTo(1, 1);
    expect(c!.d).toBeCloseTo(0.5, 1);
  });
});
