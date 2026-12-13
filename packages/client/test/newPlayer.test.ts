import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isUnlistedMap, loadMap, mapPlayerCaps, playableModes, type MapDocument } from '@tiletrigger/shared';
import { Tutorial, TUTORIAL_STEPS, type TutorialSample } from '../src/game/tutorial.ts';
import { TIP_GAP, TIP_IDS, TIP_SECONDS, TIP_STALE, TIP_TEXT, TipBook, type TipState } from '../src/game/tips.ts';
import { QUICK_EASY_MATCHES, QUICK_MAPS, QUICK_MODES, countedPlay, loadQuickPrefs, pickQuickMap, playedQuick, quickPlays, quickSetup, quickSkill, quickSkillNote, saveQuickPrefs, steadyNext, type QuickCandidate, type QuickPrefs } from '../src/frontend/quickPlay.ts';
import { keyMarkup } from '../src/game/coachHud.ts';

const map = (id: string): MapDocument => {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')));
  if (!r.ok) throw new Error(`${id} failed to load`);
  return r.map;
};

/** A frame standing still at the origin, looking ahead: change what a test needs. */
const still = (o: Partial<TutorialSample> = {}): TutorialSample => ({ dt: 1 / 60, alive: true, x: 0, z: 0, yaw: 0, pitch: 0, moving: false, sprinting: false, stance: 0, shots: 0, aimedShots: 0, reloading: false, held: 2, thrown: 0, driving: false, ...o });

describe('tutorial steps', () => {
  it('has the ten steps in order, each with words for keyboard and for touch', () => {
    expect(TUTORIAL_STEPS.map((s) => s.id)).toEqual(['look', 'move', 'sprint', 'crouch', 'shoot', 'aim', 'reload', 'switch', 'throw', 'drive']);
    for (const s of TUTORIAL_STEPS) {
      expect(s.kb.length).toBeGreaterThan(5);
      expect(s.touch.length).toBeGreaterThan(5);
      expect(s.kb).not.toMatch(/\[(?![^\]]+\])/);
    }
  });

  it('completes each step only on its own action, never by waiting', () => {
    const t = new Tutorial();
    // Ten seconds of standing still: nothing.
    for (let i = 0; i < 600; i++) expect(t.update(still())).toBe(false);
    expect(t.step?.id).toBe('look');
    // Look: turning the view (the short way round across ±π counts small).
    let yaw = 3.0;
    t.update(still({ yaw }));
    for (let i = 0; i < 30 && t.step?.id === 'look'; i++) t.update(still({ yaw: (yaw += 0.1) > Math.PI ? yaw - 2 * Math.PI : yaw }));
    expect(t.step?.id).toBe('move');
    // Move: walking 5 m with a movement key; a teleport (respawn) doesn't count, nor does moving without a key.
    t.update(still({ x: 50, moving: true }));
    expect(t.amount).toBe(0);
    t.update(still({ x: 54 }));
    expect(t.amount).toBe(0);
    let x = 54;
    while (t.step?.id === 'move') t.update(still({ x: (x += 0.1), moving: true }));
    expect(x - 54).toBeCloseTo(5, 0);
    // Sprint: 1.2 s sprinting while moving.
    let frames = 0;
    while (t.step?.id === 'sprint') {
      t.update(still({ sprinting: true, moving: true }));
      frames++;
    }
    expect(frames).toBeGreaterThanOrEqual(72);
    // Crouch: a moment crouched.
    while (t.step?.id === 'crouch') t.update(still({ stance: 1 }));
    // Shoot: three rounds; aiming shots don't count before the aim step, hip shots don't count in it.
    t.update(still({ shots: 2 }));
    expect(t.step?.id).toBe('shoot');
    expect(t.update(still({ shots: 1 }))).toBe(true);
    t.update(still({ shots: 5 }));
    expect(t.step?.id).toBe('aim');
    t.update(still({ shots: 1, aimedShots: 1 }));
    expect(t.update(still({ shots: 1, aimedShots: 1 }))).toBe(true);
    // Reload: a reload starting.
    expect(t.step?.id).toBe('reload');
    expect(t.update(still({ reloading: true }))).toBe(true);
    // Switch: another weapon in hand than when the step began.
    expect(t.step?.id).toBe('switch');
    t.update(still({ held: 2 }));
    expect(t.step?.id).toBe('switch');
    expect(t.update(still({ held: 1 }))).toBe(true);
    // Throw: a grenade thrown.
    expect(t.step?.id).toBe('throw');
    expect(t.update(still({ thrown: 1 }))).toBe(true);
    // Drive: 15 m in a driver's seat; walking there doesn't count.
    expect(t.step?.id).toBe('drive');
    for (let i = 0; i < 200; i++) t.update(still({ x: i * 0.2, moving: true }));
    expect(t.step?.id).toBe('drive');
    let d = 0;
    while (!t.done && d < 100) t.update(still({ x: (d += 0.5), driving: true }));
    expect(t.done).toBe(true);
    expect(t.step).toBeNull();
    expect(t.progress).toBe(1);
  });

  it('dead frames do nothing', () => {
    const t = new Tutorial();
    t.goTo(4);
    t.update(still({ alive: false, shots: 10 }));
    expect(t.step?.id).toBe('shoot');
    expect(t.amount).toBe(0);
  });

  it('every step can be done in a few seconds of play: well under 3 minutes for all ten', () => {
    // At walking pace (5.2 m/s), a buggy at 10 m/s, a reload or throw in a second: the goals themselves.
    const seconds = { look: 1, move: 5 / 5.2, sprint: 1.2, crouch: 0.4, shoot: 1, aim: 1, reload: 1, switch: 1, throw: 1, drive: 15 / 10 } as const;
    const doing = TUTORIAL_STEPS.reduce((n, s) => n + seconds[s.id], 0);
    // Reading each card (~6 s) and walking to the buggy (~25 m from the farthest west spawn) on top.
    expect(doing + TUTORIAL_STEPS.length * 6 + 25 / 5.2).toBeLessThan(120);
  });
});

