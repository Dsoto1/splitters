import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BUTTON_ALT, BUTTON_FIRE, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, WEAPONS_BY_SLOT, akimboOf, initPhysics, setAkimboReady, weaponCode, type MapDocument, type PlayerInput } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { SHOT_OVERLAY_REACH } from '../src/game/animLod.ts';
import { LocalPlayer } from '../src/game/prediction.ts';
import { OwnStar } from '../src/game/muzzleVisuals.ts';
import { GameView } from '../src/game/view.ts';

// Reduce flashing, and the muzzle attachment's flash (null: the loadout's own), as each case sets them.
const set = vi.hoisted(() => ({ calm: true, flash: null as number | null }));
vi.mock('../src/game/reduceFlashing.ts', async (orig) => ({ ...(await orig<object>()), reduceFlashing: () => set.calm }));
vi.mock('../src/game/attachments.ts', async (orig) => {
  const real = await orig<typeof import('../src/game/attachments.ts')>();
  return { ...real, attachmentModsFor: (def: Parameters<typeof real.attachmentModsFor>[0]) => ({ ...real.attachmentModsFor(def), ...(set.flash === null ? {} : { flash: set.flash }) }) };
});

/**
 * Your own shots in third person play the firing clip on your character (CQ01-RECOIL R1): the match's shot event plays
 * it on everyone else's (session.ts, avatarAction) and leaves your own out, so your character never fired. The real
 * GameView.kick and avatarAction on a bare view; an avatar that only counts the clips it is asked for.
 */
const OWN = 3;
type Gun = { off: boolean; tick: number; paired: boolean; together?: boolean };

/** `seats`: how many players share the screen (`seat` is the first's). */
function rig(seats = 1) {
  const clips: string[] = [];
  const avatar = { anim: { trigger: (c: string) => clips.push(c) }, root: { position: { x: 0, y: 0, z: 0 } }, muzzle: {}, hiddenSelf: false };
  const flash = { scaling: { setAll: () => {} }, rotation: {}, material: {} };
  const seat = { index: 0, firstPersonEye: false, viewRoot: { isEnabled: () => false }, flashGate: { allow: vi.fn(() => true) }, kickAmount: 0, kickAmount2: 0, flashRig: { fire: () => true }, flashRig2: { fire: () => true }, flash, flash2: flash, ownStar: new OwnStar(), ownStar2: new OwnStar() };
  const view = Object.create(GameView.prototype) as GameView;
  const remoteFlash = vi.fn();
  Object.assign(view, {
    seat, seats: Array.from({ length: seats }, (_, index) => (index ? { index } : seat)), seatOfSlot: (s: number) => (s === OWN ? 0 : -1), avatars: new Map([[OWN, avatar]]), scene: { activeCamera: { globalPosition: { x: 0, y: 2, z: -3 } } },
    ownFlashes: { left: 0, right: 0, skipped: 0 }, remoteFlash, ejectCasingFrom: vi.fn(), pairShown: () => false,
  });
  const shoot = (id: string, alt = false, gun: Gun = { off: false, tick: 1, paired: false }) => view.kick(CORE_WEAPONS[id]!, alt, OWN, gun);
  return { view, seat, avatar, clips, remoteFlash, shoot };
}

