const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/weaponFinish-C2z_swTU.js","assets/babylon-ovio-Tqh.js","assets/dynamicTexture.pure-ZsgNwIKl.js","assets/opticHousing-BYjcGp6r.js","assets/shaderMaterial-CD3gKqrR.js","assets/shaderMaterial.pure-Zwg4b1cD.js","assets/cylinderBuilder-BaS2IXRK.js","assets/torusBuilder-BYhb6Qri.js","assets/optics-CyD4RkKU.js","assets/optics.generated-CP5pKkmC.js","assets/index-BeUfPjlg.js","assets/vendor-BdnktCrm.js","assets/vendor-BHvGX0dx.css","assets/index-Cd7OnNhM.css","assets/attachments-Cr_EMcB1.js","assets/attachments-CZjijV6L.js"])))=>i.map(i=>d[i]);
import { T as TransformNode, _ as __vitePreload, bv as LoadAssetContainerAsync, V as Vector3, M as Matrix } from "./babylon-ovio-Tqh.js";
import { bt as glyphs, bu as weaponIcon, bw as lockBadge, bc as myOpticFor, bx as setMyOptic, by as myOptics, bz as SOUNDS, M as ModelLibrary, bv as PAD, bA as isMenuKey, bB as GLB, v as versioned, bC as MODEL_BASE } from "./index-BeUfPjlg.js";
import { k as opticChoices, o as opticOf } from "./optics-CyD4RkKU.js";
import { d as attachmentChoices, e as ATTACHMENT_SLOT_NAMES, A as ATTACHMENT_KINDS, g as attachmentKey, b as attachmentMods, h as attachmentRoom, i as ATTACHMENTS_PER_GUN, c as attachmentsOn } from "./attachments-CZjijV6L.js";
import { a as armoryStats, c as armorySections, l as loadArmoryFavs, t as toggleArmoryFav, d as armoryText, e as armoryTags, b as armoryRole, f as armoryModel } from "./armoryData-CKj3hEsF.js";
import { g as getWeapon, M as MODEL_FALLBACKS } from "./weaponTable-4Tb3UNEu.js";
import "./vendor-BdnktCrm.js";
import "./optics.generated-CP5pKkmC.js";
import "./zulu_shield-BnmU57iT.js";
import "./wheelCategories-3LbaWVGd.js";
import "./weaponCompare-BUSUqvxs.js";
import "./gunplay-CPIZUfN3.js";
import "./kitProps-Dq_L4wNd.js";
import "./fireModes-DBwCtvWe.js";
function gunsmithSlots(def) {
  const out = [];
  const sights = opticChoices(def);
  if (sights.length) out.push({ id: "sights", name: "Sights", key: def.id, choices: sights.map((c, i) => ({ id: c.id, name: i === 0 ? `${c.name} (its own)` : c.name, effect: opticEffect(c.id) })) });
  for (const { slot, kinds } of attachmentChoices(def.id))
    out.push({ id: slot, name: ATTACHMENT_SLOT_NAMES[slot], key: attachmentKey(def.id, slot), choices: [{ id: "", name: `No ${ATTACHMENT_SLOT_NAMES[slot].toLowerCase()} attachment`, effect: "as the gun comes" }, ...kinds.map((k) => ({ id: k.id, name: k.name, effect: attachmentEffect(ATTACHMENT_KINDS[k.id].mods) }))] });
  if (def.kind !== "melee" && def.slot > 0) out.push({ id: "camo", name: "Camo", key: null, choices: [], later: true });
  return out;
}
const hasGunsmith = (def) => gunsmithSlots(def).some((s) => !s.later);
function gunsmithPick(def, slot, picks) {
  if (slot.later || !slot.key) return "";
  if (slot.id === "sights") return opticOf(def, picks[def.id])?.id ?? slot.choices[0]?.id ?? "";
  const id = picks[slot.key] ?? "";
  return slot.choices.some((c) => c.id === id) ? id : "";
}
function gunsmithStats(def, picks) {
  const base = armoryStats(def);
  const now = armoryStats(def, attachmentMods(def.id, picks));
  return now.map((s) => {
    const b = base.find((x) => x.key === s.key) ?? s;
    const d = s.share - b.share;
    return { ...s, base: b, change: Math.abs(d) < 5e-3 ? 0 : d > 0 ? 1 : -1 };
  });
}
function opticEffect(id) {
  if (id === "irons") return "no glass, the widest view";
  if (id === "reddot") return "a dot, quick to find";
  if (id === "holo") return "a ring and dot, quick up close";
  return "magnified, for range";
}
function attachmentEffect(m) {
  const out = [];
  if (m.muffled) out.push("quiet, heard closer");
  else if ((m.heard ?? 1) > 1) out.push("louder");
  if ((m.flash ?? 1) === 0) out.push("no flash");
  else if ((m.flash ?? 1) < 1) out.push("small flash");
  else if ((m.flash ?? 1) > 1) out.push("bigger flash");
  if ((m.climb ?? 1) < 1) out.push("less climb");
  if ((m.sway ?? 1) < 1) out.push("steadier");
  if ((m.ads ?? 1) < 1) out.push("faster aim");
  if ((m.ads ?? 1) > 1) out.push("a touch slower aim");
  if ((m.range ?? 1) < 1) out.push("slightly less range");
  if ((m.hip ?? 1) < 1) out.push("tighter hip-fire, a visible beam");
  if (m.braced !== void 0) out.push("steady crouched or prone");
  if ((m.mag ?? 1) > 1) out.push("more rounds, slower reload");
  return out.join(", ") || "a steady light beam";
}
let shown = "core.rifle";
let query = "";
let favsOnly = false;
const PREFETCH_DWELL_MS = 120;
const SHOW_SIZE = 0.95;
const SHOW_HEIGHT = 1.15;
const SHOW_YAW = -Math.PI / 2 + 0.3;
const GUNSMITH_TURN = 0.35;
const GUNSMITH_ZOOM = 2.6;
const el = (tag, props = {}, ...children) => {
  const e = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) e.className = cls;
  Object.assign(e, rest);
  e.append(...children);
  return e;
};
const urlOf = (path) => versioned(`${MODEL_BASE}${path}`);
function mountArmory(root, host) {
  const { scene: menu, audio } = host;
  const scene = menu.scene;
  const fetcher = menu.characters.fetcher;
  const procedural = new ModelLibrary(scene);
  const sections = armorySections();
  const all = sections.flatMap((s) => s.weapons);
  if (host.show && all.some((d) => d.id === host.show)) shown = host.show;
  if (!all.some((d) => d.id === shown)) shown = all[0].id;
  const favs = new Set(loadArmoryFavs());
  let section = null;
  let gone = false;
  let onShow = null;
  let token = 0;
  let yaw = 0;
  let yawSpeed = 0;
  menu.hideHero = true;
  menu.setShot("armory");
  const bumper = (dir) => {
    const b = el("button", { type: "button", class: "bumper-btn", title: `${dir > 0 ? "Next" : "Previous"} category (${dir > 0 ? "E" : "Q"})` }, ...glyphs(dir > 0 ? "E" : "Q", dir > 0 ? "RB" : "LB"), el("span", { class: "bumper-arrow", textContent: dir > 0 ? "▶" : "◀" }));
    b.setAttribute("aria-label", `${dir > 0 ? "Next" : "Previous"} category`);
    b.addEventListener("click", () => step(dir));
    return b;
  };
  const chips = el("div", { class: "char-jump-chips" });
  for (const s of sections) {
    const chip = el("button", { type: "button", class: "char-chip", title: `${s.label}: ${s.weapons.length} weapon${s.weapons.length === 1 ? "" : "s"}`, textContent: s.label });
    chip.dataset.section = s.id;
    chip.addEventListener("click", () => jumpTo(s.id));
    chips.append(chip);
  }
  const search = el("input", { type: "search", id: "armory-search", class: "char-search", placeholder: "Search…", value: query, maxLength: 30, autocomplete: "off" });
  search.setAttribute("aria-label", "Search weapons");
  const favBtn = el("button", { type: "button", id: "armory-favs-only", class: `char-favs-only${favsOnly ? " on" : ""}`, title: "Favourites only", textContent: "★" });
  favBtn.setAttribute("aria-pressed", String(favsOnly));
  favBtn.setAttribute("aria-label", "Favourites only");
  const jump = el("nav", { class: "char-jump" }, bumper(-1), chips, bumper(1), el("div", { class: "char-find" }, search, favBtn));
  jump.setAttribute("aria-label", "Weapon categories");
  const grid = el("div", { class: "char-grid", id: "armory-grid" });
  let prefetchTimer = 0;
  const makeTile = (d) => {
    const icon = weaponIcon(d.id, "armory-icon");
    const tile = el("button", { class: `char-tile armory-tile${d.id === shown ? " previewing" : ""}`, title: d.displayName }, ...icon ? [icon] : [], el("span", { textContent: d.displayName }));
    tile.dataset.weapon = d.id;
    const lockHint = host.lock?.(d.id) ?? null;
    if (lockHint) {
      tile.classList.add("locked");
      tile.title = `${d.displayName}: ${lockHint}`;
      tile.append(lockBadge(lockHint));
    }
    const fav = favs.has(d.id);
    const star = el("span", { class: `char-fav${fav ? " on" : ""}`, role: "button", tabIndex: -1, title: fav ? "Favourite: tap to drop" : "Keep as a favourite", textContent: fav ? "★" : "☆" });
    star.setAttribute("aria-pressed", String(fav));
    star.setAttribute("aria-label", `Favourite: ${d.displayName}`);
    star.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      const now = toggleArmoryFav(d.id);
      if (now) favs.add(d.id);
      else favs.delete(d.id);
      star.classList.toggle("on", now);
      star.textContent = now ? "★" : "☆";
      star.setAttribute("aria-pressed", String(now));
      if (favsOnly) filter();
    });
    star.addEventListener("pointerdown", (e) => e.stopPropagation());
    tile.append(star);
    tile.addEventListener("click", (e) => e.detail === 0 && shown === d.id ? tryIt() : show(d.id));
    tile.addEventListener("dblclick", () => tryIt());
    const soon = () => {
      clearTimeout(prefetchTimer);
      prefetchTimer = window.setTimeout(() => {
        if (!tile.isConnected || !fetcher) return;
        const near = [tile.previousElementSibling, tile.nextElementSibling].flatMap((t) => t instanceof HTMLElement && t.dataset.weapon && !t.hidden ? [urlOf(armoryModel(getWeapon(t.dataset.weapon)))] : []);
        const url = urlOf(armoryModel(d));
        if (armoryModel(d).startsWith("procedural/")) return;
        fetcher.want([url], "soon", near);
        for (const u of near) fetcher.get(u, "later").catch(() => void 0);
      }, PREFETCH_DWELL_MS);
    };
    tile.addEventListener("pointerenter", soon);
    tile.addEventListener("focus", soon);
    tile.addEventListener("pointerleave", () => clearTimeout(prefetchTimer));
    return tile;
  };
  for (const s of sections) {
    const sec = el("section", { class: "char-sec" }, el("h4", { class: "char-sec-head" }, el("span", { textContent: s.label }), el("b", { textContent: String(s.weapons.length) })), el("div", { class: "char-sec-tiles" }, ...s.weapons.map(makeTile)));
    sec.dataset.section = s.id;
    sec.setAttribute("aria-label", s.label);
    grid.append(sec);
  }
  const empty = el("p", { class: "char-empty", hidden: true });
  grid.append(empty);
  const filter = () => {
    const q = query.trim().toLowerCase();
    let n = 0;
    for (const sec of grid.querySelectorAll(".char-sec")) {
      let k = 0;
      for (const t of sec.querySelectorAll(".char-tile")) {
        const ok = (!q || t.title.toLowerCase().includes(q)) && (!favsOnly || favs.has(t.dataset.weapon));
        t.hidden = !ok;
        if (ok) k++;
      }
      sec.hidden = k === 0;
      chips.querySelector(`.char-chip[data-section="${sec.dataset.section}"]`)?.toggleAttribute("hidden", sec.hidden);
      n += k;
    }
    empty.hidden = n > 0;
    empty.textContent = favsOnly && !favs.size ? "No favourites yet: the star on a weapon keeps one here." : `No weapons match${q ? ` "${query.trim()}"` : ""}${favsOnly ? " among your favourites" : ""}.`;
    onScroll();
  };
  search.addEventListener("input", () => {
    query = search.value;
    grid.scrollTop = 0;
    filter();
  });
  favBtn.addEventListener("click", () => {
    favsOnly = !favsOnly;
    favBtn.classList.toggle("on", favsOnly);
    favBtn.setAttribute("aria-pressed", String(favsOnly));
    grid.scrollTop = 0;
    filter();
  });
  const inView = () => {
    const secs = [...grid.querySelectorAll(".char-sec:not([hidden])")];
    if (!secs.length) return null;
    if (grid.scrollTop > 0 && grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 2) return secs[secs.length - 1].dataset.section;
    let at = secs[0];
    for (const s of secs) if (s.offsetTop <= grid.scrollTop + 24) at = s;
    return at.dataset.section;
  };
  const mark = (id) => {
    if (!id || id === section) return;
    section = id;
    for (const c of chips.querySelectorAll(".char-chip")) {
      const on = c.dataset.section === id;
      c.classList.toggle("on", on);
      c.setAttribute("aria-current", on ? "true" : "false");
      if (on && chips.scrollWidth > chips.clientWidth) chips.scrollLeft = c.offsetLeft - (chips.clientWidth - c.offsetWidth) / 2;
    }
  };
  let jumping = false;
  const onScroll = () => {
    grid.classList.toggle("more", grid.scrollTop + grid.clientHeight < grid.scrollHeight - 4);
    if (!jumping) mark(inView());
  };
  grid.addEventListener("scroll", onScroll, { passive: true });
  const jumpTo = (id, focus = false) => {
    const sec = grid.querySelector(`.char-sec[data-section="${id}"]`);
    if (!sec) return;
    jumping = true;
    mark(id);
    grid.scrollTop = Math.min(sec.offsetTop, grid.scrollHeight - grid.clientHeight);
    requestAnimationFrame(() => jumping = false);
    if (focus) sec.querySelector(".char-tile:not([hidden])")?.focus({ preventScroll: true });
  };
  const step = (dir) => {
    const ids = [...grid.querySelectorAll(".char-sec:not([hidden])")].map((s) => s.dataset.section);
    if (!ids.length) return;
    const i = Math.max(0, ids.indexOf(section ?? ids[0]));
    jumpTo(ids[(i + dir + ids.length) % ids.length], true);
  };
  const gridMove = (dx, dy) => {
    const f = document.activeElement;
    if (f && f !== document.body && !grid.contains(f)) return false;
    const tiles = [...grid.querySelectorAll(".char-tile")].filter((t2) => !t2.hidden && !t2.closest("[hidden]"));
    const from = f && grid.contains(f) ? f : grid.querySelector(".char-tile.previewing") ?? tiles[0];
    if (!from) return false;
    let to;
    if (!f || !grid.contains(f)) to = from;
    else if (dx) to = tiles[tiles.indexOf(from) + dx];
    else {
      const r = from.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const rows = tiles.map((t2) => ({ t: t2, r: t2.getBoundingClientRect() })).filter(({ r: o }) => dy > 0 ? o.top >= r.bottom - 2 : o.bottom <= r.top + 2);
      if (rows.length) {
        const top = dy > 0 ? Math.min(...rows.map((o) => o.r.top)) : Math.max(...rows.map((o) => o.r.top));
        to = rows.filter((o) => Math.abs(o.r.top - top) < 2).sort((a, b) => Math.abs(a.r.left + a.r.width / 2 - cx) - Math.abs(b.r.left + b.r.width / 2 - cx))[0]?.t;
      }
    }
    if (!to) return true;
    to.focus({ preventScroll: true });
    const g = grid.getBoundingClientRect();
    const t = to.getBoundingClientRect();
    const head = (to.closest(".char-sec")?.querySelector(".char-sec-head")?.offsetHeight ?? 0) + 6;
    if (t.top < g.top + head) grid.scrollTop -= g.top + head - t.top;
    else if (t.bottom > g.bottom - 6) grid.scrollTop += t.bottom - g.bottom + 6;
    return true;
  };
  let sheet = false;
  const info = el("div", { class: "char-info panel armory-info", id: "armory-info" });
  const sheetToggle = () => {
    const b = el("button", { type: "button", class: "char-sheet-toggle", title: sheet ? "Hide the details" : "Show the details" }, el("span", { textContent: sheet ? "▾" : "▴" }));
    b.setAttribute("aria-expanded", String(sheet));
    b.setAttribute("aria-label", sheet ? "Hide the details" : "Show the details");
    b.addEventListener("click", () => {
      sheet = !sheet;
      info.classList.toggle("sheet-open", sheet);
      b.replaceWith(sheetToggle());
    });
    return b;
  };
  const fill = (d) => {
    const text = armoryText(d);
    const stats = el(
      "div",
      { class: "char-stats", id: "armory-stats" },
      el("h4", { textContent: "Stats" }),
      ...armoryStats(d).map((s) => {
        const bar = el("span", { class: "stat-bar" }, el("i", { class: "stat-fill" }));
        bar.firstChild.style.width = `${Math.round(Math.max(0.02, s.share) * 100)}%`;
        const row = el("div", { class: "stat-row", title: s.help }, el("span", { class: "stat-label", textContent: s.label }), bar, el("span", { class: "stat-val", textContent: s.text }));
        row.dataset.stat = s.key;
        return row;
      })
    );
    const choices = opticChoices(d);
    const carried = opticOf(d, myOpticFor(d.id));
    const sights = el("div", { class: "loadout armory-sights" }, el("h4", { textContent: "Sights" }));
    if (choices.length) {
      const pick = el("select", { id: "armory-optic", title: `The optic on the ${d.displayName}: kept for your loadout` }, ...choices.map((c, i) => el("option", { value: c.id, textContent: i === 0 ? `${c.name} (its own)` : c.name, selected: c.id === carried?.id })));
      pick.addEventListener("change", () => {
        setMyOptic(d.id, pick.value, choices[0].id);
        if (onShow?.id === d.id) dressOptic(onShow, d);
      });
      sights.append(pick, el("small", { class: "hint", textContent: `${choices.length} to choose from, kept for your loadout` }));
    } else sights.append(el("span", { textContent: carried ? carried.kind.name : d.kind === "melee" ? "None" : "Iron sights" }));
    const att = attachmentChoices(d.id);
    if (att.length) {
      const box = el("div", { class: "armory-attach", id: "armory-attachments" }, el("h4", { textContent: "Attachments" }));
      const hint = el("small", { class: "hint", id: "armory-attach-hint", textContent: attachmentHint(d.id) });
      for (const { slot, kinds } of att) {
        const key = attachmentKey(d.id, slot);
        const pick = el("select", { id: `armory-attach-${slot}`, title: `The ${slot} attachment on the ${d.displayName}: kept for your loadout` }, el("option", { value: "", textContent: `No ${slot} attachment` }), ...kinds.map((k) => el("option", { value: k.id, textContent: k.name, selected: k.id === myOpticFor(key) })));
        pick.addEventListener("change", () => {
          if (!attachmentRoom(d.id, slot, pick.value, myOptics())) {
            pick.value = myOpticFor(key) ?? "";
            hint.textContent = `At most ${ATTACHMENTS_PER_GUN} attachments on a gun: take one off first.`;
            return;
          }
          setMyOptic(key, pick.value || null);
          hint.textContent = attachmentHint(d.id);
          if (onShow?.id === d.id) dressOptic(onShow, d);
        });
        box.append(el("label", { class: "armory-attach-row" }, el("span", { textContent: ATTACHMENT_SLOT_NAMES[slot] }), pick));
      }
      box.append(hint);
      sights.append(box);
    }
    const locked = host.lock?.(d.id) ?? null;
    const tryBtn = el("button", { type: "button", id: "armory-try", class: `primary${locked ? " locked" : ""}`, disabled: !!locked, textContent: locked ? `Locked: ${locked}` : "Try it in the range", title: `The Practice range with the ${d.displayName} in hand (Enter, controller A on the one shown)` });
    tryBtn.addEventListener("click", () => tryIt());
    const fire = d.view.sound ?? `fire.${d.id.replace(/^core\./, "")}`;
    const acts = el("div", { class: "char-actions" }, tryBtn);
    if (hasGunsmith(d)) {
      const smith2 = el("button", { type: "button", id: "armory-gunsmith", textContent: "⚙ Gunsmith", title: `Sights and attachments for the ${d.displayName} on one page, the gun turning as you change it (G)` });
      if (locked) {
        smith2.disabled = true;
        smith2.title = `Locked: ${locked}`;
      }
      smith2.addEventListener("click", () => openGunsmith());
      acts.append(smith2);
    }
    if (SOUNDS[fire]) {
      const hear = el("button", { type: "button", id: "armory-sound", textContent: "▶ Fire sound", title: `Hear the ${d.displayName} fire` });
      hear.addEventListener("click", () => {
        audio.unlock();
        void audio.ensure(fire).then(() => audio.play(fire));
      });
      acts.append(hear);
    }
    info.replaceChildren(
      sheetToggle(),
      el(
        "div",
        { class: "who" },
        el("h3", { textContent: d.displayName }),
        el("p", { class: "armory-role", textContent: armoryRole(d) }),
        ...text.description ? [el("p", { class: "armory-desc", textContent: text.description })] : [],
        ...text.range ? [el("p", { class: "armory-range", textContent: text.range })] : [],
        el("div", { class: "tags" }, ...armoryTags(d).map((t) => el("span", { textContent: t })))
      ),
      stats,
      sights,
      acts
    );
  };
  const load = async (path) => {
    const url = urlOf(path);
    const rootUrl = url.slice(0, url.lastIndexOf("/") + 1);
    const byUrl = () => LoadAssetContainerAsync(url, scene, GLB);
    const c = fetcher ? await fetcher.get(url, "now").then((buf) => (fetcher.take(url), LoadAssetContainerAsync(new Uint8Array(buf), scene, { ...GLB, rootUrl })), byUrl) : await byUrl();
    if (path.startsWith("guns/") && c.materials.some((m) => m.metallicTexture)) (await __vitePreload(async () => {
      const { finishWeapons } = await import("./weaponFinish-C2z_swTU.js");
      return { finishWeapons };
    }, true ? __vite__mapDeps([0,1,2]) : void 0)).finishWeapons(c, scene);
    return c;
  };
  const dressOptic = (s, d) => {
    s.optic?.dispose();
    s.optic = null;
    s.att?.dispose();
    s.att = null;
    void Promise.all([__vitePreload(() => import("./opticHousing-BYjcGp6r.js"), true ? __vite__mapDeps([3,4,1,5,6,7,8,9,10,11,12,13]) : void 0), __vitePreload(() => import("./attachments-Cr_EMcB1.js"), true ? __vite__mapDeps([14,1,6,10,11,12,13,15,8,9]) : void 0)]).then(([{ attachOptic }, { attachAttachments, attachmentsFor }]) => {
      if (onShow !== s || gone) return;
      const scopeModel = (path) => load(path).then((c) => {
        const entries = c.instantiateModelsToScene((n) => `armoryScope_${n}`, false, { doNotInstantiate: true });
        const node = new TransformNode("armoryScope", scene);
        for (const n of entries.rootNodes) n.parent = node;
        node.onDisposeObservable.add(() => c.dispose());
        return node;
      });
      s.optic = attachOptic(scene, s.model, d, false, opticOf(d, myOpticFor(d.id)), scopeModel, "high");
      s.att = attachAttachments(s.model, d, false, attachmentsFor(d), scopeModel);
    });
  };
  const free = (s) => {
    if (!s) return;
    s.node.dispose();
    s.container?.dispose();
  };
  const place = async (d) => {
    const my = ++token;
    const paths = [...new Set([armoryModel(d), d.view.model, MODEL_FALLBACKS[d.view.model], d.view.fallback].filter((p) => !!p))];
    let container = null;
    let model = null;
    for (const p of paths) {
      try {
        if (p.startsWith("procedural/")) model = await procedural.instantiate(p, `armory_${d.id}`);
        else container = await load(p);
        break;
      } catch {
        container = null;
      }
    }
    if (my !== token || gone) return container?.dispose(), model?.dispose();
    if (container) {
      const entries = container.instantiateModelsToScene((n) => `armory_${n}`, false, { doNotInstantiate: true });
      for (const g of entries.animationGroups) g.stop();
      model = new TransformNode(`armory_${d.id}`, scene);
      for (const n of entries.rootNodes) n.parent = model;
    }
    if (!model) return;
    for (const m of model.getChildMeshes()) m.isPickable = false;
    const node = new TransformNode("armoryShow", scene);
    model.parent = node;
    const { min, max } = model.getHierarchyBoundingVectors(true);
    const k = SHOW_SIZE / Math.max(0.05, max.x - min.x, max.y - min.y, max.z - min.z);
    model.scaling.setAll(k);
    model.position.set(-((min.x + max.x) / 2) * k, -((min.y + max.y) / 2) * k, -((min.z + max.z) / 2) * k);
    node.position.set(0, SHOW_HEIGHT, 0);
    node.rotation.y = SHOW_YAW + yaw;
    const s = { id: d.id, node, model, container, optic: null, tall: (max.y - min.y) * k };
    free(onShow);
    onShow = s;
    root.dataset.shown = d.id;
    dressOptic(s, d);
  };
  const turn = scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.05, scene.getEngine().getDeltaTime() / 1e3);
    if (smithing && !last && yawSpeed === 0) yaw += GUNSMITH_TURN * dt;
    if (yawSpeed !== 0) {
      yaw += yawSpeed * dt;
      yawSpeed *= Math.exp(-dt * 3);
      if (Math.abs(yawSpeed) < 0.05) yawSpeed = 0;
    }
    if (onShow) {
      onShow.node.rotation.y = SHOW_YAW + yaw;
      frameIn(onShow.node);
    }
  });
  const frameIn = (node) => {
    const cam = scene.activeCamera;
    const rect = scene.getEngine().getRenderingCanvasClientRect();
    const zone = spin.getBoundingClientRect();
    if (!cam || !rect || zone.width < 40 || zone.height < 80) return;
    const vp = cam.viewport.toGlobal(rect.width, rect.height);
    const m = cam.getViewMatrix().multiply(cam.getProjectionMatrix());
    const at = (x, y) => Vector3.Project(new Vector3(x, y, 0), Matrix.IdentityReadOnly, m, vp);
    const o = at(0, SHOW_HEIGHT);
    const perX = at(1, SHOW_HEIGHT).x - o.x;
    const perY = at(0, SHOW_HEIGHT + 1).y - o.y;
    if (Math.abs(perX) < 1 || Math.abs(perY) < 1) return;
    const room = zone.height - 64;
    node.position.x = (zone.left - rect.left + zone.width / 2 - o.x) / perX;
    node.position.y = SHOW_HEIGHT + (zone.top - rect.top + room / 2 - o.y) / perY;
    const tall = smithing ? Math.max(0.25, onShow?.tall ?? SHOW_SIZE) : SHOW_SIZE;
    node.scaling.setAll(Math.min(smithing ? GUNSMITH_ZOOM : 1, zone.width * (smithing ? 0.8 : 0.7) / Math.abs(perX) / SHOW_SIZE, room * 0.6 / Math.abs(perY) / tall));
  };
  const show = (id) => {
    const d = getWeapon(id);
    shown = id;
    sheet = true;
    info.classList.add("sheet-open");
    for (const t of grid.querySelectorAll(".char-tile")) t.classList.toggle("previewing", t.dataset.weapon === id);
    fill(d);
    void place(d);
  };
  const spin = el("div", { class: "char-spin armory-spin", title: "Drag to turn" });
  let last = null;
  let speed = 0;
  spin.addEventListener("pointerdown", (e) => {
    spin.setPointerCapture(e.pointerId);
    last = { x: e.clientX, t: e.timeStamp };
    speed = 0;
    yawSpeed = 0;
  });
  spin.addEventListener("pointermove", (e) => {
    if (!last) return;
    const r = (e.clientX - last.x) / Math.max(320, window.innerWidth) * Math.PI * 2 * 1.2;
    const dt = Math.max(1, e.timeStamp - last.t) / 1e3;
    speed = speed * 0.5 + r / dt * 0.5;
    yaw += r;
    last = { x: e.clientX, t: e.timeStamp };
  });
  const end = (e) => {
    if (!last) return;
    yawSpeed = e.timeStamp - last.t < 80 ? Math.max(-12, Math.min(12, speed)) : 0;
    last = null;
  };
  spin.addEventListener("pointerup", end);
  spin.addEventListener("pointercancel", end);
  const turnBtn = (dir, label, text) => {
    const b = el("button", { class: "spin-btn", title: label, textContent: text });
    b.setAttribute("aria-label", label);
    b.addEventListener("pointerdown", (e) => e.stopPropagation());
    b.addEventListener("click", () => yawSpeed = dir * 5.2);
    return b;
  };
  spin.append(el("div", { class: "spin-bar" }, turnBtn(-1, "Turn left (,)", "⟲"), el("span", { class: "spin-label" }, "Drag to turn", el("kbd", { class: "g-kbm", textContent: ", ." })), turnBtn(1, "Turn right (.)", "⟳")));
  root.append(jump, grid, info, spin);
  sheet = false;
  fill(getWeapon(shown));
  void place(getWeapon(shown));
  if (query || favsOnly) filter();
  new ResizeObserver(onScroll).observe(grid);
  requestAnimationFrame(() => {
    const t = grid.querySelector(`.char-tile[data-weapon="${shown}"]`);
    if (t && t.offsetTop + t.offsetHeight > grid.clientHeight) grid.scrollTop = t.closest(".char-sec")?.offsetTop ?? 0;
    mark(inView());
  });
  let smithing = false;
  let smithSlot = null;
  const smith = el("div", { class: "panel gunsmith", id: "gunsmith", hidden: true });
  const drawSmith = () => {
    const d = getWeapon(shown);
    const picks = myOptics();
    const slots = gunsmithSlots(d);
    if (!smithSlot || !slots.some((x) => x.id === smithSlot && !x.later)) smithSlot = slots.find((x) => !x.later)?.id ?? null;
    const back = el("button", { type: "button", class: "back", id: "gunsmith-back", title: "Back to the Armory (Esc)", textContent: "◀ Armory" });
    back.addEventListener("click", () => closeGunsmith());
    const cards = el("div", { class: "gunsmith-slots", role: "tablist" });
    for (const slot2 of slots) {
      const pick = gunsmithPick(d, slot2, picks);
      const now = slot2.choices.find((c) => c.id === pick);
      const card = el("button", { type: "button", class: `gunsmith-slot${slot2.id === smithSlot ? " on" : ""}${slot2.later ? " later" : ""}`, disabled: !!slot2.later, title: slot2.later ? `${slot2.name}: coming later` : `${slot2.name}: ${now?.name ?? "none"}` }, el("span", { class: "gunsmith-slot-name", textContent: slot2.name }), el("b", { textContent: slot2.later ? "Coming later" : now?.id ? now.name : "None" }));
      card.dataset.slot = slot2.id;
      card.setAttribute("role", "tab");
      card.setAttribute("aria-selected", String(slot2.id === smithSlot));
      card.addEventListener("click", () => {
        smithSlot = slot2.id;
        drawSmith();
        smith.querySelector(".gunsmith-choice.on")?.focus({ preventScroll: true });
      });
      cards.append(card);
    }
    const slot = slots.find((x) => x.id === smithSlot);
    const list = el("div", { class: "gunsmith-choices", id: "gunsmith-choices", role: "listbox" });
    const note = el("small", { class: "hint", id: "gunsmith-hint", textContent: `Kept for your loadout: everyone sees them on your ${d.displayName}. At most ${ATTACHMENTS_PER_GUN} attachments on a gun.` });
    if (slot) {
      const pick = gunsmithPick(d, slot, picks);
      for (const c of slot.choices) {
        const b = el("button", { type: "button", class: `gunsmith-choice${c.id === pick ? " on" : ""}`, title: `${c.name}: ${c.effect}` }, el("b", { textContent: c.name }), el("span", { textContent: c.effect }));
        b.dataset.choice = c.id;
        b.setAttribute("role", "option");
        b.setAttribute("aria-selected", String(c.id === pick));
        b.addEventListener("click", () => {
          if (slot.id === "sights") setMyOptic(d.id, c.id, slot.choices[0].id);
          else {
            const at = slot.id;
            if (!attachmentRoom(d.id, at, c.id, myOptics())) {
              note.textContent = `At most ${ATTACHMENTS_PER_GUN} attachments on a gun: take one off first.`;
              note.classList.add("warn");
              return;
            }
            setMyOptic(slot.key, c.id || null);
          }
          if (onShow?.id === d.id) dressOptic(onShow, d);
          drawSmith();
          fillSmithStats(d);
          smith.querySelector(`.gunsmith-choice[data-choice="${c.id}"]`)?.focus({ preventScroll: true });
        });
        list.append(b);
      }
    }
    const tryHere = el("button", { type: "button", class: "gunsmith-try", id: "gunsmith-try", textContent: "Try it", title: `The Practice range with the ${d.displayName} as you have built it` });
    tryHere.addEventListener("click", () => tryIt());
    smith.replaceChildren(el("div", { class: "gunsmith-head" }, back, el("h2", { textContent: "Gunsmith" }), el("span", { class: "gunsmith-gun", textContent: d.displayName }), tryHere), cards, list, note);
  };
  const fillSmithStats = (d) => {
    const picks = myOptics();
    const stats = el(
      "div",
      { class: "char-stats", id: "armory-stats" },
      el("h4", { textContent: "With your picks" }),
      ...gunsmithStats(d, picks).map((s) => {
        const bar = el("span", { class: "stat-bar" }, el("i", { class: `stat-fill ${s.change > 0 ? "up" : s.change < 0 ? "down" : "same"}` }), el("b", { class: "stat-mark" }));
        bar.firstChild.style.width = `${Math.round(Math.max(0.02, s.share) * 100)}%`;
        bar.lastChild.style.left = `${Math.round(Math.max(0.02, s.base.share) * 100)}%`;
        const row = el("div", { class: "stat-row", title: `${s.help} (the mark: as it comes)` }, el("span", { class: "stat-label", textContent: s.label }), bar, el("span", { class: `stat-val${s.change ? s.change > 0 ? " up" : " down" : ""}`, textContent: s.change ? `${s.text} ${s.change > 0 ? "▲" : "▼"}` : s.text, title: s.change ? `As it comes: ${s.base.text}` : "" }));
        row.dataset.stat = s.key;
        row.dataset.change = String(s.change);
        return row;
      })
    );
    const on = Object.values(attachmentsOn(d.id, picks));
    const sightName = opticOf(d, picks[d.id])?.kind.name;
    const what = el("div", { class: "loadout gunsmith-summary" }, el("h4", { textContent: "On it" }), ...sightName ? [el("span", { textContent: `● ${sightName}` })] : [], ...on.length ? on.map((k) => el("span", { textContent: `● ${k.name}`, title: attachmentEffect(k.mods) })) : [el("span", { textContent: "No attachments" })]);
    const tryBtn = el("button", { type: "button", id: "armory-try", class: "primary", textContent: "Try it in the range", title: `The Practice range with the ${d.displayName} in hand, as you have built it` });
    tryBtn.addEventListener("click", () => tryIt());
    info.replaceChildren(el("div", { class: "who" }, el("h3", { textContent: d.displayName }), el("p", { class: "armory-role", textContent: armoryRole(d) })), stats, what, el("div", { class: "char-actions" }, tryBtn));
  };
  const openGunsmith = () => {
    const d = getWeapon(shown);
    if (!hasGunsmith(d) || gone || host.lock?.(d.id)) return;
    smithing = true;
    root.classList.add("smithing");
    jump.hidden = true;
    grid.hidden = true;
    smith.hidden = false;
    drawSmith();
    fillSmithStats(d);
    smith.querySelector(".gunsmith-slot.on")?.focus({ preventScroll: true });
  };
  const closeGunsmith = () => {
    if (!smithing) return;
    smithing = false;
    root.classList.remove("smithing");
    jump.hidden = false;
    grid.hidden = false;
    smith.hidden = true;
    fill(getWeapon(shown));
    grid.querySelector(`.char-tile[data-weapon="${shown}"]`)?.focus({ preventScroll: true });
  };
  root.insertBefore(smith, info);
  if (host.gunsmith) openGunsmith();
  const smithMove = (dx, dy) => {
    if (dx) {
      const cards = [...smith.querySelectorAll(".gunsmith-slot:not([disabled])")];
      const i2 = cards.findIndex((c) => c.classList.contains("on"));
      cards[(i2 + dx + cards.length) % cards.length]?.click();
      return true;
    }
    const items = [...smith.querySelectorAll(".gunsmith-choice")];
    if (!items.length) return true;
    const f = document.activeElement;
    const i = f ? items.indexOf(f) : -1;
    items[i < 0 ? 0 : Math.max(0, Math.min(items.length - 1, i + dy))].focus({ preventScroll: true });
    return true;
  };
  const tryIt = () => {
    const id = shown;
    if (host.lock?.(id)) return;
    page.leave();
    host.play(id);
  };
  const page = {
    leave() {
      if (gone) return;
      gone = true;
      clearTimeout(prefetchTimer);
      scene.onBeforeRenderObservable.remove(turn);
      free(onShow);
      onShow = null;
      menu.hideHero = false;
    },
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if (smithing) {
        if (e.key === "Escape" || e.key === "Backspace") return e.preventDefault(), closeGunsmith(), true;
        if (e.key.startsWith("Arrow")) return e.preventDefault(), smithMove(e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0);
        if (e.key === "," || e.key === ".") return yawSpeed = e.key === "." ? 5.2 : -5.2, true;
        return false;
      }
      if (e.key === "g" || e.key === "G") {
        if (!(e.target instanceof HTMLInputElement)) return openGunsmith(), true;
        return false;
      }
      if (e.key.startsWith("Arrow") && gridMove(e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0)) return e.preventDefault(), true;
      if (isMenuKey("menuPrev", e.code) || isMenuKey("menuNext", e.code)) return step(isMenuKey("menuNext", e.code) ? 1 : -1), true;
      if (e.key === "," || e.key === ".") return yawSpeed = e.key === "." ? 5.2 : -5.2, true;
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLSelectElement)) return e.preventDefault(), tryIt(), true;
      return false;
    },
    pad(b) {
      if (smithing) {
        if (b === PAD.b) return closeGunsmith(), true;
        if (b === PAD.lb || b === PAD.rb) return smithMove(b === PAD.rb ? 1 : -1, 0);
        if (b === PAD.up || b === PAD.down || b === PAD.left || b === PAD.right) return smithMove(b === PAD.right ? 1 : b === PAD.left ? -1 : 0, b === PAD.down ? 1 : b === PAD.up ? -1 : 0);
        return false;
      }
      if (b === PAD.lb || b === PAD.rb) return step(b === PAD.rb ? 1 : -1), true;
      if (b === PAD.up || b === PAD.down || b === PAD.left || b === PAD.right) return gridMove(b === PAD.right ? 1 : b === PAD.left ? -1 : 0, b === PAD.down ? 1 : b === PAD.up ? -1 : 0);
      if (b === PAD.y) {
        grid.querySelector(`.char-tile[data-weapon="${shown}"] .char-fav`)?.click();
        return true;
      }
      if (b === PAD.x) return document.getElementById("armory-sound")?.click(), true;
      return false;
    },
    cycle: step,
    tryIt
  };
  return page;
}
function attachmentHint(weapon) {
  const on = Object.values(attachmentsOn(weapon, myOptics()));
  if (!on.length) return "Pick one per slot: kept for your loadout, seen by everyone on your gun.";
  return on.map((k) => `${k.name}: ${attachmentEffect(k.mods)}`).join(" · ");
}
export {
  mountArmory
};