describe('first-time tips', () => {
  const memory = (state: TipState = { off: false, seen: [] }) => {
    const saves: TipState[] = [];
    return { saves, persist: { load: () => state, save: (s: TipState) => void saves.push(s) } };
  };

  it('shows each tip once, ever, and remembers it as seen when it shows', () => {
    const m = memory();
    const tips = new TipBook(m.persist);
    tips.trigger('reload', 0);
    expect(tips.update(0)).toBe('reload');
    expect(m.saves.at(-1)?.seen).toEqual(['reload']);
    // Over, then the same situation again: nothing.
    expect(tips.update(TIP_SECONDS + 0.1)).toBeNull();
    tips.trigger('reload', 20);
    expect(tips.update(20)).toBeNull();
    // A new match in the same browser: still seen.
    const again = new TipBook({ load: () => m.saves.at(-1)!, save: () => undefined });
    again.trigger('reload', 0);
    expect(again.update(0)).toBeNull();
  });

  it('never shows two at once: the next waits for the first to go, plus a gap', () => {
    const tips = new TipBook(memory().persist);
    tips.trigger('vehicle', 0);
    expect(tips.update(0)).toBe('vehicle');
    tips.trigger('pickup', 0.1);
    tips.trigger('pickup', 0.2);
    expect(tips.update(0.2)).toBe('vehicle');
    expect(tips.update(TIP_SECONDS - 0.1)).toBe('vehicle');
    expect(tips.update(TIP_SECONDS)).toBeNull();
    expect(tips.update(TIP_SECONDS + TIP_GAP - 0.1)).toBeNull();
    expect(tips.update(TIP_SECONDS + TIP_GAP)).toBe('pickup');
  });

  it('drops a tip whose moment passed while another showed (it shows another time)', () => {
    const tips = new TipBook(memory().persist);
    tips.trigger('death', 0);
    tips.trigger('armor', 0);
    expect(tips.update(0)).toBe('death');
    expect(tips.update(TIP_STALE + 1)).toBeNull();
    expect(tips.seen('armor')).toBe(false);
  });

  it('shows nothing when switched off; seen tips stay seen', () => {
    const tips = new TipBook(memory({ off: true, seen: ['shield'] }).persist);
    expect(tips.enabled).toBe(false);
    for (const id of TIP_IDS) tips.trigger(id, 0);
    expect(tips.update(0)).toBeNull();
    expect(tips.seen('shield')).toBe(true);
  });

  it('has words for every tip, keyboard and touch, and key caps escape the text', () => {
    for (const id of TIP_IDS) expect(TIP_TEXT[id].kb && TIP_TEXT[id].touch).toBeTruthy();
    expect(keyMarkup('Press [R] <now>')).toBe('Press <kbd>R</kbd> &lt;now&gt;');
  });
});