describe("your own shots' clip on your character in third person", () => {
  afterEach(() => void Object.assign(set, { calm: true, flash: null }));

  it('11 rifle shots play it 11 times', () => {
    const r = rig();
    for (let i = 0; i < 11; i++) r.shoot('core.rifle', false, { off: false, tick: i * 6, paired: false });
    // (The shots themselves got there: each flashed on the character's gun.)
    expect(r.remoteFlash).toHaveBeenCalledTimes(11);
    expect(r.clips).toEqual(Array(11).fill('shoot'));
  });

  it('whatever the flash does: Reduce flashing on or off, a pair\'s flash left out, a suppressor', () => {
    for (const calm of [true, false]) {
      set.calm = calm;
      const r = rig();
      r.seat.flashGate.allow.mockReturnValue(false);
      for (let i = 0; i < 4; i++) r.shoot('core.pistol', false, { off: i % 2 === 1, tick: i, paired: true });
      expect(r.remoteFlash, `${calm}`).not.toHaveBeenCalled();
      expect(r.clips, `${calm}`).toEqual(Array(4).fill('shoot'));
      // (A flash hider's or a suppressor's: none at all.)
      set.flash = 0;
      const quiet = rig();
      quiet.shoot('core.rifle');
      expect(quiet.clips, `${calm}`).toEqual(['shoot']);
      set.flash = null;
    }
  });

  it("a melee weapon's swing plays the swing alone, its barrel the shot alone", () => {
    const r = rig();
    r.shoot('core.battle_axe');
    expect(r.clips).toEqual(['melee']);
    r.shoot('core.battle_axe', true);
    expect(r.clips).toEqual(['melee', 'shoot']);
  });

  it("a thrown spear plays the shot alone, as it does on everyone else's body", () => {
    const r = rig();
    r.shoot('core.spear', true);
    expect(r.clips).toEqual(['shoot']);
  });

  it('a gun that launches a projectile plays the shot, once a pull however many it launches; one on a mount leaves the hand gun alone', () => {
    for (const id of ['core.rockets', 'core.nailgun', 'core.swarm', 'core.arena_disc']) {
      const r = rig();
      for (let i = 0; i < 3; i++) r.shoot(id, false, { off: false, tick: i * 60, paired: false });
      expect(r.clips, id).toEqual(['shoot', 'shoot', 'shoot']);
    }
    for (const id of ['core.tank_cannon', 'core.mount_rockets', 'core.speeder_guns']) {
      const r = rig();
      r.shoot(id);
      expect(r.clips, id).toEqual([]);
      // (Its flash in third person stays where it is today: MOUNT-FLASH.)
      expect(r.remoteFlash, id).toHaveBeenCalledTimes(1);
    }
    // A mounted gun with bullets as before.
    const mg = rig();
    mg.shoot('core.mount_mg');
    expect(mg.clips).toEqual(['shoot']);
  });

  it('none alone in first person, scoped or not, nor by the quick swing with no slot', () => {
    // Alone on the screen, your body is hidden in first person (and with the camera squeezed in against a wall):
    // with the gun in view, and with it hidden by a scope.
    for (const gun of [true, false]) {
      const r = rig();
      r.avatar.hiddenSelf = true;
      r.seat.firstPersonEye = true;
      r.seat.viewRoot.isEnabled = () => gun;
      r.shoot('core.sniper');
      expect(r.clips, `${gun}`).toEqual([]);
    }
    const quick = rig();
    quick.view.kick(CORE_WEAPONS['core.rifle']!);
    quick.view.kick(CORE_WEAPONS['core.katana']!);
    expect(quick.clips).toEqual([]);
  });

  it('split screen: once a round whatever the first player\'s own view is, as their body is drawn for the others', () => {
    // First person, first person scoped (the gun hidden), third person; and a switch of view between rounds.
    const views = { hip: [true, true], scoped: [false, true], third: [false, false] } as const;
    const to = (r: ReturnType<typeof rig>, [gun, eye]: readonly [boolean, boolean]) => {
      r.seat.viewRoot.isEnabled = () => gun;
      r.seat.firstPersonEye = eye;
    };
    for (const [name, v] of Object.entries(views)) {
      const r = rig(2);
      to(r, v);
      for (let i = 0; i < 11; i++) r.shoot('core.rifle', false, { off: false, tick: i * 6, paired: false });
      expect(r.clips, name).toEqual(Array(11).fill('shoot'));
    }
    const r = rig(2);
    for (let i = 0; i < 12; i++) {
      to(r, Object.values(views)[i % 3]!);
      r.shoot('core.rifle', false, { off: false, tick: i * 6, paired: false });
    }
    expect(r.clips).toEqual(Array(12).fill('shoot'));
  });

  it("none for a further player of a split screen here: the match's word plays theirs", () => {
    const r = rig();
    r.seat.index = 1;
    r.shoot('core.rifle');
    r.shoot('core.battle_axe', true);
    expect(r.clips).toEqual([]);
  });

  it('none past the distance other players\' shots play to', () => {
    const r = rig();
    r.avatar.root.position.z = SHOT_OVERLAY_REACH + 5;
    r.shoot('core.rifle');
    expect(r.clips).toEqual([]);
  });
});

