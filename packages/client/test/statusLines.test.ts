import { CLASS_IDS, DISC_POWERS } from '@tiletrigger/shared';
import { describe, expect, it } from 'vitest';
import { abilityButton, endsCloak, statusLines } from '../src/game/statusLines.ts';

const cls = (id: string, next = id, pct = 0, active = 0) => [CLASS_IDS.indexOf(id as (typeof CLASS_IDS)[number]), CLASS_IDS.indexOf(next as (typeof CLASS_IDS)[number]), pct, active];
const says = (o: Partial<Parameters<typeof statusLines>[0]>) => statusLines({ disc: null, cls: null, sentryUp: false, key: () => 'LB', ...o }).map((l) => l.text);

describe('a power disc and a class on the status line (every player on the screen, their own)', () => {
  it('says nothing without either', () => {
    expect(says({})).toEqual([]);
  });

  it('names the disc and counts its throws', () => {
    expect(says({ disc: [DISC_POWERS.indexOf('freeze'), 2] })).toEqual(['FREEZE DISCS ×2']);
  });

  it('names the class, how far its ability is, and the button of the one who reads it', () => {
    expect(says({ cls: cls('runner') })).toEqual(['RUNNER']);
    expect(says({ cls: cls('mechanic', 'mechanic', 40) })).toEqual(['MECHANIC · SENTRY 40%']);
    expect(says({ cls: cls('mechanic', 'mechanic', 100) })).toEqual(['MECHANIC · SENTRY READY (LB)']);
    expect(says({ cls: cls('mechanic', 'mechanic', 100), key: () => 'G' })).toEqual(['MECHANIC · SENTRY READY (G)']);
    expect(says({ cls: cls('mechanic', 'mechanic', 100), sentryUp: true })).toEqual(['MECHANIC · SENTRY UP']);
    expect(says({ cls: cls('medic', 'medic', 100) })).toEqual(['MEDIC · OVERCHARGE READY (LB)']);
    expect(says({ cls: cls('medic', 'medic', 80, 1) })).toEqual(['MEDIC · OVERCHARGED']);
    expect(says({ cls: cls('shade', 'shade', 60) })).toEqual(['SHADE · CLOAK 60% (LB)']);
    expect(says({ cls: cls('shade', 'shade', 60, 1) })).toEqual(['SHADE · CLOAKED 60%']);
  });

  it('says which class comes next once another is asked for, and lights up while the ability runs', () => {
    expect(says({ cls: cls('runner', 'medic') })).toEqual(['RUNNER → MEDIC NEXT']);
    const color = (active: number) => statusLines({ disc: null, cls: cls('shade', 'shade', 60, active), sentryUp: false, key: () => '' })[0]!.color;
    expect(color(1)).not.toBe(color(0));
  });

  it('names no key where there is none: a phone has a button for the ability', () => {
    expect(says({ cls: cls('mechanic', 'mechanic', 100), key: () => '' })).toEqual(['MECHANIC · SENTRY READY']);
    expect(says({ cls: cls('shade', 'shade', 60), key: () => '' })).toEqual(['SHADE · CLOAK 60%']);
  });

  it('an airstrike in hand has the button of the ability until it is thrown', () => {
    expect(says({ cls: cls('mechanic', 'mechanic', 100), airstrike: true })).toEqual(['MECHANIC · SENTRY READY · AIRSTRIKE (LB)']);
    expect(says({ cls: cls('shade', 'shade', 60), airstrike: true, key: () => '' })).toEqual(['SHADE · CLOAK 60% · AIRSTRIKE']);
    expect(says({ cls: cls('medic', 'medic', 0, 1), airstrike: true })).toEqual(['MEDIC · OVERCHARGED · AIRSTRIKE (LB)']);
    expect(says({ cls: cls('runner'), airstrike: true })).toEqual(['RUNNER']);
    for (const id of ['mechanic', 'medic', 'shade'] as const) expect(abilityButton(cls(id, id, 10), false, true)).toEqual({ word: 'Airstrike', state: 'ready', ready: true });
    expect(abilityButton(cls('runner'), false, true)).toBeNull();
  });

  it('but while a cloak runs, the button ends that first and says so', () => {
    const cloaked = cls('shade', 'shade', 60, 1);
    expect(says({ cls: cloaked, airstrike: true })).toEqual(['SHADE · CLOAKED 60% · UNCLOAK (LB), THEN AIRSTRIKE']);
    expect(says({ cls: cloaked, airstrike: true, key: () => '' })).toEqual(['SHADE · CLOAKED 60% · UNCLOAK, THEN AIRSTRIKE']);
    expect(abilityButton(cloaked, false, true)).toEqual({ word: 'Uncloak', state: '60%', ready: true });
    expect([endsCloak(cloaked), endsCloak(cls('shade', 'shade', 60)), endsCloak(cls('medic', 'medic', 0, 1)), endsCloak(null)]).toEqual([true, false, false, false]);
  });

  it("that button says what the ability does and how far it is, ready when the host would take it", () => {
    const b = (id: Parameters<typeof cls>[0], pct = 100, active = 0, up = false) => {
      const got = abilityButton(cls(id, id, pct, active), up);
      return got && [got.word, got.state, got.ready];
    };
    expect(b('mechanic', 40)).toEqual(['Sentry', '40%', false]);
    expect(b('mechanic')).toEqual(['Sentry', 'ready', true]);
    expect(b('mechanic', 0, 0, true)).toEqual(['Sentry', 'up', false]);
    expect(b('medic', 99)).toEqual(['Overcharge', '99%', false]);
    expect(b('medic', 0, 1)).toEqual(['Overcharge', 'on', false]);
    expect(b('shade', 60)).toEqual(['Cloak', '60%', true]);
    expect(b('shade', 10)).toEqual(['Cloak', '10%', false]);
    expect(b('shade', 10, 1)).toEqual(['Uncloak', '10%', true]);
    expect(b('runner')).toBeNull();
    expect(abilityButton(null, false)).toBeNull();
  });
});
