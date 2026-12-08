const ATTACHMENT_SLOT_CODES = { muzzle: "mz", underbarrel: "ub", side: "sr", magazine: "mg" };
const ATTACHMENTS_PER_GUN = 3;
const ATTACHMENT_KINDS = {
  suppressor: { slot: "muzzle", name: "Suppressor", model: "guns/att_suppressor.glb", plain: "guns/att_suppressor_plain.glb", half: [0.0169, 0.0174, 0.08], mods: { heard: 0.45, range: 0.9, ads: 1.08, flash: 0.25, loud: 0.55, muffled: true } },
  shadowsupp: { slot: "muzzle", name: "Shadowed Suppressor", model: "guns/att_suppressor_shadow.glb", plain: "guns/att_suppressor_shadow_plain.glb", half: [0.0202, 0.0203, 0.085], mods: { heard: 0.4, range: 0.88, ads: 1.1, flash: 0.2, loud: 0.5, muffled: true } },
  compensator: { slot: "muzzle", name: "Compensator", model: "guns/att_compensator.glb", plain: "guns/att_compensator_plain.glb", half: [0.0105, 0.0103, 0.035], mods: { climb: 0.8 } },
  brake: { slot: "muzzle", name: "Muzzle Brake", model: "guns/att_muzzle_brake.glb", plain: "guns/att_muzzle_brake_plain.glb", half: [0.014, 0.0167, 0.04], mods: { climb: 0.7, sway: 0.7, flash: 1.5, loud: 1.3, heard: 1.2 } },
  flashhider: { slot: "muzzle", name: "Flash Hider", model: "guns/att_flash_hider.glb", plain: "guns/att_flash_hider_plain.glb", half: [79e-4, 82e-4, 0.03], mods: { flash: 0 } },
  foregrip: { slot: "underbarrel", name: "Foregrip", model: "guns/att_foregrip.glb", plain: "guns/att_foregrip_plain.glb", half: [0.0164, 0.05, 0.0292], hand: [0, -0.05, 0], mods: { sway: 0.8 } },
  titangrip: { slot: "underbarrel", name: "Titan Grip", model: "guns/att_titan_grip.glb", plain: "guns/att_titan_grip_plain.glb", half: [0.0116, 0.045, 0.0445], hand: [0, -0.05, -0.01], mods: { climb: 0.88, sway: 0.88, ads: 1.05 } },
  angledgrip: { slot: "underbarrel", name: "Angled Grip", model: "guns/att_angled_grip.glb", plain: "guns/att_angled_grip_plain.glb", half: [75e-4, 0.0305, 0.05], hand: [0, -0.025, -0.02], mods: { ads: 0.85 } },
  raillight: { slot: "side", name: "Rail Light", model: "guns/att_rail_light.glb", plain: "guns/att_rail_light_plain.glb", half: [0.0209, 0.0203, 0.035], beam: "light", mods: {} },
  laser: { slot: "side", name: "Laser Sight", model: "guns/att_laser.glb", plain: "guns/att_laser_plain.glb", half: [88e-4, 0.0169, 0.035], beam: "laser", mods: { hip: 0.8 } },
  bipod: { slot: "underbarrel", name: "Bipod", model: "guns/att_bipod_folded.glb", plain: "guns/att_bipod_folded_plain.glb", half: [9e-3, 0.0158, 0.085], deployed: "guns/att_bipod.glb", deployedHalf: [0.0342, 0.09, 0.0984], mods: { braced: 0.6, ads: 1.1 } },
  extmag: { slot: "magazine", name: "Extended Magazine", model: "guns/att_ext_mag.glb", plain: "guns/att_ext_mag_plain.glb", half: [0.0132, 0.15, 0.0406], turn: 180, mods: { mag: 1.5, reload: 1.2 } }
};
const WEAPON_ATTACHMENTS = {
  "core.auto_shotgun": { side: { allowed: ["raillight", "laser"], at: [-0.0249, 0.057, 0.25], scale: 1 } },
  "core.battle_rifle": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "brake", "flashhider"], at: [0, 0.075, 0.47], scale: 1 }, underbarrel: { allowed: ["foregrip", "titangrip", "angledgrip", "bipod"], at: [0, 0.0325, 0.16], scale: 1 }, side: { allowed: ["raillight", "laser"], at: [-0.042, 0.06, 0.22], scale: 1 }, magazine: { allowed: ["extmag"], at: [0, -0.02, 3e-3], scale: 0.72 } },
  "core.burst_rifle": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "brake", "flashhider"], at: [0, 0.1, 0.43], scale: 1 }, underbarrel: { allowed: ["foregrip", "titangrip", "angledgrip"], at: [0, 0.0504, 0.13], scale: 1 }, side: { allowed: ["raillight", "laser"], at: [-0.0339, 0.085, 0.19], scale: 1 }, magazine: { allowed: ["extmag"], at: [0, 0, 0], scale: 0.7 } },
  "core.compact_carbine": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "brake", "flashhider"], at: [0, 0.065, 0.33], scale: 1 }, underbarrel: { allowed: ["foregrip", "titangrip", "angledgrip"], at: [0, 0.0468, 0.18], scale: 1 }, side: { allowed: ["raillight", "laser"], at: [-0.0228, 0.05, 0.24], scale: 1 } },
  "core.desert_carbine": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "brake", "flashhider"], at: [0, 0.05, 0.42], scale: 1 }, underbarrel: { allowed: ["foregrip", "titangrip", "angledgrip"], at: [0, 0.0201, 0.12], scale: 1 }, side: { allowed: ["raillight", "laser"], at: [-0.029, 0.035, 0.18], scale: 1 }, magazine: { allowed: ["extmag"], at: [0, -5e-3, -0.04], scale: 0.7 } },
  "core.gilded_pistol": { muzzle: { allowed: ["suppressor", "shadowsupp"], at: [0, 0.03, 0.09], scale: 0.7 } },
  "core.machine_pistol": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "brake", "flashhider"], at: [0, 0.072, 0.16], scale: 0.85 } },
  "core.marksman": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "brake", "flashhider"], at: [0, 0.072, 0.525], scale: 1 }, underbarrel: { allowed: ["foregrip", "titangrip", "angledgrip", "bipod"], at: [0, 0.0416, 0.17], scale: 1 }, side: { allowed: ["raillight", "laser"], at: [-0.0265, 0.057, 0.23], scale: 1 } },
  "core.pistol": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "flashhider"], at: [0, 0.04, 0.1], scale: 0.75 } },
  "core.rifle": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "brake", "flashhider"], at: [0, 0.072, 0.44], scale: 1 }, underbarrel: { allowed: ["foregrip", "titangrip", "angledgrip"], at: [0, 0.0504, 0.13], scale: 1 }, side: { allowed: ["raillight", "laser"], at: [-0.0302, 0.057, 0.19], scale: 1 }, magazine: { allowed: ["extmag"], at: [0, 0.02, -0.015], scale: 0.72 } },
  "core.shotgun": { side: { allowed: ["raillight", "laser"], at: [-0.0185, 0.061, 0.27], scale: 1 } },
  "core.smg": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "brake", "flashhider"], at: [0, 0.065, 0.185], scale: 1 }, side: { allowed: ["raillight", "laser"], at: [-0.0176, 0.05, 0.125], scale: 1 } },
  "core.sniper": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "brake", "flashhider"], at: [0, 0.065, 0.565], scale: 1.1 }, underbarrel: { allowed: ["bipod"], at: [0, 0.0152, 0.12], scale: 1 } },
  "core.woodland_smg": { muzzle: { allowed: ["suppressor", "shadowsupp", "compensator", "brake", "flashhider"], at: [0, 0.04, 0.37], scale: 1 }, underbarrel: { allowed: ["foregrip", "titangrip", "angledgrip"], at: [0, 0.028, 0.13], scale: 1 }, side: { allowed: ["raillight", "laser"], at: [-0.0351, 0.025, 0.19], scale: 1 } }
};
const SLOTS = Object.keys(ATTACHMENT_SLOT_CODES);
const attachmentKey = (weapon, slot) => `${weapon}-${ATTACHMENT_SLOT_CODES[slot]}`;
function attachmentKeyOf(key) {
  const i = key.lastIndexOf("-");
  if (i <= 0) return null;
  const slot = SLOTS.find((s) => ATTACHMENT_SLOT_CODES[s] === key.slice(i + 1));
  return slot ? { weapon: key.slice(0, i), slot } : null;
}
function attachmentAllowed(weapon, slot, kind) {
  const g = Object.prototype.hasOwnProperty.call(WEAPON_ATTACHMENTS, weapon) ? WEAPON_ATTACHMENTS[weapon]?.[slot] : void 0;
  return !!g && g.allowed.includes(kind);
}
function cleanAttachmentPicks(raw) {
  const out = {};
  const perGun = /* @__PURE__ */ new Map();
  for (const [key, kind] of Object.entries(raw)) {
    const k = attachmentKeyOf(key);
    if (!k || typeof kind !== "string" || !attachmentAllowed(k.weapon, k.slot, kind)) continue;
    const n = perGun.get(k.weapon) ?? 0;
    if (n >= ATTACHMENTS_PER_GUN) continue;
    perGun.set(k.weapon, n + 1);
    out[key] = kind;
  }
  return out;
}
function attachmentsOn(weapon, picks) {
  const out = {};
  if (!picks) return out;
  for (const slot of SLOTS) {
    const id = picks[attachmentKey(weapon, slot)];
    if (id && attachmentAllowed(weapon, slot, id)) out[slot] = { id, ...ATTACHMENT_KINDS[id] };
  }
  return out;
}
function attachmentMods(weapon, picks) {
  const out = {};
  for (const a of Object.values(attachmentsOn(weapon, picks))) {
    for (const [m, v] of Object.entries(a.mods)) {
      if (m === "muffled") out.muffled = out.muffled || v;
      else out[m] = (out[m] ?? 1) * v;
    }
  }
  return out;
}
function bracedMods(m, stance) {
  if (!m.braced || stance <= 0) return m;
  return { ...m, climb: (m.climb ?? 1) * m.braced, sway: (m.sway ?? 1) * m.braced };
}
const fitted = /* @__PURE__ */ new WeakMap();
function fittedWeapon(def, m) {
  const mag = m.mag ?? 1;
  const reload = m.reload ?? 1;
  if (mag === 1 && reload === 1 || def.magazine <= 0) return def;
  const key = `${mag}/${reload}`;
  let byKey = fitted.get(def);
  if (!byKey) fitted.set(def, byKey = /* @__PURE__ */ new Map());
  let out = byKey.get(key);
  if (out) return out;
  const r = def.reload;
  out = {
    ...def,
    magazine: Math.max(1, Math.round(def.magazine * mag)),
    reloadTicks: Math.round(def.reloadTicks * reload),
    ...r ? { reload: r.type === "magazine" ? { ...r, tactical: Math.round(r.tactical * reload), empty: Math.round(r.empty * reload) } : r } : {}
  };
  byKey.set(key, out);
  return out;
}
const ATTACHMENT_SLOT_NAMES = { muzzle: "Muzzle", underbarrel: "Underbarrel", side: "Side rail", magazine: "Magazine" };
function attachmentRoom(weapon, slot, kind, picks) {
  if (!kind) return true;
  const others = SLOTS.filter((s) => s !== slot && picks[attachmentKey(weapon, s)]).length;
  return others < ATTACHMENTS_PER_GUN;
}
function attachmentChoices(weapon) {
  const g = Object.prototype.hasOwnProperty.call(WEAPON_ATTACHMENTS, weapon) ? WEAPON_ATTACHMENTS[weapon] : {};
  return SLOTS.filter((s) => g[s]).map((slot) => ({ slot, kinds: g[slot].allowed.map((id) => ({ id, name: ATTACHMENT_KINDS[id].name })) }));
}
export {
  ATTACHMENT_KINDS as A,
  WEAPON_ATTACHMENTS as W,
  attachmentKeyOf as a,
  attachmentMods as b,
  attachmentsOn as c,
  attachmentChoices as d,
  ATTACHMENT_SLOT_NAMES as e,
  fittedWeapon as f,
  attachmentKey as g,
  attachmentRoom as h,
  ATTACHMENTS_PER_GUN as i,
  cleanAttachmentPicks as j,
  bracedMods as k
};