describe("every weapon: your own clips are as many as the match's word plays for anyone else", () => {
  beforeAll(async () => {
    await Promise.all([initPhysics(), initNavigation()]);
    setAkimboReady(true);
  });
  afterAll(() => setAkimboReady());

  function deck(): MapDocument {
    const tiles = [];
    for (let x = -1; x <= 13; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
    return makeMap(tiles, [[0, 0, 0]]);
  }

  /** The gun fired by the real prediction beside the real match: your view's shoot clips, and what session.ts plays for others. */
  function fire(id: string, buttons: number, pair = false) {
    const def = CORE_WEAPONS[id]!;
    const match = new Match(deck(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
    const me = match.addHuman('me')!;
    match.step();
    me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    const w = { def, mag: def.magazine, reserve: def.reserveMax, alt: 6, heat: 0 };
    me.weapons.set(weaponCode(def), w);
    me.current = weaponCode(def);
    if (pair) {
      (match as unknown as { makePair(c: unknown, w: unknown, mag: number): void }).makePair(me, w, def.magazine);
      // (The second gun's raise over on both sides, as akimbo.test.ts has it.)
      me.fireCooldown2 = 0;
    }
    me.raiseTicks = 0;
    match.step();
    const local = new LocalPlayer(new PhysicsWorld(match.geometry));
    const snap = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
    local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
    (local as unknown as { fireCooldown2: number }).fireCooldown2 = 0;
    const r = rig();
    let others = 0;
    for (let t = 0; t < 260; t++) {
      // Held long enough to wind up or charge, then tapped, then let go until every round is out.
      const down = t < 100 ? true : t < 220 ? t % 12 < 3 : false;
      const { input, shot, shot2 } = local.tick({ forward: 0, right: 0, buttons: down ? buttons : 0 }, Math.PI / 2, 0, 0, 0);
      for (const s of [shot, shot2]) if (s) r.view.kick(s.def, s.alt, OWN, { off: !!s.off, tick: input.seq, paired: local.paired, together: !!shot && !!shot2 });
      match.queueInputs(me.slot, [input as PlayerInput]);
      for (const e of match.step()) if (e.e === 'shot' && e.s === me.slot && !CORE_WEAPONS[e.w]?.grapple) others++;
      local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
    }
    match.destroy();
    return { own: r.clips.filter((c) => c === 'shoot').length, others };
  }

  it('on the first trigger, the second and as a pair', () => {
    const rows: Record<string, { own: number; others: number }> = {};
    for (const def of WEAPONS_BY_SLOT) {
      rows[def.id] = fire(def.id, BUTTON_FIRE);
      if (def.alt) rows[`${def.id} alt`] = fire(def.id, BUTTON_ALT);
      if (akimboOf(def)) rows[`${def.id} pair`] = fire(def.id, BUTTON_FIRE | BUTTON_ALT, true);
    }
    for (const [id, r] of Object.entries(rows)) expect(r.own, id).toBe(r.others);
    for (const id of [...WEAPONS_BY_SLOT.filter((w) => w.kind === 'projectile').map((w) => w.id), 'core.rifle', 'core.shotgun', 'core.railgun', 'core.lumen', 'core.repulsion', 'core.rifle alt', 'core.battle_axe alt', 'core.pistol pair']) expect(rows[id]!.own, id).toBeGreaterThan(0);
  }, 60_000);
});
