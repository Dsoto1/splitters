/**
 * Guns that launch a projectile are heard by everyone else now (CQ01-PROJ-SHOT, 2026-12-23), once a discharge. The fast
 * ones, the Nailgun (12 a second) and the speeder's blasters, and the Stormvolt's bursts add the most sounds: here is a
 * crowd of them played through the mixer's own rule (audio.ts voiceToSteal, worldTail). A near gun must keep every one
 * of its reports whole, what gives way must be the farther ones, and your own gun must lose nothing.
 */
import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import { voiceToSteal, worldTail, type VoiceSlot } from '../src/audio/audio.ts';
import lock from '../../../content/sonniss.lock.json';

const MAX_PER_SOUND = 6;
const MAX_ALL = 40;
const SECONDS = 4;

interface Gun { weapon: string; dist: number; own?: boolean; from?: number }
interface Report { gun: number; at: number; rang: number; length: number; dropped: boolean }

/** When a gun with its trigger held fires, in seconds (a burst gun pressed again as soon as it takes it). */
function shots(id: string, from: number): number[] {
  const w = CORE_WEAPONS[id]!;
  const burst = w.fireMode === 'burst' ? w.burst! : { count: 1, intervalTicks: 0 };
  const out: number[] = [];
  for (let t = from * 60; t < SECONDS * 60; t += w.fireIntervalTicks) for (let k = 0; k < burst.count; k++) out.push((t + k * burst.intervalTicks) / 60);
  return out;
}

/** Four seconds of these guns, all triggers held: each report, how long it rang and whether it was heard at all. */
function crowd(guns: Gun[]): { reports: Report[]; most: number; mostOfOne: number } {
  const events = guns
    .flatMap((g, gun) => {
      const sound = CORE_WEAPONS[g.weapon]!.view.sound!;
      const length = lock.files.find((f) => f.file === `sounds/${sound}_0.ogg`)!.duration;
      return shots(g.weapon, g.from ?? 0).map((at) => ({ at, gun, sound, length: g.own ? length : worldTail(length, g.dist, 250), own: !!g.own, dist: g.dist }));
    })
    .sort((a, b) => a.at - b.at || a.gun - b.gun);
  type V = VoiceSlot & { ends: number; report: Report };
  let voices: V[] = [];
  const reports: Report[] = [];
  let most = 0;
  let mostOfOne = 0;
  for (const e of events) {
    voices = voices.filter((v) => v.ends > e.at);
    const report: Report = { gun: e.gun, at: e.at, rang: e.length, length: e.length, dropped: false };
    reports.push(report);
    const steal = voiceToSteal(voices, e.sound, e.own, e.dist);
    if (steal.drop) {
      Object.assign(report, { rang: 0, dropped: true });
      continue;
    }
    if (steal.index >= 0) {
      const cut = voices[steal.index]!;
      cut.report.rang = e.at - cut.started;
      voices.splice(steal.index, 1);
    }
    voices.push({ id: e.sound, own: e.own, dist: e.dist, started: e.at, ends: e.at + e.length, report });
    most = Math.max(most, voices.length);
    mostOfOne = Math.max(mostOfOne, voices.filter((v) => v.id === e.sound && v.own === e.own).length);
  }
  return { reports, most, mostOfOne };
}

/** Of a gun's reports, the share heard at all, and of those heard the share that rang whole. */
const heard = (r: Report[], gun: number) => {
  const mine = r.filter((x) => x.gun === gun);
  const on = mine.filter((x) => !x.dropped);
  return { fired: mine.length, heard: on.length / mine.length, whole: on.length ? on.filter((x) => x.rang >= x.length - 1e-6).length / on.length : 0 };
};

/** Eight guns of a kind 3 to 24 m off, their triggers pulled a little apart. */
const eight = (weapon: string): Gun[] => Array.from({ length: 8 }, (_, i) => ({ weapon, dist: 3 + i * 3, from: i * 0.013 }));

describe('a crowd of guns that launch a projectile, through the voice limits', () => {
  it.each(['core.nailgun', 'core.stormvolt', 'core.speeder_guns'])('%s: one shooter is heard whole, every shot', (weapon) => {
    const { reports } = crowd([{ weapon, dist: 10 }]);
    expect(heard(reports, 0)).toMatchObject({ heard: 1, whole: 1 });
  });

  it('the Nailgun fires twelve a second', () => {
    expect(crowd([{ weapon: 'core.nailgun', dist: 10 }]).reports.length / SECONDS).toBeCloseTo(12, 5);
  });

  it.each(['core.nailgun', 'core.stormvolt', 'core.speeder_guns'])('%s, eight shooters: the nearest loses nothing, the far ones give way, the limit holds', (weapon) => {
    const { reports, mostOfOne } = crowd(eight(weapon));
    expect(heard(reports, 0)).toMatchObject({ heard: 1, whole: 1 });
    const share = Array.from({ length: 8 }, (_, i) => heard(reports, i).heard);
    expect(share[7]!).toBeLessThan(share[0]!);
    expect(mostOfOne).toBe(MAX_PER_SOUND);
  });

  it('eight of each at once, and your own rifle and Nailgun: every report of yours rings as it would alone', () => {
    const world = ['core.nailgun', 'core.stormvolt', 'core.speeder_guns'].flatMap(eight);
    for (const weapon of ['core.rifle', 'core.nailgun']) {
      const mine: Gun = { weapon, dist: 0, own: true };
      const alone = crowd([mine]).reports.map((r) => r.rang);
      const { reports, most } = crowd([mine, ...world]);
      expect(reports.filter((r) => r.gun === 0).map((r) => r.rang)).toEqual(alone);
      expect(most).toBeLessThanOrEqual(MAX_ALL);
    }
  });
});
