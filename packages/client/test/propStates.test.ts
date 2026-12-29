// The props the match can break are looked through only when it wrote something (GameView.applyPropStates): St. Jasper's
// has 2,600, and nearly every picture changed none of them.
import { NullEngine, Scene, TransformNode } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import type { MapDocument } from '@tiletrigger/shared';
import { ScenarioState } from '../src/game/scenarioState.ts';
import { GameView } from '../src/game/view.ts';

interface Inside {
  props: Map<number, TransformNode>;
  propStatesSeen: { states: unknown; version: number };
  applyPropStates(states: ReadonlyMap<number, readonly [number, number]>, version?: number): void;
  breakProp(i: number): void;
}

function view(): { v: Inside; looks: () => number; shown: () => number[] } {
  const scene = new Scene(new NullEngine());
  let looked = 0;
  const props = new Map([3, 5, 9].map((i) => [i, new TransformNode(`prop_${i}`, scene)]));
  for (const n of props.values()) {
    const is = n.isEnabled.bind(n);
    n.isEnabled = (a) => (looked++, is(a));
  }
  const v = Object.assign(Object.create(GameView.prototype), { props, propStatesSeen: { states: null, version: -1 }, impacts: { clearPropHoles() {} }, breakWalls: null, propBatches: null }) as Inside;
  return {
    v,
    looks: () => {
      const n = looked;
      looked = 0;
      return n;
    },
    shown: () => [...props].filter(([, n]) => TransformNode.prototype.isEnabled.call(n, false)).map(([i]) => i),
  };
}

describe('breakable props drawn as the match has them', () => {
  it('looked through once for each change, not in every picture', () => {
    const { v, looks, shown } = view();
    const states = new Map<number, readonly [number, number]>([[3, [40, 0]], [5, [0, 0]], [9, [10, 0]]]);
    v.applyPropStates(states, 1);
    expect(shown()).toEqual([3, 9]);
    expect(looks()).toBeGreaterThan(0);
    for (let i = 0; i < 10; i++) v.applyPropStates(states, 1);
    expect(looks()).toBe(0);
    states.set(5, [40, 0]);
    states.set(9, [0, 0]);
    v.applyPropStates(states, 3);
    expect(shown()).toEqual([3, 5]);
  });

  it("broken by an event ahead of the match's word: drawn as the match says at the next picture", () => {
    const { v, shown } = view();
    const states = new Map<number, readonly [number, number]>([[3, [40, 0]]]);
    v.applyPropStates(states, 1);
    v.breakProp(3);
    expect(shown()).toEqual([5, 9]);
    v.applyPropStates(states, 1);
    expect(shown()).toEqual([3, 5, 9]);
  });

  it('another match on the same props is looked through, whatever its count', () => {
    const { v, shown } = view();
    v.applyPropStates(new Map([[3, [0, 0] as const]]), 4);
    expect(shown()).toEqual([5, 9]);
    v.applyPropStates(new Map([[3, [40, 0] as const]]), 4);
    expect(shown()).toEqual([3, 5, 9]);
  });
});

it('the count goes up when a row changes, not when the match says the same again', () => {
  const map = { entities: [{ kind: 'prop' }], logic: { objectives: [] }, metadata: {} } as unknown as MapDocument;
  const s = Object.assign(Object.create(ScenarioState.prototype), { entities: new Map(), entitiesVersion: 0, map, bodies: { setSolid() {}, commit() {} } }) as ScenarioState;
  const say = (a: number, b: number) => (s.apply({ es: [[0, a, b]] } as unknown as Parameters<ScenarioState['apply']>[0]), s.entitiesVersion);
  expect([say(40, 0), say(40, 0), say(20, 0), say(20, 1), say(20, 1)]).toEqual([1, 1, 2, 3, 3]);
});