describe('Quick Play', () => {
  const all = (): QuickCandidate[] => [...new Set(Object.values(QUICK_MAPS).flat())].map((key) => ({ key, modes: playableModes(map(key)), recommendedMax: map(key).metadata.recommendedPlayers.max, official: true }));

  it('lists only maps of the suite that play the mode, none retired or for training', () => {
    for (const mode of QUICK_MODES)
      for (const key of QUICK_MAPS[mode]) {
        expect(playableModes(map(key))).toContain(mode);
        expect(isUnlistedMap(key), key).toBe(false);
      }
  });

  it('picks from the mode list, never a map that is not ours, and not the last one when there is another', () => {
    const maps = all();
    const own: QuickCandidate = { key: 'own:1', modes: ['core.tdm', 'core.deathmatch'], recommendedMax: 4, official: false };
    for (let r = 0; r < 1; r += 0.05) {
      const k = pickQuickMap('core.deathmatch', [...maps, own], 48, 'crossroads', r)!;
      expect(QUICK_MAPS['core.deathmatch']).toContain(k);
      expect(k).not.toBe('crossroads');
    }
    expect(pickQuickMap('core.tdm', [own], 48, null, 0)).toBeNull();
  });

  it('on a device that runs fewer players, prefers maps that fit it', () => {
    const maps = all();
    for (let r = 0; r < 1; r += 0.1) {
      const k = pickQuickMap('core.tdm', maps, 12, null, r)!;
      expect(maps.find((m) => m.key === k)!.recommendedMax).toBeLessThanOrEqual(12);
    }
  });

  it("plays the map's recommended players for the mode, normal bots, two even teams in TDM", () => {
    const sandgate = map('sandgate');
    const tdm = quickSetup('core.tdm', sandgate, 'sandgate', 48);
    const rec = mapPlayerCaps(sandgate, 'core.tdm').recommended;
    expect(tdm.teams).toEqual([rec / 2, rec / 2]);
    expect(tdm.skill).toBe('normal');
    const crossroads = map('crossroads');
    const dm = quickSetup('core.deathmatch', crossroads, 'crossroads', 48);
    expect(dm.bots + 1).toBe(mapPlayerCaps(crossroads, 'core.deathmatch').recommended);
    expect(dm.teams).toBeUndefined();
    // A phone's limit caps it.
    expect(quickSetup('core.deathmatch', crossroads, 'crossroads', 8).bots).toBe(7);
  });

  it('offers Team Deathmatch, Deathmatch and Capture the Flag, in that order, and no Horde (owner, 2026-11-30)', () => {
    expect(QUICK_MODES).toEqual(['core.tdm', 'core.deathmatch', 'core.ctf']);
    expect(Object.keys(QUICK_MAPS)).not.toContain('core.horde');
  });

  it('Capture the Flag: two even teams on a CTF map, its own 3 captures in 15 minutes, normal bots', () => {
    const bunker = map('bunker_cross');
    const ctf = quickSetup('core.ctf', bunker, 'bunker_cross', 48);
    const rec = Math.max(2, mapPlayerCaps(bunker, 'core.ctf').recommended);
    const side = Math.max(1, Math.floor(rec / 2));
    expect(ctf.mode).toBe('core.ctf');
    expect(ctf.teams).toEqual([side, side]);
    expect(ctf.bots).toBe(side * 2 - 1);
    expect(ctf.scoreLimit).toBe(3);
    expect(ctf.minutes).toBe(15);
    expect(ctf.skill).toBe('normal');
    const k = pickQuickMap('core.ctf', all(), 48, null, 0.5)!;
    expect(QUICK_MAPS['core.ctf']).toContain(k);
  });

  it("keeps each mode's next map steady between visits until that mode is played, then Again is that match (front-end polish 2)", () => {
    let calls = 0;
    const pick = () => (calls++, 'sandgate');
    const empty: QuickPrefs = { mode: null, last: null, next: {} };
    const first = steadyNext(empty, 'core.tdm', () => true, pick);
    expect(first.key).toBe('sandgate');
    expect(first.prefs.next?.['core.tdm']).toBe('sandgate');
    // The next visit: the kept pick, no new draw.
    const again = steadyNext(first.prefs, 'core.tdm', () => true, () => 'canyon');
    expect(again.key).toBe('sandgate');
    expect(calls).toBe(1);
    // A kept map no longer offered is picked again.
    expect(steadyNext(first.prefs, 'core.tdm', (k) => k !== 'sandgate', () => 'canyon').key).toBe('canyon');
    // Played: Again names it, and that mode draws a new next map; the others keep theirs.
    const withDm = steadyNext(first.prefs, 'core.deathmatch', () => true, () => 'crossroads').prefs;
    const played = playedQuick(withDm, 'core.tdm', 'sandgate');
    expect(played.mode).toBe('core.tdm');
    expect(played.last).toBe('sandgate');
    expect(played.next?.['core.tdm']).toBeUndefined();
    expect(played.next?.['core.deathmatch']).toBe('crossroads');
  });

  it("a new player's first three matches are against easy bots, then normal (core-feel review, decision 11a)", () => {
    expect(QUICK_EASY_MATCHES).toBe(3);
    let prefs: QuickPrefs = { mode: null, last: null, next: {} };
    const skills: string[] = [];
    for (let i = 0; i < 5; i++) {
      skills.push(quickSkill(prefs));
      prefs = playedQuick(prefs, 'core.tdm', 'sandgate');
    }
    expect(skills).toEqual(['easy', 'easy', 'easy', 'normal', 'normal']);
    // The count stops at three: nothing grows for ever.
    expect(prefs.plays).toBe(3);
    // The picker says so while it lasts, in the skill's own name, and says nothing after.
    expect(quickSkillNote({ mode: null, last: null })).toBe('Your first three are against Easy bots.');
    expect(quickSkillNote(playedQuick({ mode: null, last: null }, 'core.ctf', 'bunker_cross'))).toBe('Your first three are against Easy bots.');
    expect(quickSkillNote(prefs)).toBe('');
    // The match itself: the skill asked for; nothing asked (Story's matches) is normal, as before.
    const sandgate = map('sandgate');
    expect(quickSetup('core.tdm', sandgate, 'sandgate', 48, 'easy').skill).toBe('easy');
    expect(quickSetup('core.tdm', sandgate, 'sandgate', 48, 'easy')).toEqual({ ...quickSetup('core.tdm', sandgate, 'sandgate', 48), skill: 'easy' });
  });

  it('someone who played before the count is not sent back to easy bots; odd saved counts are read safely', () => {
    // Saved before the count: a mode remembered means matches played.
    expect(quickSkill({ mode: 'core.deathmatch', last: 'crossroads', next: {} })).toBe('normal');
    expect(quickPlays({ mode: 'core.deathmatch', last: 'crossroads' })).toBe(3);
    expect(quickPlays({ mode: null, last: null })).toBe(0);
    // A count saved by hand or by a later version: whole, from 0 to 3.
    expect(quickPlays({ mode: null, last: null, plays: 2.9 })).toBe(2);
    expect(quickPlays({ mode: null, last: null, plays: -4 })).toBe(0);
    expect(quickPlays({ mode: 'core.tdm', last: 'sandgate', plays: 99 })).toBe(3);
    expect(quickPlays({ mode: 'core.tdm', last: 'sandgate', plays: Number.NaN })).toBe(3);
    // One match played with the count: two easy ones left, whatever the mode.
    expect(quickSkill({ mode: 'core.tdm', last: 'sandgate', plays: 1 })).toBe('easy');
    // A next map picked ahead keeps the count.
    const kept = steadyNext({ mode: 'core.tdm', last: 'sandgate', plays: 1, next: {} }, 'core.ctf', () => true, () => 'bunker_cross').prefs;
    expect(kept.plays).toBe(1);
    // A Custom match on another mode (King of the Hill, say) counts too, and leaves Again and the next maps alone.
    const other = countedPlay({ mode: null, last: null, next: { 'core.tdm': 'canyon' } });
    expect(other).toEqual({ mode: null, last: null, next: { 'core.tdm': 'canyon' }, plays: 1 });
    expect(quickSkill(countedPlay(countedPlay(other)))).toBe('normal');
    expect(countedPlay({ mode: 'core.ctf', last: 'bunker_cross' }).plays).toBe(3);
  });

  it('the count is kept in this browser with the picker\'s own prefs', () => {
    const store = new Map<string, string>();
    const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } });
    try {
      // Nothing saved: a new player.
      expect(quickSkill(loadQuickPrefs())).toBe('easy');
      saveQuickPrefs(playedQuick(loadQuickPrefs(), 'core.tdm', 'sandgate'));
      expect(loadQuickPrefs()).toMatchObject({ mode: 'core.tdm', last: 'sandgate', plays: 1 });
      expect(quickSkill(loadQuickPrefs())).toBe('easy');
      saveQuickPrefs(playedQuick(playedQuick(loadQuickPrefs(), 'core.tdm', 'canyon'), 'core.ctf', 'bunker_cross'));
      expect(quickSkill(loadQuickPrefs())).toBe('normal');
      // Prefs from before the count (no number in them): played, so normal.
      store.set('tiletrigger.quickPlay', JSON.stringify({ mode: 'core.deathmatch', last: 'crossroads', next: {} }));
      expect(loadQuickPrefs().plays).toBeUndefined();
      expect(quickSkill(loadQuickPrefs())).toBe('normal');
      // A count that isn't a number is not kept.
      store.set('tiletrigger.quickPlay', JSON.stringify({ mode: null, last: null, plays: 'lots' }));
      expect(quickSkill(loadQuickPrefs())).toBe('easy');
    } finally {
      if (had) Object.defineProperty(globalThis, 'localStorage', had);
      else delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });
});
