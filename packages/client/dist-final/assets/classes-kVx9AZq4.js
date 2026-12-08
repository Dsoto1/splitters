import { bn as TICK_DT, aq as STANCES, ap as hypot, ar as quantize, bD as BUTTON_JUMP, cq as BUTTON_USE, cr as stanceFor, cs as BUTTON_PRONE, ct as BUTTON_CROUCH, cu as canStartMove, cv as SLIDE, cw as BUTTON_DODGE, cx as dodgeMove, cy as BUTTON_ZOOM, cz as BUTTON_SPRINT, cA as BUTTON_FIRE, S as SPRINT, cB as ADS_SPEED, cC as stepLean, cD as dodgeDirection, P as PLAYER, cE as MANTLE, cF as mantleLedge, cG as dodgeTicks, cH as ALL_BUTTONS, cI as lookAngles, cJ as viewDirection, bY as PICKABLE_LOOKS, bF as lookBranch, bE as lookGroup, cK as matchStats, aH as TICK_RATE, cL as ROULETTE_SAY_REROLL, cM as ROULETTE_SAY_PICK, bk as getLook, cN as MATCH_PLAY, cO as restrictedWeapons, cP as CLASS_DEFS, cQ as horizontalDistance, cR as BUTTON_ALT, cS as ABILITIES, cT as FX_CLOAK, cU as FX_OVERCHARGE, cV as BUTTON_THROW, cW as CLASS_IDS, cX as CLASS_SAY_BASE } from "./index-ooCRoUEi.js";
import { l as liquidAt, S as SWIM_DEPTH, L as LIQUID_SPECS, J as JET, p as portalLinks, m as mapPortals } from "./weatherVisuals-Cidbrl9O.js";
import { h as isKitModel, a as getKitFamily } from "./kitProps-Dq_L4wNd.js";
import { w as wantsChute, C as CHUTE_GLIDER, a as CHUTE_PARACHUTE, c as chuteVelY, b as chuteWish } from "./insignia-BiG4vjX1.js";
import { r as rideZipline, g as grabZipline, s as startRide, z as ziplineLinks, m as mapZiplines } from "./zipline-CGpWEjBK.js";
import { i as inSetOr } from "./weaponSets-DlpLUWFG.js";
import { i as isWeaponHidden, g as getWeapon, a as weaponCode } from "./weaponTable-qFRFmUA6.js";
const PASSAGE_REACH = 1.6;
function passageLinks(entities) {
  const out = [];
  for (const e of entities) {
    if (e.kind !== "prop" || !e.model || !isKitModel(e.model)) continue;
    const pass = getKitFamily(e.model)?.passage;
    if (!pass) continue;
    const k = e.scale ?? 1;
    const yaw = e.yaw ?? 0;
    const at = (z) => ({ x: e.position[0] + z * k * Math.sin(yaw), y: e.position[1], z: e.position[2] + z * k * Math.cos(yaw) });
    const a = at(pass.frame - PASSAGE_REACH / k);
    const b = at(pass.frame + PASSAGE_REACH / k);
    out.push({ start: a, end: b }, { start: b, end: a });
  }
  return out;
}
const stanceOf = (s) => s.stance ?? 0;
const eyeHeightOf = (s, scale2 = 1) => STANCES[stanceOf(s)].eye * scale2;
const bodyHeightOf = (s, scale2 = 1) => STANCES[stanceOf(s)].height * scale2;
function mapGravityZones(entities) {
  const out = [];
  for (const e of entities) {
    if (e.kind !== "zone" || e.gravity === void 0 || e.gravity === 1 || !Array.isArray(e.size)) continue;
    const [x, y, z] = e.position;
    const [w, h, d] = e.size;
    out.push({ min: { x: x - w / 2, y, z: z - d / 2 }, max: { x: x + w / 2, y: y + h, z: z + d / 2 }, factor: e.gravity });
  }
  return out;
}
function gravityAt(zones, feet) {
  if (!zones?.length) return 1;
  const y = feet.y + 0.9;
  let g = 1;
  let found = false;
  for (const z of zones) {
    if (feet.x < z.min.x || feet.x > z.max.x || feet.z < z.min.z || feet.z > z.max.z || y < z.min.y || y > z.max.y) continue;
    g = found ? Math.min(g, z.factor) : z.factor;
    found = true;
  }
  return g;
}
const CLIMB_SPEED = 3.2;
function mapLadders(entities) {
  return entities.filter((e) => e.kind === "ladder").map((e) => ({ pos: { x: e.position[0], y: e.position[1], z: e.position[2] }, yaw: e.yaw ?? 0, height: e.height ?? 4, width: e.width ?? 0.9 }));
}
function ladderAt(ladders, feet) {
  for (const l of ladders) {
    const fx = Math.sin(l.yaw);
    const fz = Math.cos(l.yaw);
    const dx = feet.x - l.pos.x;
    const dz = feet.z - l.pos.z;
    const out = dx * fx + dz * fz;
    const side = dx * fz - dz * fx;
    if (out < -0.3 || out > 0.75 || Math.abs(side) > l.width / 2 + 0.2) continue;
    if (feet.y < l.pos.y - 0.2 || feet.y > l.pos.y + l.height + 0.5) continue;
    return l;
  }
  return null;
}
function ladderLinks(ladders) {
  return ladders.flatMap((l) => {
    const fx = Math.sin(l.yaw);
    const fz = Math.cos(l.yaw);
    const bottom = { x: l.pos.x + fx * 0.7, y: l.pos.y, z: l.pos.z + fz * 0.7 };
    const top = { x: l.pos.x - fx * 0.9, y: l.pos.y + l.height, z: l.pos.z - fz * 0.9 };
    return [{ start: bottom, end: top }, { start: top, end: bottom }];
  });
}
function sanitizeInput(i) {
  const finite = (v, d = 0) => Number.isFinite(v) ? v : d;
  const clamp1 = (v) => Math.max(-1, Math.min(1, finite(v)));
  return {
    seq: Math.trunc(finite(i.seq)),
    forward: clamp1(i.forward),
    right: clamp1(i.right),
    yaw: finite(i.yaw) % (Math.PI * 2),
    pitch: Math.max(-1.55, Math.min(1.55, finite(i.pitch))),
    buttons: Math.trunc(finite(i.buttons)) & ALL_BUTTONS,
    weapon: Math.max(0, Math.min(255, Math.trunc(finite(i.weapon ?? 0)))),
    ...i.say ? { say: Math.max(0, Math.min(255, Math.trunc(finite(i.say)))) } : {},
    viewTick: Math.max(0, Math.trunc(finite(i.viewTick ?? 0))),
    ...i.fireMode !== void 0 ? { fireMode: Math.max(0, Math.min(3, Math.trunc(finite(i.fireMode)))) } : {},
    ...i.build ? { build: Math.max(0, Math.min(63, Math.trunc(finite(i.build)))) } : {},
    ...Array.isArray(i.rc) ? { rc: [Math.max(-0.5, Math.min(0.5, finite(i.rc[0]))), Math.max(-0.5, Math.min(0.5, finite(i.rc[1])))] } : {}
  };
}
function stepMovement(physics, collider, state, input, speedScale = 1, dt = TICK_DT, traction = 1, env = {}) {
  if (state.zip !== void 0) return rideZipline(physics, env.ziplines ?? [], state, (input.buttons & (BUTTON_JUMP | BUTTON_USE)) !== 0, (input.buttons & BUTTON_JUMP) !== 0, dt, env.scale ?? 1, env.gravity ?? 1);
  if (input.buttons & BUTTON_USE && env.ziplines?.length) {
    const grab = grabZipline(env.ziplines, state.pos, input.yaw, env.team);
    if (grab) return rideZipline(physics, env.ziplines, startRide(env.ziplines, state, grab), false, false, dt, env.scale ?? 1, env.gravity ?? 1);
  }
  const baseSpeed = speedScale;
  let jumpPressed = (input.buttons & BUTTON_JUMP) !== 0;
  if (state.dodge && state.roll) jumpPressed = false;
  const k = env.scale ?? 1;
  const g = (env.gravity ?? 1) * gravityAt(env.gravityZones, state.pos);
  const radius = PLAYER.radius * k;
  const was = stanceOf(state);
  const loco = env.locomotion;
  let want = stanceFor(loco, input.buttons & BUTTON_PRONE ? 2 : input.buttons & BUTTON_CROUCH ? 1 : 0);
  if (jumpPressed && was > 0) {
    want = 0;
    jumpPressed = false;
  }
  if (want === 2 && !state.grounded) want = was === 2 ? 2 : stanceFor(loco, 1);
  let stance = was;
  if (want > was) {
    stance = want;
    if (!state.grounded && was === 0 && want === 1) {
      const tucked = { ...state.pos, y: state.pos.y + (STANCES[0].height - STANCES[1].height) * k };
      if (physics.headroom(tucked, STANCES[1].height * k, radius)) state = { ...state, pos: tucked };
    }
  } else if (want < was) {
    for (let s = want; s < was; s++) {
      if (stanceFor(loco, s) !== s) continue;
      const drop2 = !state.grounded && was === 1 && s === 0 ? (STANCES[0].height - STANCES[1].height) * k : 0;
      const feet2 = drop2 ? { ...state.pos, y: state.pos.y - drop2 } : state.pos;
      if (physics.headroom(feet2, STANCES[s].height * k, radius)) {
        stance = s;
        if (drop2) state = { ...state, pos: feet2 };
        break;
      }
    }
  }
  let stamina = state.stamina ?? 1;
  let rest = state.rest ?? 0;
  let winded = state.winded ?? false;
  const chest = env.liquids?.length ? liquidAt(env.liquids, { x: state.pos.x, y: state.pos.y + SWIM_DEPTH, z: state.pos.z }) : null;
  const ladder = !chest && env.ladders?.length ? ladderAt(env.ladders, state.pos) : null;
  let moveCd = state.moveCd ?? 0;
  if (moveCd > 0) moveCd--;
  let slide = state.slide ?? 0;
  const footing = state.grounded && !chest && !ladder && !state.chute;
  const slideStart = !slide && !!state.sprint && was === 0 && want === 1 && stance === 1 && footing && canStartMove(SLIDE, stamina, winded, moveCd, env.stamina ?? 1);
  if (slide && !(want === 1 && stance === 1 && footing)) {
    slide = 0;
    moveCd = Math.round(SLIDE.cooldown / dt);
  } else if (slideStart || slide) slide++;
  let dodge = state.dodge ?? 0;
  let roll = !!state.roll;
  let dodgeStart = 0;
  if (!dodge && !slide && (input.buttons & BUTTON_DODGE) !== 0 && footing && was < 2) {
    const kind = (was === 1 || state.sprint) && stanceFor(loco, 1) === 1 ? 2 : 1;
    if (canStartMove(dodgeMove(kind), stamina, winded, moveCd, env.stamina ?? 1)) dodgeStart = kind;
  }
  if (dodgeStart) {
    dodge = 1;
    roll = dodgeStart === 2;
    stamina = quantize(Math.max(0, stamina - dodgeMove(dodgeStart).cost / (env.stamina ?? 1)));
    if (stamina === 0) winded = true;
  } else if (dodge) dodge++;
  if (dodge && roll) stance = 1;
  const aiming = (input.buttons & BUTTON_ZOOM) !== 0;
  const sprint = !aiming && (input.buttons & BUTTON_SPRINT) !== 0 && (input.buttons & BUTTON_FIRE) === 0 && input.forward > 0.3 && stance === 0 && !winded && stamina > 0;
  if (slideStart) {
    stamina = quantize(Math.max(0, stamina - SLIDE.cost / (env.stamina ?? 1)));
    if (stamina === 0) winded = true;
  }
  if (sprint || slide || dodge) {
    if (sprint) stamina = quantize(Math.max(0, stamina - SPRINT.drain / (env.stamina ?? 1) * dt));
    rest = Math.round(SPRINT.rest / dt);
    if (stamina === 0) winded = true;
  } else if (rest > 0) rest--;
  else stamina = quantize(Math.min(1, stamina + SPRINT.regen * dt));
  if (winded && stamina >= SPRINT.restart) winded = false;
  speedScale *= STANCES[stance].speed * (sprint ? SPRINT.speed : env.weaponMove ?? 1) * (aiming ? ADS_SPEED : 1);
  const lean = stepLean(physics, state.pos, input.yaw, stance, state.lean ?? 0, input.buttons, footing && stance < 2 && !sprint && !slide && !dodge, k);
  const sin = Math.sin(input.yaw);
  const cos = Math.cos(input.yaw);
  let wx = sin * input.forward + cos * input.right;
  let wz = cos * input.forward - sin * input.right;
  const wl = hypot(wx, wz);
  if (wl > 1) {
    wx /= wl;
    wz /= wl;
  }
  const feet = chest ?? (env.liquids?.length ? liquidAt(env.liquids, { x: state.pos.x, y: state.pos.y + 0.1, z: state.pos.z }) : null);
  const wet = chest ? LIQUID_SPECS[chest.liquid].swim : feet ? LIQUID_SPECS[feet.liquid].wade : 1;
  wx *= PLAYER.runSpeed * speedScale * wet;
  wz *= PLAYER.runSpeed * speedScale * wet;
  let vx = state.vx ?? 0;
  let vz = state.vz ?? 0;
  const slideFrom = slideStart ? PLAYER.runSpeed * baseSpeed * SPRINT.speed * SLIDE.boost * wet : 0;
  if (slideStart) {
    const l = hypot(wx, wz);
    vx += l > 1e-6 ? wx / l * slideFrom : sin * slideFrom;
    vz += l > 1e-6 ? wz / l * slideFrom : cos * slideFrom;
  }
  if (slide) {
    wx *= SLIDE.control;
    wz *= SLIDE.control;
  }
  const dodgeSpeed = dodge ? PLAYER.runSpeed * baseSpeed * dodgeMove(roll ? 2 : 1).speed * wet : 0;
  if (dodgeStart) {
    const d = dodgeDirection(input.forward, input.right, input.yaw, dodgeStart);
    vx = d.x * dodgeSpeed;
    vz = d.z * dodgeSpeed;
  }
  if (dodge) {
    const c = dodgeMove(roll ? 2 : 1).control;
    wx *= c;
    wz *= c;
  }
  if (traction < 1 && state.grounded) {
    vx += wx * (1 - traction) * 0.07;
    vz += wz * (1 - traction) * 0.07;
    wx *= traction;
    wz *= traction;
  }
  let velY = state.velY;
  const jump = jumpPressed;
  let airJumped = 0;
  let jet = false;
  const canAirJump = !!env.airJumps && !state.jumpHeld && (state.airJumps ?? 0) < env.airJumps;
  let chute = state.chute;
  let drop = !!state.drop;
  if (state.grounded || chest || ladder) {
    chute = void 0;
    drop = false;
  } else if (chute && input.buttons & BUTTON_CROUCH && !env.autoChute) chute = void 0;
  else if (!chute && wantsChute(physics, state.pos, velY, jump && !env.jet && !env.jetpack && !canAirJump, drop || !!env.autoChute)) chute = env.glider ? CHUTE_GLIDER : CHUTE_PARACHUTE;
  if (chute) drop = false;
  if (ladder) {
    const fx = Math.sin(ladder.yaw);
    const fz = Math.cos(ladder.yaw);
    const facing = -(sin * fx + cos * fz);
    const top = ladder.pos.y + ladder.height;
    let climb = 0;
    if (input.forward > 0.3) climb = facing > -0.2 && input.pitch > -0.6 ? 1 : -1;
    else if (input.forward < -0.3) climb = -1;
    if (jump) {
      velY = 4.5;
      vx = quantize(fx * 3);
      vz = quantize(fz * 3);
    } else {
      velY = climb * CLIMB_SPEED;
      if (state.grounded && climb < 0) velY = 0;
      const lateral = (wx * fz - wz * fx) * 0.5;
      const atTop = state.pos.y > top - 0.15 && climb > 0;
      const offBottom = state.grounded && climb < 0;
      if (!offBottom) {
        wx = lateral * fz + (atTop ? -fx * 2 : 0);
        wz = -lateral * fx + (atTop ? -fz * 2 : 0);
      }
    }
  } else if (chest) {
    velY -= PLAYER.gravity * g * 0.15 * dt;
    velY *= Math.pow(0.9, dt * 60);
    if (jump) velY = state.pos.y + SWIM_DEPTH + 0.35 > chest.max.y ? Math.max(velY, 4.6) : Math.min(velY + 14 * dt, 3.2);
  } else if (chute) {
    velY = chuteVelY(velY, chute, dt);
    const glide = chuteWish(chute, input.yaw, input.forward, input.right);
    wx = glide.x;
    wz = glide.z;
  } else {
    const mantle = jump && input.forward > MANTLE.forward && stance < 2 && !state.dodge && (state.grounded || velY < MANTLE.airVelY && !env.jet) ? mantleLedge(physics, state.pos, input.yaw, state.grounded, radius, STANCES[stance].height * k, k) : null;
    if (mantle) {
      const lift = Math.sqrt(2 * PLAYER.gravity * g * (mantle.rise + MANTLE.clear * k));
      velY = state.grounded ? Math.max(lift, PLAYER.jumpSpeed * (env.jump ?? 1)) : Math.max(velY, lift);
      const push = (mantle.vault && (state.sprint || hypot(wx, wz) > PLAYER.runSpeed * 0.8) ? MANTLE.vaultPush : MANTLE.push) * Math.min(1, speedScale + 0.25);
      const along = vx * sin + vz * cos;
      if (along < push) {
        vx = quantize(vx + sin * (push - along));
        vz = quantize(vz + cos * (push - along));
      }
    } else if (state.grounded && jump) velY = PLAYER.jumpSpeed * (env.jump ?? 1);
    else if (jump && env.airJumps && !state.grounded && !state.jumpHeld && (state.airJumps ?? 0) < env.airJumps) {
      velY = PLAYER.jumpSpeed * 0.9 * (env.jump ?? 1);
      airJumped = 1;
    } else if (jump && env.jet && !state.grounded) {
      velY = Math.min(velY + (JET.accel + PLAYER.gravity * g) * dt, Math.max(velY, JET.maxUp));
      jet = true;
    }
    velY -= PLAYER.gravity * g * dt;
  }
  const desiredY = velY * dt;
  let mx = wx + vx;
  let mz = wz + vz;
  if (!state.grounded && velY > 0 && input.forward > MANTLE.forward && !ladder && !chest && !chute) {
    const into = mx * sin + mz * cos;
    if (into > 0 && mantleLedge(physics, state.pos, input.yaw, true, radius, STANCES[stance].height * k, k)) {
      mx -= sin * into;
      mz -= cos * into;
    }
  }
  const moved = physics.moveCharacter(collider, state.pos, { x: mx * dt, y: desiredY, z: mz * dt }, STANCES[stance].height * k, radius, env.ground);
  let grounded = moved.grounded;
  if (grounded && velY < 0) velY = 0;
  if (velY > 0 && moved.movedY < desiredY - 1e-4) velY = 0;
  if (velY > 0) grounded = false;
  if (slide) {
    const v = hypot(vx, vz);
    const dx = moved.feet.x - state.pos.x;
    const dz = moved.feet.z - state.pos.z;
    const run = hypot(dx, dz);
    const grade = run > 1e-3 ? Math.max(-0.6, Math.min(SLIDE.maxGrade, -(moved.feet.y - state.pos.y) / run)) : 0;
    const top = slideStart ? slideFrom : Math.max(v, PLAYER.runSpeed * SLIDE.endSpeed);
    const next = Math.min(top, v + (PLAYER.gravity * g * SLIDE.slope * grade - SLIDE.decel) * dt);
    const blocked = run < v * dt * SLIDE.blocked;
    if (next <= PLAYER.runSpeed * SLIDE.endSpeed * baseSpeed || slide >= Math.round(SLIDE.maxSeconds / dt) || blocked || !grounded) {
      slide = 0;
      moveCd = Math.round(SLIDE.cooldown / dt);
      const keep = blocked || v < 1e-6 ? 0 : Math.max(0, v - PLAYER.runSpeed * STANCES[1].speed * baseSpeed) / v;
      vx *= keep;
      vz *= keep;
    } else if (v > 1e-6) {
      vx *= next / v;
      vz *= next / v;
    }
  }
  if (dodge) {
    const kind = roll ? 2 : 1;
    const run = hypot(moved.feet.x - state.pos.x, moved.feet.z - state.pos.z);
    const blocked = run < dodgeSpeed * dt * dodgeMove(kind).blocked;
    if (dodge >= dodgeTicks(kind, dt) || blocked || !grounded) {
      dodge = 0;
      moveCd = Math.round(dodgeMove(kind).cooldown / dt);
      const v = hypot(vx, vz);
      const keep = blocked || v < 1e-6 ? 0 : !grounded ? dodgeMove(kind).air : roll ? Math.max(0, v - PLAYER.runSpeed * STANCES[1].speed * baseSpeed) / v : 1;
      vx *= keep;
      vz *= keep;
    }
  }
  const decay = slide || dodge ? 1 : grounded ? traction < 1 ? 0.975 : 0.86 : chute ? CHUTE_PUSH_DECAY : AIR_PUSH_DECAY;
  vx = Math.abs(vx * decay) < 0.02 ? 0 : quantize(vx * decay);
  vz = Math.abs(vz * decay) < 0.02 ? 0 : quantize(vz * decay);
  const out = {
    pos: { x: quantize(moved.feet.x), y: quantize(moved.feet.y), z: quantize(moved.feet.z) },
    velY: quantize(velY),
    grounded,
    vx: void 0,
    vz: void 0,
    jet: void 0,
    swim: void 0,
    stance: void 0,
    stamina: void 0,
    rest: void 0,
    sprint: void 0,
    winded: void 0,
    climb: void 0,
    airJumps: void 0,
    jumpHeld: void 0,
    chute: void 0,
    drop: void 0,
    slide: void 0,
    moveCd: void 0,
    dodge: void 0,
    roll: void 0,
    lean: void 0
  };
  if (vx || vz) {
    out.vx = vx;
    out.vz = vz;
  }
  if (jet) out.jet = jet;
  if (chest) out.swim = true;
  if (stance) out.stance = stance;
  if (stamina < 1) out.stamina = quantize(stamina);
  if (rest) out.rest = rest;
  if (sprint) out.sprint = sprint;
  if (winded) out.winded = winded;
  if (ladder && !jump) out.climb = true;
  if (env.airJumps && !grounded && (state.airJumps ?? 0) + airJumped) out.airJumps = (state.airJumps ?? 0) + airJumped;
  if (env.airJumps && jump) out.jumpHeld = true;
  if (chute && !grounded) out.chute = chute;
  if (drop && !grounded) out.drop = drop;
  if (slide) out.slide = slide;
  if (moveCd) out.moveCd = moveCd;
  if (dodge) {
    out.dodge = dodge;
    if (roll) out.roll = true;
  }
  if (lean) out.lean = lean;
  return out;
}
const CHUTE_PUSH_DECAY = 0.97;
const AIR_PUSH_DECAY = 0.99;
const PAD_RADIUS = 1.1;
const LUNAR_PAD_BOOST = 1.3;
function mapPads(entities, boost = 1) {
  return entities.filter((e) => e.kind === "pad").map((e) => ({ pos: { x: e.position[0], y: e.position[1], z: e.position[2] }, vy: (e.power ?? 14) * boost, vx: Math.sin(e.yaw ?? 0) * (e.push ?? 6) * boost, vz: Math.cos(e.yaw ?? 0) * (e.push ?? 6) * boost }));
}
function applyPads(pads, state) {
  if (!pads.length || !state.grounded) return state;
  for (const p of pads) {
    if (hypot(state.pos.x - p.pos.x, state.pos.z - p.pos.z) > PAD_RADIUS || Math.abs(state.pos.y - p.pos.y) > 0.6) continue;
    return { ...state, velY: p.vy, grounded: false, ...p.vx || p.vz ? { vx: quantize(p.vx), vz: quantize(p.vz) } : {} };
  }
  return state;
}
function padLandings(pads, physics, gravity = 1, zones = [], extra) {
  const out = [];
  for (const p of pads) {
    let pos = { x: p.pos.x, y: p.pos.y + 0.9, z: p.pos.z };
    let vy = p.vy;
    let vx = p.vx;
    let vz = p.vz;
    for (let t = 0; t < 6; t += TICK_DT) {
      const next = { x: pos.x + vx * TICK_DT, y: pos.y + vy * TICK_DT, z: pos.z + vz * TICK_DT };
      vy -= PLAYER.gravity * gravity * gravityAt(zones, { x: pos.x, y: pos.y - 0.9, z: pos.z }) * TICK_DT;
      vx *= AIR_PUSH_DECAY;
      vz *= AIR_PUSH_DECAY;
      if (vy < 0) {
        const reach = 1 + Math.abs(vy * TICK_DT);
        const world = physics.raycastWorld({ x: next.x, y: next.y, z: next.z }, { x: 0, y: -1, z: 0 }, reach);
        const more = extra ? extra(next, { x: 0, y: -1, z: 0 }, world ?? reach) : null;
        const down = more !== null && (world === null || more < world) ? more : world;
        if (down !== null) {
          out.push({ start: { ...p.pos }, end: { x: next.x, y: next.y - down, z: next.z } });
          break;
        }
      }
      pos = next;
    }
  }
  return out;
}
function navLinks(entities, physics, gravity = 1, extra) {
  return [...padLandings(mapPads(entities), physics, gravity, mapGravityZones(entities), extra), ...ladderLinks(mapLadders(entities)), ...portalLinks(mapPortals(entities)), ...ziplineLinks(mapZiplines(entities), physics), ...passageLinks(entities)];
}
const TP_BACK = 3;
const TP_SIDE = 0.6;
const TP_UP = 0.35;
const TP_WALL_GAP = 0.25;
const TP_MIN = 0.3;
const TP_AIM_REACH = 400;
const TP_AIM_MIN_AHEAD = 0.5;
function thirdPersonCamera(world, eye, yaw, pitch) {
  const fwd = viewDirection(yaw, pitch);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const ox = -fwd.x * TP_BACK + rx * TP_SIDE;
  const oy = -fwd.y * TP_BACK + TP_UP;
  const oz = -fwd.z * TP_BACK + rz * TP_SIDE;
  const len2 = Math.hypot(ox, oy, oz);
  const dir = { x: ox / len2, y: oy / len2, z: oz / len2 };
  const hit = world(eye, dir, len2);
  const d = hit === null ? len2 : Math.max(TP_MIN, hit - TP_WALL_GAP);
  return { pos: { x: eye.x + dir.x * d, y: eye.y + dir.y * d, z: eye.z + dir.z * d }, dist: d };
}
function thirdPersonAim(world, eye, yaw, pitch, bodies) {
  const cam = thirdPersonCamera(world, eye, yaw, pitch).pos;
  const fwd = viewDirection(yaw, pitch);
  let t = world(cam, fwd, TP_AIM_REACH) ?? TP_AIM_REACH;
  const b = bodies?.(cam, fwd, t);
  if (b !== null && b !== void 0 && b < t) t = b;
  const p = { x: cam.x + fwd.x * t, y: cam.y + fwd.y * t, z: cam.z + fwd.z * t };
  const ahead = (p.x - eye.x) * fwd.x + (p.y - eye.y) * fwd.y + (p.z - eye.z) * fwd.z;
  if (ahead < TP_AIM_MIN_AHEAD) return { yaw, pitch };
  return lookAngles(eye, p);
}
const RANDOM_LOOK_POOL = PICKABLE_LOOKS.map((l) => l.id);
function lookMix(a, b, c) {
  let h = Math.imul(a ^ 2654435769, 2246822507) ^ Math.imul(b + 1663821227, 3266489909) ^ Math.imul(c + 668265263, 374761393);
  h ^= h >>> 15;
  h = Math.imul(h, 739982445);
  h ^= h >>> 12;
  h = Math.imul(h, 695872825);
  h ^= h >>> 15;
  return h >>> 0;
}
function randomLook(seed, slot, life, avoid, pool = RANDOM_LOOK_POOL) {
  const i = lookMix(seed | 0, slot | 0, life | 0) % pool.length;
  const pick = pool[i];
  return pick === avoid && pool.length > 1 ? pool[(i + 1) % pool.length] : pick;
}
const ROULETTE_DATA = {
  characters: {
    "core.knight": "core.spear",
    "core.dapper": "core.smg",
    "core.boglurker": "core.goo_gun",
    "core.warlord": "core.flamethrower",
    "core.hyena": "core.battle_axe",
    "core.elder": "core.spear",
    "core.visitor": "core.laser_rifle",
    "core.ember": "core.burst_rifle",
    "core.t350": "core.lmg",
    "core.mei": "core.spear",
    "core.grizzelda": "core.arc_caster",
    "core.bonesworth": "core.freeze_ray",
    "core.ricochet": "core.disc_launcher",
    "core.dale": "core.shotgun",
    "core.grandpachains": "core.sawed_off",
    "core.hazmat": "core.flamethrower",
    "core.botboy": "core.pulse_pistol",
    "core.basile": "core.oil_slicker",
    "core.dustycolt": "core.revolver",
    "core.shiba": "core.smg",
    "core.bandit": "core.machine_pistol",
    "core.teddy": "core.bubble_blaster",
    "core.anubis": "core.singularity",
    "core.ansel": "core.spear",
    "core.gorgle": "core.goo_gun",
    "core.vanguard": "core.rifle",
    "core.punkin": "core.launcher",
    "core.bonejack": "core.sawed_off",
    "core.kato": "core.spear",
    "core.shaka": "core.rifle",
    "core.thornweaver": "core.spear",
    "core.croakley": "core.goo_gun",
    "core.snikkit": "core.nailgun",
    "core.pruitt": "core.lmg",
    "core.barnaby": "core.shotgun",
    "core.greyfang": "core.auto_shotgun",
    "core.frida": "core.freeze_ray",
    "core.larry": "core.sawed_off",
    "core.abe": "core.marksman",
    "core.resolvesoldier": "core.rifle",
    "core.zombiesoldier1": "core.rifle",
    "core.zombiesoldier2": "core.smg",
    "core.undeadsoldier": "core.burst_rifle",
    "core.orangeengineer": "core.nailgun",
    "core.crtrobot": "core.laser_rifle",
    "core.rollerbot": "core.launcher",
    "core.mummybot": "core.flak",
    "core.pharaoh": "core.spear",
    "core.stealthop": "core.smg",
    "core.medicautomaton": "core.auto_shotgun",
    "core.pinkalien": "core.laser_rifle",
    "core.seetah": "core.marksman",
    "core.bikergirl": "core.sawed_off",
    "core.emeraldrobot": "core.plasma",
    "core.spacemarine": "core.plasma",
    "core.skeletonbiker": "core.auto_shotgun",
    "core.hoboclown": "core.bubble_blaster",
    "core.butcher": "core.battle_axe",
    "core.oldtimer": "core.shotgun",
    "core.imperialguard": "core.spear",
    "core.goblinwarlord": "core.spear",
    "core.astronaut": "core.railgun",
    "core.darkastronaut": "core.plasma",
    "core.trex": "core.smg",
    "core.fishyfred": "core.bubble_blaster",
    "core.baseballbot": "core.baseball_bat",
    "core.cardinal": "core.burst_rifle",
    "core.gladiator": "core.spear",
    "core.tesla": "core.arc_caster",
    "core.churchill": "core.smg",
    "core.patton": "core.revolver",
    "core.sheetghost": "core.freeze_ray"
  },
  groups: {
    soldiers: "core.rifle",
    folk: "core.shotgun",
    space: "core.plasma",
    agency: "core.machine_pistol",
    legends: "core.spear",
    historical: "core.crossbow",
    animals: "core.smg",
    toys: "core.bubble_blaster",
    holiday: "core.flare_gun",
    machines: "core.laser_rifle",
    horror: "core.sawed_off"
  },
  jackpot: {
    "core.rifle": "core.lmg",
    "core.burst_rifle": "core.lmg",
    "core.marksman": "core.sniper",
    "core.sniper": "core.railgun",
    "core.smg": "core.lmg",
    "core.machine_pistol": "core.smg",
    "core.shotgun": "core.auto_shotgun",
    "core.sawed_off": "core.auto_shotgun",
    "core.spear": "core.battle_axe",
    "core.laser_rifle": "core.plasma",
    "core.plasma": "core.railgun",
    "core.pulse_pistol": "core.laser_rifle",
    "core.pistol": "core.hand_cannon",
    "core.revolver": "core.hand_cannon",
    "core.hand_cannon": "core.gilded_pistol",
    "core.flare_gun": "core.launcher",
    "core.launcher": "core.rockets",
    "core.rockets": "core.guided",
    "core.nailgun": "core.lmg",
    "core.goo_gun": "core.singularity",
    "core.bubble_blaster": "core.freeze_ray",
    "core.freeze_ray": "core.singularity",
    "core.arc_caster": "core.singularity",
    "core.oil_slicker": "core.flamethrower",
    "core.disc_launcher": "core.swarm",
    "core.flak": "core.auto_shotgun"
  },
  odds: { jackpot: 0.05, tiny: 0.04, pickJackpot: 0.15 },
  jackpotArmor: 50,
  tiny: { size: 0.65, speed: 1.08 },
  streakPick: 3,
  rerollEvery: 2,
  rerollMax: 2
};
const SIGNATURES = ROULETTE_DATA.characters;
const GROUP_SIGNATURES = ROULETTE_DATA.groups;
const JACKPOT_WEAPONS = ROULETTE_DATA.jackpot;
const STREAK_PICK_KILLS = ROULETTE_DATA.streakPick;
const PICK_CARDS = 3;
const REROLL_EVERY = ROULETTE_DATA.rerollEvery;
const REROLL_MAX = ROULETTE_DATA.rerollMax;
const JACKPOT_ODDS = ROULETTE_DATA.odds.jackpot;
const TINY_ODDS = ROULETTE_DATA.odds.tiny;
const PICK_JACKPOT_ODDS = ROULETTE_DATA.odds.pickJackpot;
const JACKPOT_ARMOR = ROULETTE_DATA.jackpotArmor;
const TINY_SIZE = ROULETTE_DATA.tiny.size;
const TINY_SPEED = ROULETTE_DATA.tiny.speed;
const VARIETY_EVERY = 3;
const SPAWN_CARD_SECONDS = 2;
const PICK_HOLD_SECONDS = 6;
const STORM_EVERY_SECONDS = 60;
const STORM_WARN_SECONDS = 3;
const STORM_SECONDS = 12;
const STORM_FACTORS = [0.35, 2.5, 0.55, 3];
const NO_REPEAT = 6;
const isRouletteSay = (say) => say !== void 0 && say >= ROULETTE_SAY_PICK && say <= ROULETTE_SAY_REROLL;
function signatureOf(look) {
  return SIGNATURES[look] ?? GROUP_SIGNATURES[lookBranch(look) ?? ""] ?? GROUP_SIGNATURES[lookGroup(look) ?? ""] ?? "core.rifle";
}
function signatureWeapon(look, jackpot, set) {
  if (!set) return null;
  const sig = isWeaponHidden(signatureOf(look)) ? "core.rifle" : signatureOf(look);
  const better = jackpot ? JACKPOT_WEAPONS[sig] : void 0;
  const id = better && !isWeaponHidden(better) ? better : sig;
  return inSetOr(set, id);
}
const unit = (seed, a, b) => lookMix(seed | 0, a | 0, b | 0) / 4294967296;
function rouletteDeck(seed, slot, round, n = RANDOM_LOOK_POOL.length) {
  const deck = shuffled(seed, slot, round, n);
  if (round === 0) return deck;
  const k = Math.min(NO_REPEAT, Math.floor(n / 3));
  const before = shuffled(seed, slot, round - 1, n);
  const tail = new Set(before.slice(n - k));
  for (let i = 0; i < k; i++) {
    if (!tail.has(deck[i])) continue;
    for (let j = k; j < n; j++) {
      if (tail.has(deck[j])) continue;
      [deck[i], deck[j]] = [deck[j], deck[i]];
      break;
    }
  }
  return deck;
}
function shuffled(seed, slot, round, n) {
  const deck = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = lookMix(seed ^ 1380930892, slot * 4099 + round, i) % (i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
function rouletteRoll(seed, slot, life) {
  const u = unit(seed ^ 19024, slot, life);
  return u < JACKPOT_ODDS ? "jackpot" : u < JACKPOT_ODDS + TINY_ODDS ? "tiny" : null;
}
const pickJackpot = (seed, slot, life, card) => unit(seed ^ 20555, slot, life * 8 + card) < PICK_JACKPOT_ODDS;
function bodyClass(look, rules) {
  const size = matchStats(look, rules).size;
  return size < 0.9 ? "small" : size > 1.1 ? "large" : "standard";
}
function bodyLine(look, rules, roll = null) {
  if (roll === "tiny") return "Tiny: hard to hit, quick, fragile";
  const cls = bodyClass(look, rules);
  return cls === "large" ? "Large: tougher, slower" : cls === "small" ? "Small: quick, hard to hit, fragile" : "Standard: all-round";
}
const rouletteSignatures = (r) => r.rouletteSignature !== false;
const rouletteJackpots = (r) => r.rouletteJackpots !== false;
const rouletteStreakPicks = (r) => r.rouletteStreakPick !== false;
class RouletteDirector {
  constructor(host) {
    this.host = host;
    this.storm.gravity = host.baseGravity;
  }
  host;
  seats = /* @__PURE__ */ new Map();
  pool = RANDOM_LOOK_POOL;
  /** Gravity storm (Lunar): 0 calm, 1 warning, 2 on; the tick the phase ends; the storm's gravity; storms so far. */
  storm = { phase: 0, until: 0, gravity: 1, count: 0 };
  get rules() {
    return this.host.rules;
  }
  seat(c) {
    let s = this.seats.get(c.slot);
    if (!s) {
      const deck = rouletteDeck(this.host.seed, c.slot, 0, this.pool.length);
      s = { round: 0, pos: 0, deck, next: "", life: 0, roll: null, spawnTick: 0, lifeKills: 0, pickEarned: false, offer: null, dueTick: 0, tokens: 0, towardToken: 0, played: /* @__PURE__ */ new Set(), scoredAs: /* @__PURE__ */ new Set(), giantKills: 0, airKills: 0, bonus: 0, picks: 0, rerolls: 0, jackpots: 0, shortest: null };
      s.next = this.draw(s, c.slot);
      this.seats.set(c.slot, s);
    }
    return s;
  }
  /** The next card off a slot's deck (a new round of the roster when it runs out). */
  draw(s, slot) {
    if (s.pos >= s.deck.length) {
      s.round++;
      s.pos = 0;
      s.deck = rouletteDeck(this.host.seed, slot, s.round, this.pool.length);
    }
    return this.pool[s.deck[s.pos++]];
  }
  /** The cards a slot will be dealt next (the client preloads them): its next card, then the deck's following ones. */
  upcoming(c, n) {
    const s = this.seat(c);
    const out = [s.next];
    let round = s.round;
    let pos = s.pos;
    let deck = s.deck;
    while (out.length < n) {
      if (pos >= deck.length) {
        round++;
        pos = 0;
        deck = rouletteDeck(this.host.seed, c.slot, round, this.pool.length);
      }
      out.push(this.pool[deck[pos++]]);
    }
    return out;
  }
  /**
   * A life begins: the look it plays (the pick chosen, else the next card) and its roll. The match then sets the
   * look's body and loadout, and calls `equip`.
   */
  deal(c) {
    const s = this.seat(c);
    s.life++;
    let look = s.next;
    let roll = this.rolls ? rouletteRoll(this.host.seed, c.slot, s.life) : null;
    if (s.offer) {
      const i = Math.max(0, s.offer.chosen);
      look = s.offer.cards[i] ?? look;
      roll = s.offer.jackpots[i] && this.rolls ? "jackpot" : roll === "jackpot" ? null : roll;
      if (s.offer.chosen >= 0) s.picks++;
      s.offer = null;
    }
    s.next = this.draw(s, c.slot);
    s.roll = roll;
    s.spawnTick = this.host.tick();
    s.lifeKills = 0;
    s.pickEarned = false;
    s.played.add(look);
    if (roll === "jackpot") s.jackpots++;
    return { look, roll };
  }
  get rolls() {
    return rouletteJackpots(this.rules);
  }
  /** The weapon this life spawns holding (signature loadouts), or null: none to add. */
  signatureFor(c) {
    if (!rouletteSignatures(this.rules)) return null;
    return signatureWeapon(c.look, this.seat(c).roll === "jackpot", this.host.weaponSet());
  }
  /** After the match set the body and the loadout: a jackpot's armour, a tiny body; the spawn's announcements (spawn protection is the match's: content/match-play.json). */
  equip(c) {
    const s = this.seat(c);
    if (s.roll === "jackpot") {
      c.armor = Math.max(c.armor, JACKPOT_ARMOR);
      this.host.emit({ e: "rl", a: "jackpot", s: c.slot, l: c.look });
    } else if (s.roll === "tiny") {
      c.size *= TINY_SIZE;
      c.speedMul *= TINY_SPEED;
    }
  }
  /** The look a slot plays this life, its roll (for snapshots and the spawn event). */
  rollOf(c) {
    return this.seats.get(c.slot)?.roll ?? null;
  }
  /** A team kill: it ends the killer's kills this life (toward a streak pick); a pick already earned stays. */
  endStreak(killer) {
    if (killer.kind === "npc") return;
    this.seat(killer).lifeKills = 0;
  }
  /**
   * A kill (after the match booked it; `killer` scores, not a team kill). Returns the bonus points the killer earns
   * (Giant Slayer, an air kill with Lunar, the variety bonus) and, with Swap on kill, the look the killer becomes.
   */
  onKill(victim, killer, scored) {
    const v = this.seat(victim);
    const lived = this.host.tick() - v.spawnTick;
    if (victim.kind !== "npc" && (!v.shortest || lived < v.shortest.ticks) && v.life > 0) v.shortest = { ticks: lived, look: victim.look };
    let bonus = 0;
    let swap = null;
    if (killer && scored && killer !== victim && killer.kind !== "npc") {
      const k = this.seat(killer);
      k.lifeKills++;
      if (rouletteStreakPicks(this.rules) && k.lifeKills === STREAK_PICK_KILLS && !k.pickEarned) {
        k.pickEarned = true;
        this.host.emit({ e: "rl", a: "pick", s: killer.slot });
      }
      if (this.rules.rouletteRerolls && k.tokens < REROLL_MAX && ++k.towardToken >= REROLL_EVERY) {
        k.towardToken = 0;
        k.tokens++;
        this.host.emit({ e: "rl", a: "token", s: killer.slot, n: k.tokens });
      }
      if (this.rolls && bodyClass(killer.look, this.rules) === "small" && bodyClass(victim.look, this.rules) === "large") {
        k.giantKills++;
        bonus++;
        this.host.emit({ e: "rl", a: "giant", s: killer.slot, t: victim.slot });
      }
      if (this.rules.lunar && !killer.move.grounded && !killer.move.climb && !killer.move.swim && killer.move.zip === void 0 && !killer.mount) {
        k.airKills++;
        bonus++;
        this.host.emit({ e: "rl", a: "air", s: killer.slot });
      }
      if (this.rules.rouletteVariety && !k.scoredAs.has(killer.look)) {
        k.scoredAs.add(killer.look);
        if (k.scoredAs.size % VARIETY_EVERY === 0) {
          bonus++;
          this.host.emit({ e: "rl", a: "variety", s: killer.slot, n: k.scoredAs.size });
        }
      }
      if (this.rules.rouletteSwapOnKill && victim.look !== killer.look && victim.kind !== "npc") {
        swap = victim.look;
        k.played.add(swap);
      }
      k.bonus += bonus;
    }
    if (victim.kind !== "npc" && v.pickEarned) this.offerPick(victim, v);
    return { bonus, swap };
  }
  /** A streak pick: three cards (the next and the two after), each with its own jackpot chance; the respawn waits for the choice. */
  offerPick(c, s) {
    const cards = [s.next];
    while (cards.length < PICK_CARDS) cards.push(this.draw(s, c.slot));
    const jackpots = cards.map((_, i) => this.rolls && pickJackpot(this.host.seed, c.slot, s.life, i));
    s.offer = { cards, jackpots, chosen: -1 };
    s.pickEarned = false;
    s.dueTick = c.respawnTick;
    if (c.kind === "human") c.respawnTick = Math.max(c.respawnTick, this.host.tick() + Math.round(PICK_HOLD_SECONDS * TICK_RATE));
  }
  /** A player's Roulette input (`say`): pick a card of the streak pick, or spend a reroll token. True when it was Roulette's. */
  input(c, say) {
    if (!isRouletteSay(say)) return false;
    const s = this.seat(c);
    if (c.alive) return true;
    if (say === ROULETTE_SAY_REROLL) this.reroll(c, s);
    else this.choose(c, s, say - ROULETTE_SAY_PICK);
    return true;
  }
  choose(c, s, i) {
    if (!s.offer || s.offer.chosen >= 0 || i < 0 || i >= s.offer.cards.length) return;
    s.offer.chosen = i;
    c.respawnTick = Math.max(this.host.tick(), Math.min(c.respawnTick, s.dueTick || c.respawnTick));
    this.host.emit({ e: "rl", a: "chose", s: c.slot, l: s.offer.cards[i] });
  }
  /** Earned rerolls: a token spent while down deals a new next card (or a new pick). */
  reroll(c, s) {
    if (!this.rules.rouletteRerolls || s.tokens <= 0) return;
    if (s.offer && s.offer.chosen >= 0) return;
    s.tokens--;
    s.rerolls++;
    s.next = this.draw(s, c.slot);
    if (s.offer) {
      const cards = [s.next];
      while (cards.length < PICK_CARDS) cards.push(this.draw(s, c.slot));
      s.offer = { cards, jackpots: cards.map((_, i) => this.rolls && pickJackpot(this.host.seed, c.slot, s.life + 100 * s.rerolls, i)), chosen: -1 };
    }
    this.host.emit({ e: "rl", a: "reroll", s: c.slot, l: s.next, n: s.tokens });
  }
  /**
   * A bot's choices while down (it has no screen): the pick's jackpot card, else the body it plays best (the bigger
   * one for a pusher, the smaller for a flanker), else the first; a reroll token spent on a next card of a size it plays
   * badly, or rather than waste one at the most.
   */
  botChoose(c, style) {
    const s = this.seats.get(c.slot);
    if (!s || c.alive) return;
    if (this.rules.rouletteRerolls && s.tokens > 0 && !s.offer) {
      const cls = bodyClass(s.next, this.rules);
      const bad = style.push && cls === "small" || style.flank && cls === "large";
      if (bad || s.tokens >= REROLL_MAX) this.reroll(c, s);
    }
    if (s.offer && s.offer.chosen < 0) {
      const score = (look, i) => {
        const cls = bodyClass(look, this.rules);
        const fit = style.push ? cls === "large" ? 2 : cls === "small" ? -1 : 0 : style.flank ? cls === "small" ? 2 : cls === "large" ? -1 : 0 : 0;
        return (s.offer.jackpots[i] ? 10 : 0) + fit + matchStats(look, this.rules).health / 100;
      };
      let best = 0;
      for (let i = 1; i < s.offer.cards.length; i++) if (score(s.offer.cards[i], i) > score(s.offer.cards[best], best)) best = i;
      this.choose(c, s, best);
    }
  }
  /** A player is leaving: their seat goes (a new one in the slot starts a deck of its own). */
  forget(slot) {
    this.seats.delete(slot);
  }
  /** A new round: back to fresh decks, tokens and counts; the storm calms. */
  reset() {
    this.seats.clear();
    this.calm();
  }
  /** The match's own gravity (the storm over). */
  calmGravity() {
    this.storm.phase = 0;
    this.storm.gravity = this.host.baseGravity;
    return this.host.baseGravity;
  }
  /** Play begins (or begins again): the storm is calm, the next one a minute away. */
  calm() {
    this.storm = { phase: 0, until: this.host.tick() + this.stormCalm(), gravity: this.host.baseGravity, count: 0 };
  }
  stormCalm() {
    return Math.round((STORM_EVERY_SECONDS - STORM_WARN_SECONDS) * TICK_RATE);
  }
  /**
   * Once a tick while in play: the gravity storm (Lunar). Returns the gravity multiple the match plays now (the base,
   * or the storm's while it blows).
   */
  step() {
    if (!this.rules.lunar) return this.host.baseGravity;
    const t = this.host.tick();
    const st = this.storm;
    if (st.until === 0) st.until = t + this.stormCalm();
    if (t >= st.until) {
      if (st.phase === 0) {
        st.phase = 1;
        st.until = t + STORM_WARN_SECONDS * TICK_RATE;
        const f = STORM_FACTORS[(lookMix(this.host.seed, 21332, 0) + st.count) % STORM_FACTORS.length];
        st.gravity = Math.max(0.1, Math.min(1.6, Math.round(this.host.baseGravity * f * 100) / 100));
        this.host.emit({ e: "rl", a: "storm", n: 1, g: st.gravity });
      } else if (st.phase === 1) {
        st.phase = 2;
        st.until = t + STORM_SECONDS * TICK_RATE;
        st.count++;
        this.host.emit({ e: "rl", a: "storm", n: 2, g: st.gravity });
      } else {
        st.phase = 0;
        st.until = t + this.stormCalm();
        st.gravity = this.host.baseGravity;
        this.host.emit({ e: "rl", a: "storm", n: 0, g: st.gravity });
      }
    }
    return st.phase === 2 ? st.gravity : this.host.baseGravity;
  }
  /** The storm for snapshots (`rl`): [phase, seconds left in it, gravity now ×100, the storm's gravity ×100]; null without Lunar. */
  snapshot() {
    if (!this.rules.lunar) return null;
    const st = this.storm;
    const left = Math.max(0, Math.ceil((st.until - this.host.tick()) / TICK_RATE));
    return [st.phase, left, Math.round((st.phase === 2 ? st.gravity : this.host.baseGravity) * 100), Math.round(st.gravity * 100)];
  }
  /** What a player sees of their own Roulette state (PrivateState.rp). */
  privateState(c) {
    const s = this.seat(c);
    return {
      n: s.next,
      ...this.rules.rouletteRerolls ? { t: s.tokens } : {},
      ...s.offer ? { o: s.offer.cards, oj: s.offer.jackpots.reduce((b, j, i) => b | (j ? 1 << i : 0), 0), oc: s.offer.chosen } : {},
      ...s.pickEarned ? { pe: 1 } : {},
      ...s.roll ? { j: s.roll === "jackpot" ? 1 : 2 } : {},
      ...s.lifeKills ? { lk: s.lifeKills } : {}
    };
  }
  /** Counts for the scorecard (bot-report): picks taken, rerolls spent, jackpots and Giant Slayer kills, and the characters each played. */
  stats(slot) {
    const s = this.seats.get(slot);
    return s ? { picks: s.picks, rerolls: s.rerolls, jackpots: s.jackpots, giant: s.giantKills, air: s.airKills, bonus: s.bonus, played: s.played.size } : null;
  }
  /**
   * The awards at the end of a match, among the players still in it: Shapeshifter (most different characters),
   * Giant Slayer (most kills of large characters as a small one), Moonwalker (most air kills, with Lunar on), Unluckiest
   * Roll (the shortest life). Ties go to the lower slot; an award nobody earned isn't given.
   */
  awards(players) {
    const out = [];
    const seats = players.filter((p) => p.kind !== "npc").map((p) => [p, this.seats.get(p.slot)]).filter((x) => !!x[1]);
    const best = (value) => {
      let top = null;
      for (const x of seats) if (value(x[1]) > 0 && (!top || value(x[1]) > value(top[1]) || value(x[1]) === value(top[1]) && x[0].slot < top[0].slot)) top = x;
      return top;
    };
    const shape = best((s) => s.played.size);
    if (shape && shape[1].played.size >= 2) out.push(["shapeshifter", shape[0].slot, shape[1].played.size]);
    const giant = best((s) => s.giantKills);
    if (giant) out.push(["giantslayer", giant[0].slot, giant[1].giantKills]);
    if (this.rules.lunar) {
      const moon = best((s) => s.airKills);
      if (moon) out.push(["moonwalker", moon[0].slot, moon[1].airKills]);
    }
    let unlucky = null;
    for (const x of seats) if (x[1].shortest && (!unlucky || x[1].shortest.ticks < unlucky[1].shortest.ticks)) unlucky = x;
    if (unlucky) out.push(["unlucky", unlucky[0].slot, Math.round(unlucky[1].shortest.ticks / TICK_RATE * 10), unlucky[1].shortest.look]);
    return out;
  }
}
const A = MATCH_PLAY.awards;
const NEMESIS_RUN = MATCH_PLAY.callouts.nemesis;
class MatchAwards {
  tally = /* @__PURE__ */ new Map();
  /** Kills of `victim` by `killer` this match: `killer * 4096 + victim` -> kills. */
  pair = /* @__PURE__ */ new Map();
  /** Kills in a row of `victim` by `killer` with none back (the nemesis callout). */
  run = /* @__PURE__ */ new Map();
  of(slot) {
    let t = this.tally.get(slot);
    if (!t) this.tally.set(slot, t = { shots: 0, hits: 0, streak: 0, best: 0, revenge: 0, lastKiller: -1 });
    return t;
  }
  reset() {
    this.tally.clear();
    this.pair.clear();
    this.run.clear();
  }
  /**
   * Rounds fired and hits on enemies from a tick's events: a shot's rounds (each pellet; one still in flight hits or
   * misses with its impact), and the impacts of rounds that were. `counts(slot)`: a player or bot (not an NPC);
   * `enemies(a, b)`: whether a hit of b by a counts (not a teammate, a vehicle or a prop).
   */
  events(events, counts, enemies, rounds) {
    for (const e of events) {
      if (e.e === "shot") {
        if (!counts(e.s) || !rounds(e.w)) continue;
        const t = this.of(e.s);
        const flying = e.fl?.length ? new Set(e.fl) : null;
        for (let i = 0; i < e.to.length; i++) {
          t.shots++;
          const h = e.hit[i];
          if (!flying?.has(i) && h !== null && h !== void 0 && enemies(e.s, h)) t.hits++;
        }
      } else if (e.e === "impact") {
        if (!counts(e.s) || !rounds(e.w)) continue;
        if (e.hit !== null && enemies(e.s, e.hit)) this.of(e.s).hits++;
      }
    }
  }
  /**
   * A kill that scores (`killer` a player or bot downing an enemy, not a team kill or their own fall), or a death
   * that doesn't (`killer` null: a fall, their own grenade). Returns the callouts it makes.
   */
  kill(killer, victim) {
    const out = [];
    const v = this.of(victim);
    v.streak = 0;
    if (killer === null || killer === victim) return out;
    const k = this.of(killer);
    k.streak++;
    k.best = Math.max(k.best, k.streak);
    const key = killer * 4096 + victim;
    this.pair.set(key, (this.pair.get(key) ?? 0) + 1);
    if (k.lastKiller === victim) {
      k.revenge++;
      k.lastKiller = -1;
      out.push({ a: "revenge", s: killer, t: victim });
    }
    v.lastKiller = killer;
    this.run.delete(victim * 4096 + killer);
    const run = (this.run.get(key) ?? 0) + 1;
    this.run.set(key, run);
    if (run === NEMESIS_RUN) out.push({ a: "nemesis", s: killer, t: victim, n: run });
    return out;
  }
  /** A team kill: it ends the killer's streak (Longest Streak) and earns nothing (no pair, no revenge, no nemesis run). */
  endStreak(slot) {
    const t = this.tally.get(slot);
    if (t) t.streak = 0;
  }
  /**
   * The awards for the players still in the match (`slots`, in slot order; ties go to the lower slot; an award
   * nobody earned isn't given).
   */
  awards(slots) {
    const out = [];
    const here = new Set(slots);
    const rows = [...slots].sort((a, b) => a - b).map((s) => [s, this.tally.get(s)]).filter((x) => !!x[1]);
    const top = (value, min) => {
      let best = null;
      for (const x of rows) if (value(x[1]) >= min && (!best || value(x[1]) > value(best[1]))) best = x;
      return best;
    };
    const acc = top((t) => t.shots >= A.accuracyMinShots ? t.hits / t.shots : -1, 0);
    if (acc && acc[1].hits > 0) out.push(["accurate", acc[0], Math.round(acc[1].hits / acc[1].shots * 100), acc[1].shots]);
    const streak = top((t) => t.best, A.streakMin);
    if (streak) out.push(["streak", streak[0], streak[1].best]);
    let nemesis = null;
    for (const [key, n] of this.pair) {
      const killer = Math.floor(key / 4096);
      const victim = key % 4096;
      if (!here.has(killer) || n < A.nemesisMin) continue;
      if (!nemesis || n > nemesis[2] || n === nemesis[2] && (killer < nemesis[0] || killer === nemesis[0] && victim < nemesis[1])) nemesis = [killer, victim, n];
    }
    if (nemesis) out.push(["nemesis", nemesis[0], nemesis[2], nemesis[1]]);
    const revenge = top((t) => t.revenge, A.revengeMin);
    if (revenge) out.push(["revenge", revenge[0], revenge[1].revenge]);
    return out;
  }
  /** For bot-report and tests: rounds fired and hit, best streak and revenge kills of a slot. */
  stats(slot) {
    const t = this.tally.get(slot);
    return t ? { shots: t.shots, hits: t.hits, best: t.best, revenge: t.revenge } : null;
  }
}
function awardText(a, name) {
  const who = name(a[1]);
  switch (a[0]) {
    case "accurate":
      return { title: "Most Accurate", line: `${who}: ${a[2]}% of ${a[3] ?? 0} rounds on target` };
    case "streak":
      return { title: "Longest Streak", line: `${who}: ${a[2]} kills in one life` };
    case "nemesis":
      return { title: "Nemesis", line: `${who}: downed ${typeof a[3] === "number" ? name(a[3]) : "one player"} ${a[2]} times` };
    case "revenge":
      return { title: "Most Revenge Kills", line: `${who}: ${a[2]} ${a[2] === 1 ? "payback" : "paybacks"}` };
    case "shapeshifter":
      return { title: "Shapeshifter", line: `${who}: ${a[2]} different characters` };
    case "giantslayer":
      return { title: "Giant Slayer", line: `${who}: ${a[2]} large ${a[2] === 1 ? "character" : "characters"} downed as a small one` };
    case "moonwalker":
      return { title: "Moonwalker", line: `${who}: ${a[2]} air ${a[2] === 1 ? "kill" : "kills"}` };
    case "bestsquad":
      return { title: "Best Squad", line: `${who}'s squad: ${a[2]} points` };
    case "squadmvp":
      return { title: "Squad MVP", line: `${who}: ${a[2]} points` };
    case "unlucky":
      return { title: "Unluckiest Roll", line: `${who} as ${getLook(String(a[3])).name}: down in ${(a[2] / 10).toFixed(1)} s` };
  }
}
const IMPACT = {
  /** Shove (m/s along the shot) at stopping power 1, for a full-damage hit (3.6 before the owner's "punchier" of 2026-11-16). */
  shove: 4.4,
  /** Share of speed taken away at stopping power 1 (0.42 before 2026-11-16). */
  slow: 0.48,
  /** Stagger seconds at stopping power 0 and at 1 (0.12-0.42 before 2026-11-16). */
  minSeconds: 0.12,
  maxSeconds: 0.5,
  /**
   * Caps per stagger window: total shove (m/s), deepest slow, longest window. The no-stun-lock caps (slow, window,
   * immunity) are as they were; the shove's cap grew with the shove (4.5 at 3.6), so one full blast is never cut.
   */
  maxShove: 5.5,
  maxSlow: 0.5,
  maxStaggerSeconds: 0.6,
  /** After a window: no stopping power for this long. */
  immunitySeconds: 0.5,
  /** Someone in the air has no ground to take the shove back off: it is this much harder too (on top of the cap). */
  airShove: 1.5
};
const STOPPING_BY_CATEGORY = {
  // Owner, 2026-11-16 ("punchier please"): the heavy hitters most, rifles a little more (through IMPACT.shove), SMGs
  // and pistols as light as before (0.12 and 0.15 at the old shove).
  pistol: 0.12,
  smg: 0.1,
  rifle: 0.3,
  shotgun: 1,
  sniper: 1,
  explosive: 0.4,
  melee: 0.55,
  special: 0.25
};
const STOPPING_BY_FAMILY = { revolver: 0.75, battle_rifle: 0.6 };
const DEFAULT_STOPPING = 0.3;
function stoppingPower(def) {
  if (def.stoppingPower !== void 0) return Math.max(0, Math.min(1, def.stoppingPower));
  const fam = def.family ? STOPPING_BY_FAMILY[def.family] : void 0;
  if (fam !== void 0) return fam;
  return def.category ? STOPPING_BY_CATEGORY[def.category] : DEFAULT_STOPPING;
}
function staggerOf(power) {
  return { shove: IMPACT.shove * power, slow: IMPACT.slow * power, ticks: Math.round((IMPACT.minSeconds + (IMPACT.maxSeconds - IMPACT.minSeconds) * power) * TICK_RATE) };
}
const newImpact = () => ({ ticks: 0, elapsed: 0, slow: 0, shove: 0, immune: 0 });
const MAX_STAGGER_TICKS = Math.round(IMPACT.maxStaggerSeconds * TICK_RATE);
const IMMUNE_TICKS = Math.round(IMPACT.immunitySeconds * TICK_RATE);
function hitImpact(s, power, share = 1) {
  if (power <= 0 || share <= 0 || s.immune > 0) return 0;
  if (s.ticks === 0) {
    s.elapsed = 0;
    s.slow = 0;
    s.shove = 0;
  }
  const one = staggerOf(power);
  const k = Math.min(1, share);
  const shove = Math.max(0, Math.min(one.shove * k, IMPACT.maxShove - s.shove));
  s.shove += shove;
  const cap = Math.min(IMPACT.maxSlow, Math.max(s.slow, one.slow));
  s.slow = Math.min(cap, s.slow + one.slow * k);
  s.ticks = Math.max(s.ticks, Math.min(one.ticks, MAX_STAGGER_TICKS - s.elapsed));
  return shove;
}
function stepImpact(s) {
  if (s.ticks > 0) {
    s.ticks--;
    s.elapsed++;
    if (s.ticks === 0) {
      s.slow = 0;
      s.shove = 0;
      s.elapsed = 0;
      s.immune = IMMUNE_TICKS;
    }
  } else if (s.immune > 0) s.immune--;
}
const impactSpeed = (s) => s.ticks > 0 ? 1 - s.slow : 1;
function blastKnockback(spec) {
  if (spec.knockback !== void 0) return spec.knockback;
  if (spec.splashDamage < 35) return 0;
  return Math.max(6, Math.min(13, 4 + spec.splashDamage * 0.06));
}
const BLAST = {
  /** Strength left at the edge of the radius (linear from 1 at the centre). */
  edge: 0.4,
  out: 0.85,
  lift: 0.9,
  liftFromBelow: 0.35,
  /** The least lift, for a blast above you. */
  minLift: 0.35,
  /** Your own blast: a little less sideways, a little less up (a rocket jump of about 2.4 m). */
  selfOut: 0.7,
  selfLift: 0.8
};
function blastThrow(dir, d, radius, knockback, self = false) {
  if (knockback <= 0 || d > radius) return { x: 0, y: 0, z: 0 };
  const speed = knockback * (1 - (1 - BLAST.edge) * Math.max(0, d / radius));
  const h = hypot(dir.x, dir.z);
  const out = speed * (self ? BLAST.selfOut : BLAST.out);
  const lift = speed * Math.max(BLAST.minLift, BLAST.lift + BLAST.liftFromBelow * dir.y) * (self ? BLAST.selfLift : 1);
  return h > 0.05 ? { x: dir.x / h * out * Math.min(1, h * 1.5), y: lift, z: dir.z / h * out * Math.min(1, h * 1.5) } : { x: 0, y: lift, z: 0 };
}
const HOLD_KINDS = ["resupply", "heal"];
const HOLD_SECONDS = { resupply: 1.5, heal: 2.5 };
const holdTicks = (kind) => Math.round(HOLD_SECONDS[kind] * TICK_RATE);
function startHold(kind, tick, weapon, on) {
  return { kind, ...on, start: tick, ticks: holdTicks(kind), weapon };
}
function stepHold(h, tick, s) {
  if (!s.held) return "released";
  if (!s.inReach) return "moved";
  if (s.fired && h.kind === "resupply") return "fired";
  if (s.weapon !== h.weapon) return "swapped";
  if (s.hurtAt !== void 0 && s.hurtAt >= h.start) return "hurt";
  return tick - h.start >= h.ticks ? "done" : null;
}
const HOLD_CANCEL_TEXT = {
  released: "let go too soon",
  moved: "moved away",
  fired: "fired",
  swapped: "switched weapons",
  hurt: "took a hit",
  gone: "nothing left there"
};
const HOLD_LABEL = { resupply: "Resupplying", heal: "Healing" };
const isHoldHealTool = (def) => !!def.heal && def.fireIntervalTicks >= 30;
const HOLD_HEAL_SCALE = 2;
const HOLD_HEAL_SLACK = 1;
const SUBSTEPS = 2;
const GRAVITY = PLAYER.gravity;
const REST_TICKS = 30;
const MAX_SPIN = 14;
const MAX_SPEED = 60;
const CONTACT_PUSH = 2.5;
const WHEEL_PUSH = 1.2;
const TYRE_AHEAD = 0.75;
const STEP_UP = 0.32;
const STEP_FLAT = 0.985;
const KNOCK_KEEP = 0.92;
const HULL_FRICTION = 0.55;
const HULL_BOUNCE = 0.15;
const RUBBER = 8;
const RUBBER_SCALE = 0.04;
const RUBBER_DAMP = 3;
const RUBBER_RETURN = 0.2;
const WHEEL_MOST = 8;
const EDGE_MOST = 6;
const WHEEL_FACING = 0.35;
const setups = /* @__PURE__ */ new WeakMap();
function rigidOf(def) {
  let s = setups.get(def);
  if (s !== void 0) return s;
  const v = def.vehicle;
  const t = v?.rigid;
  const susp = v?.suspension;
  if (!v || !t || !susp || v.hover || v.fly) s = null;
  else {
    const points = susp.wheels ?? def.wheels?.at.map(([x, , z]) => [x, z]) ?? [];
    const n = points.length;
    const hubY = susp.hub ?? def.wheels?.at[0]?.[1] ?? 0.4;
    const w = 2 * Math.PI * susp.freq;
    const [hx, hy, hz] = def.half;
    const ix = ((2 * hy) ** 2 + (2 * hz) ** 2) / 12 * t.inertia;
    const iy = ((2 * hx) ** 2 + (2 * hz) ** 2) / 12 * t.inertia;
    const iz = ((2 * hx) ** 2 + (2 * hy) ** 2) / 12 * t.inertia;
    const probeR = Math.min(hx * 0.8, hy * 0.6);
    s = n >= 3 ? {
      ...t,
      points,
      hubY,
      radius: def.wheels?.radius ?? hubY,
      travel: susp.travel,
      bump: susp.bump,
      k: w * w / n,
      c: 2 * susp.damping * w / n,
      lock: susp.steer,
      half: def.half,
      invI: [1 / ix, 1 / iy, 1 / iz],
      maxSpeed: v.maxSpeed,
      reverseSpeed: v.reverseSpeed,
      accel: v.accel,
      idleBrake: v.idleBrake ?? 10,
      drift: v.drift ?? 0,
      probeR,
      // Short of the axles and high in the hull: only walls and what the hull itself hits (the wheels ride over
      // a ramp's foot or a step under its ends).
      probeHalf: Math.max(0.05, Math.min(hz - probeR - 0.1, Math.min(...points.map((p) => Math.abs(p[1]))) * 0.8 - probeR)),
      probeY: hy + 0.15,
      belly: Math.max(0.05, def.rideHeight ?? 0.05),
      ...hullOf(points, hubY, def.wheels?.radius ?? hubY, def.half, Math.max(0.05, def.rideHeight ?? 0.05))
    } : null;
  }
  setups.set(def, s);
  return s;
}
const HULL_BORDER = 0.08;
function hullOf(points, hubY, radius, half, belly) {
  const [hx, hy, hz] = half;
  const b = HULL_BORDER;
  const front = Math.max(...points.map((p) => p[1]));
  const rear = Math.min(...points.map((p) => p[1]));
  const wide = Math.max(...points.map((p) => Math.abs(p[0])));
  const midY = hubY + radius * 0.5;
  const reach = Math.sqrt(Math.max(0, radius * radius - (midY - hubY) ** 2));
  const out = [];
  const ring = (x, y, z0, z1) => {
    for (const sx of [-1, 1]) for (const z of [z0, z1]) out.push(sx * (x - b), y, z);
  };
  ring(Math.min(wide * 0.85, hx - b), Math.max(belly, hubY) + b, rear + b, front - b);
  ring(Math.min(wide, hx - b), midY, Math.max(-hz + b, rear - reach + b), Math.min(hz - b, front + reach - b));
  ring(Math.min(wide * 0.85, hx - b), Math.max(midY + 0.2, 2 * hy * 0.95 - b), -hz * 0.6, hz * 0.5);
  return { hullPoints: out, hullBorder: b, hullFriction: 0.2 };
}
const v3 = (x, y, z) => ({ x, y, z });
const add = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
const scale = (a, k) => v3(a.x * k, a.y * k, a.z * k);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const len = (a) => Math.sqrt(dot(a, a));
const norm = (a) => {
  const l = len(a);
  return l > 1e-9 ? scale(a, 1 / l) : v3(0, 0, 0);
};
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
function rotate(q, v) {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return v3(v.x + q.w * tx + (q.y * tz - q.z * ty), v.y + q.w * ty + (q.z * tx - q.x * tz), v.z + q.w * tz + (q.x * ty - q.y * tx));
}
function unrotate(q, v) {
  return rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, v);
}
function yawQuat(yaw) {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}
function yawPitchRoll(q) {
  const f = rotate(q, v3(0, 0, 1));
  const r = rotate(q, v3(1, 0, 0));
  const u = rotate(q, v3(0, 1, 0));
  return { yaw: Math.atan2(f.x, f.z), pitch: Math.asin(clamp(f.y, -1, 1)), roll: -Math.atan2(r.y, u.y) };
}
function newRigid(setup, pos, yaw) {
  return { pos: { ...pos }, q: yawQuat(yaw), vel: v3(0, 0, 0), spin: v3(0, 0, 0), steer: 0, tipped: 0, righting: 0, air: 0, airIn: [0, 0], comp: setup.points.map(() => 0), contact: setup.points.length, sliding: 0, hull: false, rest: 0 };
}
function uprightness(s) {
  return rotate(s.q, v3(0, 1, 0)).y;
}
function tippedOver(s, up = uprightness(s)) {
  return up < 0.45 && s.contact < 2 && len(s.vel) < 2.5 && !(s.contact === 0 && !s.hull);
}
function rigidSpeeds(s) {
  const f = rotate(s.q, v3(0, 0, 1));
  const h = Math.hypot(f.x, f.z) || 1;
  const fx = f.x / h;
  const fz = f.z / h;
  return { forward: s.vel.x * fx + s.vel.z * fz, side: s.vel.x * fz - s.vel.z * fx };
}
function groundHolds(s, t, world) {
  const up = rotate(s.q, v3(0, 1, 0));
  const down = scale(up, -1);
  const start = t.bump + 0.15;
  for (let i = 0; i < t.points.length; i++) {
    const [x, z] = t.points[i];
    const a = add(s.pos, rotate(s.q, v3(x, t.hubY + start, z)));
    const h = world.ray(a, down, start + t.radius + t.travel + 0.05);
    if (!h || h.dist <= 1e-3 || dot(h.normal, up) <= WHEEL_FACING) return false;
    const comp = t.radius - (h.dist - start);
    if (Math.abs(comp - (s.comp[i] ?? 0)) > 5e-3) return false;
  }
  return true;
}
function invInertia(s, t, v) {
  const b = unrotate(s.q, v);
  return rotate(s.q, v3(b.x * t.invI[0], b.y * t.invI[1], b.z * t.invI[2]));
}
function solveContacts(s, t, com, stops, tickSpeed) {
  const total = stops.map(() => 0);
  const fwd = rotate(s.q, v3(0, 0, 1));
  const before = dot(s.vel, fwd);
  const speedBefore = len(s.vel);
  const wheelsOnly = stops.every((c) => c.wheel);
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < stops.length; i++) {
      const c = stops[i];
      const r = sub(c.at, com);
      const vel = add(s.vel, cross(s.spin, r));
      const vn = dot(vel, c.n);
      const out = c.depth > 0.01 ? c.wheel ? Math.min(WHEEL_PUSH, (c.depth - 0.01) * 5) : Math.min(CONTACT_PUSH, (c.depth - 0.01) * 10) : 0;
      const rn = cross(r, c.n);
      const k = 1 + dot(c.n, cross(invInertia(s, t, rn), r));
      const j = Math.max(-total[i], (out - vn) / k);
      if (j === 0) continue;
      total[i] += j;
      s.vel = add(s.vel, scale(c.n, j));
      s.spin = add(s.spin, invInertia(s, t, scale(rn, j)));
      if (!c.friction || total[i] <= 0) continue;
      const v2 = add(s.vel, cross(s.spin, r));
      const vt = sub(v2, scale(c.n, dot(v2, c.n)));
      const vtl = len(vt);
      if (vtl < 1e-5) continue;
      const dir = scale(vt, 1 / vtl);
      const rt = cross(r, dir);
      const kt = 1 + dot(dir, cross(invInertia(s, t, rt), r));
      const jt = Math.min(vtl / kt, c.friction * j);
      s.vel = sub(s.vel, scale(dir, jt));
      s.spin = sub(s.spin, invInertia(s, t, scale(rt, jt)));
    }
  }
  if (wheelsOnly && Math.abs(before) > 2) {
    const sign = Math.sign(before);
    const along = dot(s.vel, fwd) * sign;
    const keep = Math.min(speedBefore, Math.abs(tickSpeed)) * KNOCK_KEEP;
    if (along > 0 && along < keep && fwd.y * sign > -0.2) {
      s.vel = add(s.vel, scale(fwd, (keep - along) * sign));
    }
  }
}
function hullCorners(t) {
  const [hx, hy, hz] = t.half;
  const out = [];
  const front = Math.max(...t.points.map((p) => p[1]));
  const rear = Math.min(...t.points.map((p) => p[1]));
  for (const x of [-hx * 0.9, hx * 0.9]) for (const z of [rear, front]) out.push(v3(x, Math.max(t.belly, t.hubY), z));
  for (const x of [-hx * 0.9, hx * 0.9]) for (const z of [-hz, hz]) out.push(v3(x, hy * 2, z));
  return out;
}
const cornerCache = /* @__PURE__ */ new WeakMap();
function stepRigid(s, t, world, input, dt) {
  const n = t.points.length;
  const gripMul = input.grip ?? 1;
  const speedMul = input.speed ?? 1;
  const out = { landing: 0, blocked: 0, impact: 0 };
  if (!input.piloted && s.rest > REST_TICKS && len(s.vel) < 1e-6 && len(s.spin) < 1e-6 && (s.rest % REST_TICKS !== 0 || groundHolds(s, t, world))) {
    s.rest++;
    return out;
  }
  const fallSpeed = -s.vel.y;
  const solve = world.solve;
  const up0 = rotate(s.q, v3(0, 1, 0));
  const down0 = scale(up0, -1);
  const start = t.bump + 0.15;
  const reach = start + t.radius + t.travel + 0.05;
  const rolling = dot(s.vel, rotate(s.q, v3(0, 0, 1)));
  const ahead = (rolling >= 0 ? 1 : -1) * t.radius * TYRE_AHEAD;
  const hits = [];
  const fronts = [];
  const cast = (x, z) => {
    const a = add(s.pos, rotate(s.q, v3(x, t.hubY + start, z)));
    const h2 = world.ray(a, down0, reach);
    return h2 && h2.dist > 1e-3 && dot(h2.normal, up0) > WHEEL_FACING ? { p: add(a, scale(down0, h2.dist)), n: h2.normal, terrain: !!h2.terrain } : null;
  };
  for (let i = 0; i < n; i++) {
    const [x, z] = t.points[i];
    hits.push(cast(x, z));
    fronts.push(Math.abs(rolling) > 0.5 ? cast(x, z + ahead) : null);
  }
  const hullHits = [];
  const looks = !solve && (up0.y < 0.9 || s.contact < n || s.hull || s.comp.some((c) => c > t.bump * 0.8));
  if (looks) {
    let corners = cornerCache.get(t);
    if (!corners) cornerCache.set(t, corners = hullCorners(t));
    const mid2 = v3(0, t.half[1], 0);
    const o = add(s.pos, rotate(s.q, mid2));
    for (const c of corners) {
      const d = rotate(s.q, sub(c, mid2));
      const l = len(d);
      const h2 = world.ray(o, scale(d, 1 / l), l);
      if (!h2) continue;
      const depth = (l - h2.dist) * Math.max(0.2, -dot(scale(d, 1 / l), h2.normal));
      let roll = false;
      if (c.y < t.half[1]) {
        const over = add(add(o, d), scale(up0, t.radius));
        const top = world.ray(over, down0, t.radius + 0.05);
        roll = !!top && top.dist > 0.02 && dot(top.normal, up0) > 0.5;
      }
      hullHits.push({ corner: c, depth, n: h2.normal, at: add(o, d), roll });
    }
  }
  if (!solve) s.hull = hullHits.length > 0;
  let hullTouched = false;
  const h = dt / SUBSTEPS;
  const g = GRAVITY * (t.gravity ?? 1);
  const comAt = v3(0, t.com, 0);
  const startPos = { ...s.pos };
  const startCom = add(s.pos, rotate(s.q, comAt));
  let com = { ...startCom };
  let contact = 0;
  let sliding = 0;
  const speed0 = rigidSpeeds(s).forward;
  const frac = Math.min(1, Math.abs(speed0) / t.maxSpeed);
  s.steer += clamp(input.right - s.steer, -dt * 6, dt * 6);
  if (Math.abs(s.steer) < 1e-3) s.steer = 0;
  const delta = s.steer * t.lock * (1 - 0.7 * frac);
  const cd = Math.cos(delta);
  const sd = Math.sin(delta);
  const back = -delta * t.rearSteer * (1 - frac);
  const cb = Math.cos(back);
  const sb = Math.sin(back);
  const target = (input.forward > 0 ? t.maxSpeed * input.forward : input.forward < 0 ? -t.reverseSpeed * -input.forward : 0) * speedMul;
  const rearCorner = t.corner[1] * (1 - t.drift * 0.6 * frac * frac);
  const airF = clamp(input.forward - s.airIn[0], -1, 1);
  const airR = clamp(input.right - s.airIn[1], -1, 1);
  for (let sub_ = 0; sub_ < SUBSTEPS; sub_++) {
    const up = rotate(s.q, v3(0, 1, 0));
    const fwd = rotate(s.q, v3(0, 0, 1));
    const rgt = rotate(s.q, v3(1, 0, 0));
    let force = v3(0, -g, 0);
    let torque = v3(0, 0, 0);
    const vf = dot(s.vel, fwd);
    const stops = [];
    contact = 0;
    sliding = 0;
    for (let i = 0; i < n; i++) {
      const [x, z] = t.points[i];
      const a = add(s.pos, rotate(s.q, v3(x, t.hubY, z)));
      let hit = hits[i] ?? null;
      let un = hit ? dot(up, hit.n) : 0;
      let d = hit && un > WHEEL_FACING ? dot(sub(a, hit.p), hit.n) / un : Infinity;
      let x_ = t.radius - d;
      let edge = false;
      let snap2 = false;
      const fh = fronts[i];
      if (fh) {
        const fa = add(a, scale(fwd, ahead));
        const fu = dot(up, fh.n);
        const fd = fu > WHEEL_FACING ? dot(sub(fa, fh.p), fh.n) / fu : Infinity;
        const rise = t.radius - fd - x_;
        const step = !fh.terrain && rise > 0.02 && rise <= STEP_UP && x_ > -t.travel && fh.n.y > STEP_FLAT && (!hit || hit.n.y > STEP_FLAT);
        const fx = step ? t.radius - fd : Math.sqrt(t.radius * t.radius - ahead * ahead) - fd;
        if (fx > x_ + 0.01) {
          snap2 = step;
          hit = fh;
          un = fu;
          d = t.radius - fx;
          x_ = fx;
          edge = true;
        }
      }
      if (!hit || x_ <= -t.travel) {
        s.comp[i] = -t.travel;
        continue;
      }
      contact++;
      const nrm = edge ? norm(add(scale(fwd, -ahead), scale(up, Math.sqrt(t.radius * t.radius - ahead * ahead)))) : hit.n;
      const cp = sub(a, scale(up, d));
      const arm = sub(cp, com);
      const va = add(s.vel, cross(s.spin, sub(a, com)));
      const xdot = -dot(va, hit.n) / un;
      let fs;
      if (solve) {
        const u = clamp(x_ - t.bump, 0, RUBBER_SCALE * 2);
        fs = Math.min((snap2 ? EDGE_MOST : WHEEL_MOST) * (g / n), g / n + t.k * x_ + t.c * xdot + (u > 0 ? t.k * RUBBER * u * (1 + u / RUBBER_SCALE) * (xdot >= 0 ? 1 : RUBBER_RETURN) + t.c * RUBBER_DAMP * Math.max(0, xdot) : 0));
      } else {
        fs = g / n + t.k * Math.min(x_, t.bump) + t.c * xdot;
        if (x_ > t.bump) stops.push({ at: cp, n: nrm, depth: (x_ - t.bump) * un, friction: 0, wheel: true });
      }
      fs = Math.max(0, fs);
      s.comp[i] = clamp(x_, -t.travel, t.bump);
      const load = fs * (edge ? dot(up, nrm) : un);
      const front = z > 0;
      const c_ = front ? cd : cb;
      const s_ = front ? sd : sb;
      const fw = add(scale(fwd, c_), scale(rgt, s_));
      const rw = sub(scale(rgt, c_), scale(fwd, s_));
      const ft = norm(sub(fw, scale(nrm, dot(fw, nrm))));
      const st = norm(sub(rw, scale(nrm, dot(rw, nrm))));
      const vc = add(s.vel, cross(s.spin, arm));
      const vl = dot(vc, ft);
      const vs = dot(vc, st);
      const share = 1 / n;
      const rear = !front;
      const locked = input.brake && rear;
      let fl;
      if (locked) fl = -Math.sign(vl) * Math.min(t.grip * t.slide * load, share * Math.abs(vl) / h);
      else if (target !== 0 && (Math.sign(target) === Math.sign(vf) || Math.abs(vf) < 0.5)) {
        const boost = 1 + (t.launch - 1) * Math.max(0, 1 - Math.abs(vf) / (t.maxSpeed * 0.5));
        fl = share * t.accel * boost * clamp((target - vf) / Math.max(2, Math.abs(target) * 0.15), -1, 1);
      } else {
        const decel = target !== 0 ? t.accel * 1.8 : input.piloted ? t.accel * 0.8 : t.idleBrake;
        fl = -Math.sign(vl) * Math.min(share * decel, share * Math.abs(vl) / h);
      }
      const corner = (front ? t.corner[0] : rearCorner) * (locked ? 0.35 : 1);
      let fy = -vs * share * Math.min(corner, 0.9 / h);
      const most = t.grip * gripMul * load;
      const want = Math.hypot(fl, fy);
      if (want > most) {
        const kept = locked ? 1 : 1 - (1 - t.slide) * Math.min(1, (want / most - 1) / 3);
        const k = most * kept / want;
        fl *= k;
        fy *= k;
        sliding++;
      }
      const f = add(add(scale(up, fs), scale(ft, fl)), scale(st, fy));
      force = add(force, f);
      torque = add(torque, cross(arm, f));
    }
    for (const hh of hullHits) {
      const q2 = add(s.pos, rotate(s.q, hh.corner));
      const depth = hh.depth - dot(sub(q2, hh.at), hh.n);
      if (depth <= -0.02) continue;
      if (hh.roll) {
        const tilted = norm(add(scale(hh.n, 0.55), scale(up, 0.85)));
        stops.push({ at: q2, n: tilted, depth: depth * 0.6, friction: 0, wheel: true });
      } else stops.push({ at: q2, n: hh.n, depth, friction: HULL_FRICTION });
    }
    const tb = unrotate(s.q, torque);
    let alpha = rotate(s.q, v3(tb.x * t.invI[0], tb.y * t.invI[1], tb.z * t.invI[2]));
    const flying = contact === 0 && (solve ? !s.hull : hullHits.length === 0);
    if (flying && !solve) {
      const pitchNow = Math.asin(clamp(fwd.y, -1, 1));
      const dir = dot(s.vel, fwd) >= 0 ? 1 : -1;
      const vh = Math.hypot(s.vel.x, s.vel.z);
      if (up.y > 0.3 && vh > 2) {
        const arc = Math.atan2(dir * s.vel.y, vh);
        const roll = -Math.atan2(rgt.y, up.y);
        const ownPitch = input.piloted && airF !== 0;
        const ownRoll = input.piloted && airR !== 0;
        alpha = add(alpha, add(scale(rgt, ownPitch ? 0 : (pitchNow - arc * 0.5) * t.airLevel), scale(fwd, ownRoll ? 0 : roll * t.airLevel * 0.7)));
      }
      const sx = dot(s.spin, rgt);
      const sz = dot(s.spin, fwd);
      alpha = sub(alpha, add(scale(rgt, sx * 4), scale(fwd, sz * 4)));
    }
    if (flying && input.piloted) {
      alpha = add(alpha, rotate(s.q, v3(airF * t.airPitch, 0, -airR * t.airRoll)));
    }
    if (s.righting > 0) {
      const axis0 = cross(up, v3(0, 1, 0));
      const axis = len(axis0) > 0.05 ? norm(axis0) : fwd;
      const want = scale(axis, 3.2);
      alpha = add(alpha, scale(sub(want, s.spin), 8));
      if (up.y < 0.6) force = add(force, v3(0, g * 0.75, 0));
    }
    s.vel = add(s.vel, scale(force, h));
    s.spin = add(s.spin, scale(alpha, h));
    s.spin = scale(s.spin, 1 - h * (flying ? 0.15 : 0.6));
    const spin = len(s.spin);
    if (spin > MAX_SPIN) s.spin = scale(s.spin, MAX_SPIN / spin);
    const sp = len(s.vel);
    if (sp > MAX_SPEED) s.vel = scale(s.vel, MAX_SPEED / sp);
    if (solve && (sub_ === SUBSTEPS - 1 || s.hull)) {
      const velIn = s.vel;
      const hit = solve(s, h);
      com = add(s.pos, rotate(s.q, comAt));
      if (hit.touching) {
        hullTouched = true;
        s.hull = true;
        for (const nn of hit.normals) out.impact = Math.max(out.impact, -dot(velIn, nn));
      } else s.hull = false;
      continue;
    }
    if (stops.length) solveContacts(s, t, com, stops, speed0);
    com = add(com, scale(s.vel, h));
    const w = s.spin;
    const q = s.q;
    const nq = {
      x: q.x + 0.5 * h * (w.x * q.w + w.y * q.z - w.z * q.y),
      y: q.y + 0.5 * h * (w.y * q.w + w.z * q.x - w.x * q.z),
      z: q.z + 0.5 * h * (w.z * q.w + w.x * q.y - w.y * q.x),
      w: q.w - 0.5 * h * (w.x * q.x + w.y * q.y + w.z * q.z)
    };
    const ql = Math.hypot(nq.x, nq.y, nq.z, nq.w);
    s.q = { x: nq.x / ql, y: nq.y / ql, z: nq.z / ql, w: nq.w / ql };
    s.pos = sub(com, rotate(s.q, comAt));
  }
  if (solve) {
    s.hull = hullTouched;
  }
  const mid = v3(0, t.probeY, 0);
  const midBefore = add(startPos, rotate(s.q, mid));
  const wanted = sub(s.pos, startPos);
  const swept = solve ? { moved: wanted, normals: [] } : world.sweep(midBefore, s.q, wanted);
  const got = swept.moved;
  const wl = len(wanted);
  const stuck = len(got) < wl * 0.05 && !swept.normals.some((nn) => dot(wanted, nn) < -0.3 * wl);
  if (wl > 1e-6 && !stuck && len(sub(got, wanted)) > 1e-4) {
    out.blocked = clamp(1 - len(got) / wl, 0, 1);
    s.pos = add(startPos, got);
    for (const nn of swept.normals) {
      const vn = dot(s.vel, nn);
      if (vn >= 0) continue;
      out.impact = Math.max(out.impact, -vn);
      s.vel = sub(s.vel, scale(nn, vn * (1 + HULL_BOUNCE)));
      s.vel = scale(s.vel, 0.97);
      s.spin = scale(s.spin, 0.8);
    }
  }
  s.contact = contact;
  s.sliding = sliding;
  if (contact === 0 && !s.hull) {
    if (s.air === 0) s.airIn = [input.forward, input.right];
    s.air++;
  } else {
    if (s.air >= 6 && fallSpeed > 0) out.landing = fallSpeed;
    s.air = 0;
  }
  const upY = uprightness(s);
  if (s.righting > 0) {
    s.righting--;
    if (upY > 0.92 && s.righting > 0) s.righting = Math.min(s.righting, 6);
  } else if (tippedOver(s, upY)) {
    s.tipped++;
    const after = Math.round(t.rightAfter[input.piloted ? 0 : 1] / dt);
    if (s.tipped >= after && (!input.piloted || input.brake)) {
      s.tipped = 0;
      s.righting = Math.round(1.4 / dt);
    }
  } else s.tipped = 0;
  if (!input.piloted && contact === n && len(s.vel) < 0.08 && len(s.spin) < 0.08 && input.forward === 0 && s.righting === 0) {
    s.rest++;
    if (s.rest === REST_TICKS + 1) {
      s.vel = v3(0, 0, 0);
      s.spin = v3(0, 0, 0);
    }
  } else s.rest = 0;
  return out;
}
function rigidWire(index, s, rapier = true) {
  const r = (v, k) => Math.round(v * k) / k;
  return [index, r(s.pos.x, 1e4), r(s.pos.y, 1e4), r(s.pos.z, 1e4), r(s.q.x, 1e6), r(s.q.y, 1e6), r(s.q.z, 1e6), r(s.q.w, 1e6), r(s.vel.x, 1e4), r(s.vel.y, 1e4), r(s.vel.z, 1e4), r(s.spin.x, 1e4), r(s.spin.y, 1e4), r(s.spin.z, 1e4), r(s.steer, 1e4), s.tipped, s.righting, s.air, (s.hull ? 1 : 0) + Math.min(1e3, s.rest) * 2, r(s.airIn[0], 1e4), r(s.airIn[1], 1e4), rapier ? 1 : 0];
}
function rigidWireRapier(w) {
  return w[21] === 1;
}
function rigidFromWire(setup, w) {
  if (w.length < 21) return null;
  const q = { x: w[4], y: w[5], z: w[6], w: w[7] };
  const ql = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return {
    pos: v3(w[1], w[2], w[3]),
    q: { x: q.x / ql, y: q.y / ql, z: q.z / ql, w: q.w / ql },
    vel: v3(w[8], w[9], w[10]),
    spin: v3(w[11], w[12], w[13]),
    steer: w[14],
    tipped: w[15],
    righting: w[16],
    air: w[17],
    airIn: [w[19], w[20]],
    comp: setup.points.map(() => 0),
    contact: setup.points.length,
    sliding: 0,
    hull: (w[18] & 1) === 1,
    rest: Math.floor(w[18] / 2)
  };
}
function cloneRigid(s) {
  return { ...s, pos: { ...s.pos }, q: { ...s.q }, vel: { ...s.vel }, spin: { ...s.spin }, comp: [...s.comp], airIn: [s.airIn[0], s.airIn[1]] };
}
const FORT_PIECE_KINDS = ["block", "plank", "wall", "metal_wall", "ramp", "stairs", "crate", "sandbags"];
const solid = (w, h, d) => [[0, 0, 0, w, h, d]];
const steps = (w, h, d, n) => Array.from({ length: n }, (_, i) => [0, i * h / n, i * d / n, w, (i + 1) * h / n, d]);
const FORT_PIECES = {
  block: { kind: "block", label: "Block", size: [1, 1, 1], cost: 2, health: 160, tier: "wood", parts: solid(1, 1, 1) },
  plank: { kind: "plank", label: "Plank", size: [2, 0.25, 1], cost: 1, health: 90, tier: "wood", parts: solid(2, 0.25, 1) },
  wall: { kind: "wall", label: "Wall", size: [2, 2, 0.5], cost: 4, health: 320, tier: "wood", parts: solid(2, 2, 0.5) },
  metal_wall: { kind: "metal_wall", label: "Metal wall", size: [2, 2, 0.5], cost: 8, health: 650, tier: "metal", parts: solid(2, 2, 0.5) },
  ramp: { kind: "ramp", label: "Ramp", size: [2, 1, 2], cost: 3, health: 220, tier: "wood", parts: steps(2, 1, 2, 8), rise: "ramp" },
  stairs: { kind: "stairs", label: "Stairs", size: [1, 2, 2], cost: 3, health: 220, tier: "wood", parts: steps(1, 2, 2, 8), rise: "stairs" },
  crate: { kind: "crate", label: "Crate", size: [1.5, 1.5, 1.5], cost: 3, health: 300, tier: "metal", parts: solid(1.5, 1.5, 1.5) },
  sandbags: { kind: "sandbags", label: "Sandbags", size: [2, 1, 0.5], cost: 2, health: 300, tier: "bags", parts: solid(2, 1, 0.5) }
};
const FORT_GRID = 0.5;
const FORT_REACH = 7;
const FORT_MAX_PIECES = 200;
const FORT_BARRIER_CLEARANCE = 1;
const FORT_FLAG_CLEARANCE = 3;
const FORT_SPAWN_CLEARANCE = 1.2;
const FORT_BULLET_SCALE = { wood: 0.5, metal: 0.15, bags: 0.3 };
const FORT_BLAST_SCALE = { wood: 2.5, metal: 1.3, bags: 1.6 };
const BUILDER_WEAPON = "core.builder";
function fortFootprint(kind, rot) {
  const [w, h, d] = FORT_PIECES[kind].size;
  return rot % 2 ? { w: d, d: w, h } : { w, d, h };
}
function fortPieceBoxes(kind, rot, base) {
  const def = FORT_PIECES[kind];
  const [w, , d] = def.size;
  const r = (rot % 4 + 4) % 4;
  const turn = (x, z) => r === 0 ? [x, z] : r === 1 ? [z, -x] : r === 2 ? [-x, -z] : [-z, x];
  return def.parts.map(([x0, y0, z0, x1, y1, z1]) => {
    const [ax, az] = turn(x0 - w / 2, z0 - d / 2);
    const [bx, bz] = turn(x1 - w / 2, z1 - d / 2);
    return {
      min: { x: base.x + Math.min(ax, bx), y: base.y + y0, z: base.z + Math.min(az, bz) },
      max: { x: base.x + Math.max(ax, bx), y: base.y + y1, z: base.z + Math.max(az, bz) }
    };
  });
}
function fortBounds(boxes) {
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const b of boxes) {
    for (const k of ["x", "y", "z"]) {
      min[k] = Math.min(min[k], b.min[k]);
      max[k] = Math.max(max[k], b.max[k]);
    }
  }
  return { min, max };
}
const snap = (v) => Math.round(v / FORT_GRID) * FORT_GRID;
function snapFortBase(kind, rot, p) {
  const { w, d } = fortFootprint(kind, rot);
  return { x: snap(p.x - w / 2) + w / 2, y: Math.round(p.y * 100) / 100, z: snap(p.z - d / 2) + d / 2 };
}
function fortAimPlacement(physics, eye, yaw, pitch, kind, rot) {
  const dir = viewDirection(yaw, pitch);
  const hit = physics.raycastNormal(eye, dir, FORT_REACH);
  if (!hit || hit.normal.y < -0.5) return null;
  let p = { x: eye.x + dir.x * hit.dist, y: eye.y + dir.y * hit.dist, z: eye.z + dir.z * hit.dist };
  if (hit.normal.y < 0.6) {
    const h = hypot(hit.normal.x, hit.normal.z) || 1;
    const ux = hit.normal.x / h;
    const uz = hit.normal.z / h;
    const { w, d } = fortFootprint(kind, rot);
    const out = Math.abs(ux) * w / 2 + Math.abs(uz) * d / 2 + 0.02;
    p = { x: p.x + ux * out, y: p.y, z: p.z + uz * out };
  }
  const base = snapFortBase(kind, rot, p);
  const down = physics.raycastHit({ x: base.x, y: p.y + 0.6, z: base.z }, { x: 0, y: -1, z: 0 }, 6);
  if (!down) return null;
  return { ...base, y: Math.round((p.y + 0.6 - down.dist) * 100) / 100 };
}
function fortPlacementProblem(world, team, kind, rot, base) {
  const boxes = fortPieceBoxes(kind, rot, base);
  const all = fortBounds(boxes);
  const sign = team === 0 ? -1 : 1;
  for (const x of [all.min.x, all.max.x]) {
    for (const z of [all.min.z, all.max.z]) {
      if (world.side({ x, y: base.y, z }) * sign < FORT_BARRIER_CLEARANCE) return "Build on your own side";
    }
  }
  for (const k of world.keepClear) {
    const dx = Math.max(all.min.x - k.pos.x, 0, k.pos.x - all.max.x);
    const dz = Math.max(all.min.z - k.pos.z, 0, k.pos.z - all.max.z);
    if (hypot(dx, dz) < k.r && all.min.y < k.pos.y + 3 && all.max.y > k.pos.y - 1) return "Too close to a flag or spawn";
  }
  const r = PLAYER.radius;
  for (const b of world.bodies) {
    if (b.x + r > all.min.x && b.x - r < all.max.x && b.z + r > all.min.z && b.z - r < all.max.z && b.y + PLAYER.height > all.min.y && b.y < all.max.y) return "Someone is in the way";
  }
  for (const p of world.pieces) {
    for (const o of p.boxes) for (const b of boxes) if (overlaps(o, b, 0.01)) return "Blocked by another piece";
  }
  for (const b of boxes) {
    const half = { x: (b.max.x - b.min.x) / 2 - 0.06, y: (b.max.y - b.min.y) / 2 - 0.12, z: (b.max.z - b.min.z) / 2 - 0.06 };
    const centre = { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2 + 0.12, z: (b.min.z + b.max.z) / 2 };
    if (half.y > 0.01 && !world.physics.boxClear(centre, half)) return "Blocked";
  }
  const down = world.physics.raycastHit({ x: base.x, y: base.y + 0.3, z: base.z }, { x: 0, y: -1, z: 0 }, 0.8);
  if (!down) return "Needs something under it";
  return null;
}
const overlaps = (a, b, shrink = 0) => a.min.x + shrink < b.max.x && a.max.x - shrink > b.min.x && a.min.y + shrink < b.max.y && a.max.y - shrink > b.min.y && a.min.z + shrink < b.max.z && a.max.z - shrink > b.min.z;
function fortFlagBases(map, teams) {
  const at = (id) => {
    const e = map.entities.find((x) => x.kind === "flag" && x.team === id);
    return e ? { x: e.position[0], y: e.position[1], z: e.position[2] } : null;
  };
  const a = at(teams[0]?.id);
  const b = at(teams[1]?.id);
  return a && b ? [a, b] : null;
}
function fortMidfield(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = hypot(dx, dz) || 1;
  const dir = { x: dx / len2, y: 0, z: dz / len2 };
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
  return { mid, dir, yaw: Math.atan2(dir.x, dir.z), side: (p) => (p.x - mid.x) * dir.x + (p.z - mid.z) * dir.z };
}
const FORT_BARRIER_HALF = { x: 400, y: 200, z: 0.25 };
const FORT_BUILD = 0;
const FORT_COMBAT = 1;
function classWeapons(weapons) {
  const shown = weapons.filter((w) => !isWeaponHidden(w));
  return shown.length ? shown : weapons;
}
const classIndex = (id) => CLASS_IDS.indexOf(id);
const classesInPlay = (rules) => !!rules.classes && !restrictedWeapons(rules) && rules.mode !== "core.coop" && rules.mode !== "core.zombies" && rules.mode !== "core.forts";
const classFromSay = (say) => say !== void 0 && say >= CLASS_SAY_BASE ? CLASS_IDS[say - CLASS_SAY_BASE] ?? null : null;
const BOT_CLASS_ORDER = ["rocketeer", "medic", "bulwark", "mechanic", "runner", "torch", "breacher", "marksman", "shade"];
function classOpen(id, taken, limit) {
  return !limit || taken.filter((c) => c === id).length < limit;
}
function pickBotClass(taken, limit) {
  let best = BOT_CLASS_ORDER[0];
  let fewest = Infinity;
  for (const id of BOT_CLASS_ORDER) {
    const n = taken.filter((c) => c === id).length;
    if (n < fewest && classOpen(id, taken, limit)) {
      fewest = n;
      best = id;
    }
  }
  return best;
}
const SENTRY_REBUILD_SECONDS = ABILITIES.sentry.rebuildSeconds;
const CLOAK_SECONDS = ABILITIES.cloak.seconds;
const CLOAK_RECHARGE_SECONDS = ABILITIES.cloak.rechargeSeconds;
const OVERCHARGE_SECONDS = ABILITIES.overcharge.seconds;
const OVERCHARGE_HEALING = ABILITIES.overcharge.healing;
const SWAP_GRACE_SECONDS = 8;
const DISPENSER = ABILITIES.sentry.dispenser;
class ClassPlay {
  constructor(host) {
    this.host = host;
  }
  host;
  /** Overcharged players (Medics and their patients): slot -> tick it ends. */
  overcharged = /* @__PURE__ */ new Map();
  def(c) {
    return c.cls ? CLASS_DEFS[c.cls.id] : null;
  }
  /** Classes already taken on `c`'s side (everyone in free-for-all), not counting `c`. */
  taken(c) {
    return this.host.combatants().filter((o) => o !== c && o.cls && (this.host.teams ? o.faction === c.faction : true)).map((o) => o.alive ? o.cls.id : o.cls.next ?? o.cls.id);
  }
  /** The class screen: take this class now (just spawned and unhurt) or at the next spawn. */
  choose(c, id) {
    if (c.npc) return;
    if (!classOpen(id, this.taken(c), this.host.rules.classLimit)) {
      if (c.kind === "human") this.host.emit({ e: "msg", text: `${CLASS_DEFS[id].name} is full on your team`, secs: 2 });
      return;
    }
    if (!c.cls) c.cls = { id, charge: 0, activeUntil: 0, spawnTick: this.host.tick, readyAt: 0 };
    c.cls.next = id;
    const atSpawn = !!c.cls.spawnPos && horizontalDistance(c.move.pos, c.cls.spawnPos) < 2.5;
    const fresh = c.alive && (c.hurtAt ?? -1) < c.cls.spawnTick && (atSpawn || this.host.tick - c.cls.spawnTick < SWAP_GRACE_SECONDS * TICK_RATE);
    if (fresh && id !== c.cls.id) this.equip(c, id, false);
  }
  /** At every spawn: take the class asked for (bots and newcomers: what the side is short of) and its loadout. */
  onSpawn(c) {
    if (c.npc) return;
    const taken = this.taken(c);
    let id = c.cls?.next ?? c.cls?.id ?? null;
    if (!id || !classOpen(id, taken, this.host.rules.classLimit)) id = c.kind === "bot" || !id ? pickBotClass(taken, this.host.rules.classLimit) : id;
    this.equip(c, id, true);
  }
  /** Take a class's loadout; `spawning`: a fresh spawn here (a swap at the spawn keeps the spawn's time and place). */
  equip(c, id, spawning) {
    const def = CLASS_DEFS[id];
    const was = c.cls?.id;
    if (was === "mechanic" && id !== "mechanic") this.host.removeSentry(c.slot);
    const spawnTick = spawning || !c.cls ? this.host.tick : c.cls.spawnTick;
    const spawnPos = spawning || !c.cls?.spawnPos ? { ...c.move.pos } : c.cls.spawnPos;
    c.cls = { id, ...c.cls?.next ? { next: c.cls.next } : {}, charge: def.ability === "overcharge" ? 0 : 1, activeUntil: 0, spawnTick, spawnPos, readyAt: 0 };
    if (def.ability === "sentry" && this.host.sentryOf(c.slot)) c.cls.charge = 0;
    c.weapons = /* @__PURE__ */ new Map();
    for (const w of classWeapons(def.weapons)) {
      const wd = getWeapon(w);
      c.weapons.set(weaponCode(wd), { def: wd, mag: wd.magazine, reserve: wd.reserveMax, alt: wd.alt?.ammo === "own" ? wd.alt.max ?? 0 : 0 });
      c.current = weaponCode(wd);
    }
    c.reloadTicks = 0;
    c.raiseTicks = 0;
    c.windup = 0;
    c.burstLeft = 0;
    c.throwable = def.throwable ? { ...def.throwable } : null;
    c.maxHealth = def.health;
    c.health = def.health;
    c.speedMul = 1;
    c.classSpeed = def.speed;
  }
  onLeave(c) {
    this.host.removeSentry(c.slot);
    this.overcharged.delete(c.slot);
  }
  /** A new round: sentries come down, overcharges end. */
  reset() {
    for (const c of this.host.combatants()) this.host.removeSentry(c.slot);
    this.overcharged.clear();
  }
  airJumps(c) {
    return this.def(c)?.airJumps ?? 0;
  }
  cloaked(c) {
    return !!c.cls && this.def(c).ability === "cloak" && c.cls.activeUntil > this.host.tick;
  }
  isOvercharged(c) {
    return (this.overcharged.get(c.slot) ?? 0) > this.host.tick;
  }
  /** G: the class's ability, when it has one (true: G was used for it, so no grenade). */
  useAbility(c) {
    const def = this.def(c);
    const st = c.cls;
    if (!def?.ability || !st) return false;
    const tick = this.host.tick;
    if (tick < st.readyAt) return true;
    st.readyAt = tick + Math.round(TICK_RATE * 0.4);
    if (def.ability === "sentry") {
      if (st.charge < 1 || this.host.sentryOf(c.slot)) return true;
      const at = { x: c.move.pos.x + Math.sin(c.yaw) * 1.6, y: c.move.pos.y + 1, z: c.move.pos.z + Math.cos(c.yaw) * 1.6 };
      const floor = this.host.groundBelow(at);
      if (floor === null || Math.abs(floor - c.move.pos.y) > 1.2) return true;
      if (this.host.buildSentry(c, { x: at.x, y: floor, z: at.z }, c.yaw)) {
        st.charge = 0;
        if (c.kind === "human") this.host.emit({ e: "msg", text: "Sentry up", secs: 2 });
      }
      return true;
    }
    if (def.ability === "cloak") {
      if (this.cloaked(c)) st.activeUntil = 0;
      else if (st.charge > 0.2) st.activeUntil = tick + Math.round(st.charge * CLOAK_SECONDS * TICK_RATE);
      return true;
    }
    if (st.charge < 1) return true;
    st.charge = 0;
    const until = tick + OVERCHARGE_SECONDS * TICK_RATE;
    this.overcharged.set(c.slot, until);
    const patient = this.host.combatants().find((o) => o.slot === st.patient);
    if (patient?.alive && horizontalDistance(patient.move.pos, c.move.pos) < 12) this.overcharged.set(patient.slot, until);
    this.host.emit({ e: "msg", text: `${c.name}: overcharge!`, secs: 2 });
    return true;
  }
  /** Damage after class rules: nothing gets through an overcharge; a Shade's knife in the back kills. */
  adjustDamage(victim, attacker, weapon, amount) {
    if (this.isOvercharged(victim)) return 0;
    if (attacker && attacker !== victim && weapon === "core.knife" && this.def(attacker)?.backstab) {
      const fx = Math.sin(victim.yaw);
      const fz = Math.cos(victim.yaw);
      const dx = victim.move.pos.x - attacker.move.pos.x;
      const dz = victim.move.pos.z - attacker.move.pos.z;
      const d = hypot(dx, dz) || 1;
      if ((fx * dx + fz * dz) / d > 0.5) return Math.max(amount, victim.health + victim.armor * 3 + 1);
    }
    return amount;
  }
  /** Once per tick while playing: recharge, cloak drain, the sentries' dispensers. */
  step() {
    const tick = this.host.tick;
    const all = this.host.combatants();
    for (const c of all) {
      const st = c.cls;
      if (!st || !c.alive) continue;
      const ability = CLASS_DEFS[st.id].ability;
      if (ability === "sentry" && st.charge < 1 && !this.host.sentryOf(c.slot)) st.charge = Math.min(1, st.charge + 1 / (SENTRY_REBUILD_SECONDS * TICK_RATE));
      if (ability === "cloak") {
        if (st.activeUntil > tick) {
          if (c.prevButtons & (BUTTON_FIRE | BUTTON_ALT)) st.activeUntil = 0;
          else st.charge = Math.max(0, st.charge - 1 / (CLOAK_SECONDS * TICK_RATE));
        } else st.charge = Math.min(1, st.charge + 1 / (CLOAK_RECHARGE_SECONDS * TICK_RATE));
      }
    }
    for (const [slot, until] of this.overcharged) if (until <= tick) this.overcharged.delete(slot);
    const ammoTick = tick % TICK_RATE === 0;
    for (const owner of all) {
      if (owner.cls?.id !== "mechanic") continue;
      const at = this.host.sentryOf(owner.slot);
      if (!at) continue;
      for (const c of all) {
        if (!c.alive || c !== owner && this.host.hostile(owner, c) || horizontalDistance(c.move.pos, at) > DISPENSER.radius || Math.abs(c.move.pos.y - at.y) > 2) continue;
        if (c.health < c.maxHealth) c.health = Math.min(c.maxHealth, c.health + DISPENSER.hps / TICK_RATE);
        if (ammoTick) {
          for (const w of c.weapons.values()) if (w.def.reserveMax > 0 && w.reserve < w.def.reserveMax) w.reserve = Math.min(w.def.reserveMax, w.reserve + Math.max(1, Math.round(w.def.pickupAmmo * DISPENSER.ammo)));
        }
      }
    }
  }
  /** After each tick: Medics' healing fills their overcharge. */
  events(events) {
    for (const ev of events) {
      if (ev.e !== "heal" || ev.s === ev.t) continue;
      const medic = this.host.combatants().find((c) => c.slot === ev.s);
      if (!medic?.cls || CLASS_DEFS[medic.cls.id].ability !== "overcharge") continue;
      medic.cls.charge = Math.min(1, medic.cls.charge + ev.n / OVERCHARGE_HEALING);
      medic.cls.patient = ev.t;
    }
  }
  /** Snapshot status bits (FX_CLOAK, FX_OVERCHARGE). */
  fx(c) {
    return (this.cloaked(c) ? FX_CLOAK : 0) | (this.isOvercharged(c) ? FX_OVERCHARGE : 0);
  }
  privateState(c) {
    const st = c.cls;
    if (!st) return {};
    const active = this.cloaked(c) || this.isOvercharged(c) ? 1 : 0;
    return { cl: [classIndex(st.id), classIndex(st.next ?? st.id), Math.round(st.charge * 100), active, (c.move.airJumps ?? 0) + (c.move.jumpHeld ? 4 : 0)] };
  }
  // ---------------------------------------------------------------- bots
  /**
   * Where a bot goes: Medics stay with the teammate who needs them most;
   * Mechanics hold the objective (or their sentry); everyone else plays the mode.
   */
  botGoal(c, goal) {
    const id = c.cls?.id;
    if (id === "medic") {
      const patient = this.bestPatient(c, 60);
      if (patient) return { pos: patient.move.pos, radius: 3 };
    }
    if (id === "mechanic" && !goal) {
      const sentry = this.host.sentryOf(c.slot);
      if (sentry) return { pos: sentry, radius: 6 };
    }
    return goal;
  }
  /** The teammate a Medic should be with: the most hurt within `range` m, else the nearest who isn't a Medic. */
  bestPatient(c, range) {
    let best = null;
    let bestScore = Infinity;
    for (const o of this.host.combatants()) {
      if (!this.host.teams || o === c || !o.alive || o.npc || o.faction !== c.faction) continue;
      const d = horizontalDistance(o.move.pos, c.move.pos);
      if (d > range) continue;
      const hurt = o.health / o.maxHealth;
      const score = d / range + hurt * 2 + (o.cls?.id === "medic" ? 3 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = o;
      }
    }
    return best;
  }
  /**
   * Class play on top of a bot's own input: Mechanics build at the objective,
   * Medics beam hurt teammates (and overcharge when it counts), Shades cloak
   * while they move in.
   */
  botInput(c, input, goal) {
    const st = c.cls;
    if (!st || !c.alive || !c.bot || c.mount) return;
    const state = c.bot.state;
    const fighting = state === "engage" || state === "cover";
    switch (st.id) {
      case "mechanic": {
        const near = !goal || horizontalDistance(goal.pos, c.move.pos) < goal.radius + 8;
        const alive = this.host.tick - st.spawnTick;
        if (st.charge >= 1 && !this.host.sentryOf(c.slot) && c.move.grounded && alive > TICK_RATE * 2 && (near || fighting || alive > TICK_RATE * 10)) input.buttons |= BUTTON_THROW;
        break;
      }
      case "medic": {
        if (st.charge >= 1 && (fighting || c.health < c.maxHealth * 0.5)) input.buttons |= BUTTON_THROW;
        const patient = this.bestPatient(c, 9);
        if (!patient || patient.health >= patient.maxHealth || fighting && patient.health > patient.maxHealth * 0.5) break;
        const eye = { x: c.move.pos.x, y: c.move.pos.y + PLAYER.eyeHeight * c.size, z: c.move.pos.z };
        const chest = { x: patient.move.pos.x, y: patient.move.pos.y + PLAYER.height * 0.55 * patient.size, z: patient.move.pos.z };
        if (!this.host.lineOfSight(eye, chest)) break;
        const aim = lookAngles(eye, chest);
        input.yaw = aim.yaw;
        input.pitch = aim.pitch;
        input.weapon = weaponCode(getWeapon("core.medi_beam"));
        input.buttons = input.buttons & ~BUTTON_ALT | BUTTON_FIRE;
        break;
      }
      case "shade":
        if (!this.cloaked(c) && st.charge >= 0.9 && (state === "roam" || state === "advance" || state === "chase" || state === "investigate")) input.buttons |= BUTTON_THROW;
        break;
    }
  }
}
export {
  rigidSpeeds as $,
  randomLook as A,
  BUILDER_WEAPON as B,
  ClassPlay as C,
  sanitizeInput as D,
  bodyHeightOf as E,
  FORT_BUILD as F,
  gravityAt as G,
  classFromSay as H,
  applyPads as I,
  thirdPersonAim as J,
  stanceOf as K,
  LUNAR_PAD_BOOST as L,
  MatchAwards as M,
  isHoldHealTool as N,
  startHold as O,
  hitImpact as P,
  IMPACT as Q,
  RouletteDirector as R,
  stoppingPower as S,
  stepHold as T,
  HOLD_KINDS as U,
  HOLD_HEAL_SCALE as V,
  HOLD_HEAL_SLACK as W,
  rigidOf as X,
  newRigid as Y,
  rotate as Z,
  yawPitchRoll as _,
  snapFortBase as a,
  stepImpact as a0,
  blastThrow as a1,
  classIndex as a2,
  rigidWire as a3,
  stepRigid as a4,
  impactSpeed as a5,
  padLandings as a6,
  PAD_RADIUS as a7,
  rouletteSignatures as a8,
  signatureWeapon as a9,
  bodyLine as aa,
  SPAWN_CARD_SECONDS as ab,
  STORM_WARN_SECONDS as ac,
  awardText as ad,
  rigidWireRapier as ae,
  rigidFromWire as af,
  cloneRigid as ag,
  TINY_SIZE as ah,
  HOLD_CANCEL_TEXT as ai,
  HOLD_LABEL as aj,
  tippedOver as ak,
  thirdPersonCamera as al,
  fortFlagBases as b,
  fortMidfield as c,
  FORT_PIECES as d,
  FORT_COMBAT as e,
  fortBounds as f,
  FORT_BARRIER_HALF as g,
  eyeHeightOf as h,
  fortAimPlacement as i,
  FORT_PIECE_KINDS as j,
  FORT_REACH as k,
  FORT_FLAG_CLEARANCE as l,
  FORT_SPAWN_CLEARANCE as m,
  navLinks as n,
  FORT_MAX_PIECES as o,
  fortPlacementProblem as p,
  fortPieceBoxes as q,
  FORT_BULLET_SCALE as r,
  stepMovement as s,
  FORT_BLAST_SCALE as t,
  mapPads as u,
  mapLadders as v,
  mapGravityZones as w,
  blastKnockback as x,
  classesInPlay as y,
  newImpact as z
};
