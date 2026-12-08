import { a as armoryStats, b as armoryRole, c as armorySections, l as loadArmoryFavs } from "./armoryData-CKj3hEsF.js";
import { bt as glyphs, bu as weaponIcon, bv as PAD } from "./index-BeUfPjlg.js";
import "./zulu_shield-BnmU57iT.js";
import "./attachments-CZjijV6L.js";
import "./wheelCategories-3LbaWVGd.js";
import "./weaponTable-4Tb3UNEu.js";
import "./weaponCompare-BUSUqvxs.js";
import "./gunplay-CPIZUfN3.js";
import "./kitProps-Dq_L4wNd.js";
import "./fireModes-DBwCtvWe.js";
import "./babylon-ovio-Tqh.js";
import "./vendor-BdnktCrm.js";
const el = (tag, props = {}, ...children) => {
  const e = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) e.className = cls;
  Object.assign(e, rest);
  e.append(...children);
  return e;
};
function keyStats(d) {
  const stats = armoryStats(d);
  const dmg = stats.find((s) => s.key === "damage" && s.text !== "0");
  const rate = stats.find((s) => s.key === "rate");
  const range = stats.find((s) => s.key === "range");
  const second = dmg ? rate ?? range : range;
  const first = dmg ? `${dmg.text} dmg` : rate ? `${rate.text} rpm` : "";
  return [first, second ? second.key === "rate" ? `${second.text} rpm` : second.text : ""].filter(Boolean).join(" · ");
}
function pickerOrder(favs = loadArmoryFavs()) {
  const sections = armorySections();
  const all = sections.flatMap((s) => s.weapons);
  const fav = favs.map((id) => all.find((d) => d.id === id)).filter((d) => !!d);
  return [...fav.length ? [{ id: "favs", label: "★ Favourites", weapons: fav }] : [], ...sections];
}
function stepWeapon(id, dir) {
  const all = armorySections().flatMap((s) => s.weapons.map((d) => d.id));
  const i = id ? all.indexOf(id) : -1;
  return all[(i < 0 ? dir > 0 ? 0 : all.length - 1 : i + dir + all.length) % all.length];
}
class RangePicker {
  constructor(parent, host) {
    this.host = host;
    this.root = el("div", { id: "range-picker", class: "range-picker", hidden: true });
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "Weapons");
    const close = el("button", { type: "button", class: "rp-close", id: "rp-close", textContent: "✕", title: "Close (Esc)" });
    close.setAttribute("aria-label", "Close");
    close.addEventListener("click", () => this.close(false));
    this.search = el("input", { type: "search", id: "rp-search", class: "rp-search", placeholder: "Search…", maxLength: 30, autocomplete: "off" });
    this.search.setAttribute("aria-label", "Search weapons");
    this.search.addEventListener("input", () => this.filter());
    const prev = el("button", { type: "button", class: "rp-step", title: "Previous weapon, now (Q, LB; in play: [)" }, ...glyphs("Q", "LB"), el("span", { textContent: "◀" }));
    const next = el("button", { type: "button", class: "rp-step", title: "Next weapon, now (E, RB; in play: ])" }, el("span", { textContent: "▶" }), ...glyphs("E", "RB"));
    prev.setAttribute("aria-label", "Previous weapon");
    next.setAttribute("aria-label", "Next weapon");
    prev.addEventListener("click", () => this.step(-1));
    next.addEventListener("click", () => this.step(1));
    const head = el("div", { class: "rp-head" }, el("b", { textContent: "Weapons" }), prev, next, this.search, close);
    this.chips = el("div", { class: "rp-chips" });
    this.grid = el("div", { class: "rp-grid", id: "rp-grid" });
    this.detail = el("div", { class: "rp-detail", id: "rp-detail" });
    const foot = el("small", { class: "rp-foot", textContent: "Click or Enter: in your hands (each life) · Esc closes · P opens · [ ] the previous or next in play" });
    this.root.append(head, this.chips, this.grid, this.detail, foot);
    this.build();
    for (const ev of ["pointerdown", "mousedown", "touchstart", "wheel"]) this.root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    parent.append(this.root);
  }
  host;
  root;
  grid;
  detail;
  search;
  chips;
  openNow = false;
  get isOpen() {
    return this.openNow;
  }
  build() {
    const held = this.host.held();
    for (const s of pickerOrder()) {
      const chip = el("button", { type: "button", class: "rp-chip", textContent: s.label });
      chip.dataset.section = s.id;
      chip.addEventListener("click", () => this.jump(s.id));
      this.chips.append(chip);
      const tiles = s.weapons.map((d) => {
        const icon = weaponIcon(d.id, "rp-icon");
        const t = el("button", { type: "button", class: `rp-tile${d.id === held ? " on" : ""}`, title: d.displayName }, ...icon ? [icon] : [], el("span", { class: "rp-name", textContent: d.displayName }), el("small", { textContent: keyStats(d) }));
        t.dataset.weapon = d.id;
        t.addEventListener("click", () => this.choose(d.id, true));
        t.addEventListener("focus", () => this.show(d));
        t.addEventListener("pointerenter", () => this.show(d));
        return t;
      });
      const sec = el("section", { class: "rp-sec" }, el("h4", { textContent: s.label }), el("div", { class: "rp-tiles" }, ...tiles));
      sec.dataset.section = s.id;
      this.grid.append(sec);
    }
  }
  /** The weapon in focus: its name, role and every bar. */
  show(d) {
    const bars = armoryStats(d).map((s) => {
      const bar = el("span", { class: "rp-bar" }, el("i"));
      bar.firstChild.style.width = `${Math.round(Math.max(0.02, s.share) * 100)}%`;
      return el("div", { class: "rp-stat", title: s.help }, el("span", { textContent: s.label }), bar, el("b", { textContent: s.text }));
    });
    this.detail.replaceChildren(el("h3", { textContent: d.displayName }), el("p", { textContent: armoryRole(d) }), el("div", { class: "rp-stats" }, ...bars));
    this.detail.dataset.weapon = d.id;
  }
  filter() {
    const q = this.search.value.trim().toLowerCase();
    for (const sec of this.grid.querySelectorAll(".rp-sec")) {
      let n = 0;
      for (const t of sec.querySelectorAll(".rp-tile")) {
        t.hidden = !!q && !t.title.toLowerCase().includes(q);
        if (!t.hidden) n++;
      }
      sec.hidden = n === 0;
      this.chips.querySelector(`.rp-chip[data-section="${sec.dataset.section}"]`)?.toggleAttribute("hidden", sec.hidden);
    }
  }
  jump(id) {
    const sec = this.grid.querySelector(`.rp-sec[data-section="${id}"]`);
    if (!sec) return;
    this.grid.scrollTop = sec.offsetTop - this.grid.offsetTop;
    sec.querySelector(".rp-tile:not([hidden])")?.focus({ preventScroll: true });
  }
  tiles() {
    return [...this.grid.querySelectorAll(".rp-tile")].filter((t) => !t.hidden && !t.closest("[hidden]"));
  }
  /** Put `id` in your hands; `close` too (a click, Enter, A). */
  choose(id, close) {
    this.host.pick(id);
    this.mark(id);
    if (close) this.close(true);
  }
  mark(id) {
    for (const t of this.grid.querySelectorAll(".rp-tile")) t.classList.toggle("on", t.dataset.weapon === id);
  }
  /** The previous or next weapon in hand now (the picker stays as it is). */
  step(dir) {
    const id = stepWeapon(this.host.held(), dir);
    this.host.pick(id);
    this.mark(id);
    if (this.openNow) {
      const t = this.grid.querySelector(`.rp-sec:not([data-section="favs"]) .rp-tile[data-weapon="${id}"]`);
      t?.focus({ preventScroll: true });
      t?.scrollIntoView({ block: "nearest" });
    }
    return id;
  }
  open() {
    if (this.openNow) return;
    this.openNow = true;
    this.root.hidden = false;
    const held = this.host.held();
    if (held) this.mark(held);
    const t = held && this.grid.querySelector(`.rp-sec:not([data-section="favs"]) .rp-tile[data-weapon="${held}"]`) || this.tiles()[0];
    if (t) {
      t.focus({ preventScroll: true });
      t.scrollIntoView({ block: "center" });
    }
  }
  close(picked) {
    if (!this.openNow) return;
    this.openNow = false;
    this.root.hidden = true;
    document.activeElement?.blur?.();
    this.host.closed(picked);
  }
  /** A key while open: true when it took it (Esc is the session's: it calls close). */
  key(e) {
    const typing = e.target === this.search;
    if (e.code === "KeyQ" && !typing) return this.step(-1), true;
    if (e.code === "KeyE" && !typing) return this.step(1), true;
    if (e.code === "KeyP" && !typing) return this.close(false), true;
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
    if (dir && !(typing && dir[0])) return this.move(dir[0], dir[1]), true;
    if (e.code === "Enter" && typing) {
      const t = this.tiles()[0];
      if (t) this.choose(t.dataset.weapon, true);
      return true;
    }
    if (!typing && e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      this.search.focus();
      return false;
    }
    return false;
  }
  /** A controller button while open: true when it took it. */
  pad(button) {
    if (button === PAD.b || button === 8) return this.close(false), true;
    if (button === PAD.lb) return this.step(-1), true;
    if (button === PAD.rb) return this.step(1), true;
    if (button === PAD.a) {
      const f = document.activeElement;
      if (f?.dataset.weapon && this.root.contains(f)) this.choose(f.dataset.weapon, true);
      return true;
    }
    const dir = { [PAD.left]: [-1, 0], [PAD.right]: [1, 0], [PAD.up]: [0, -1], [PAD.down]: [0, 1] }[button];
    if (dir) return this.move(dir[0], dir[1]), true;
    return false;
  }
  /** Arrow keys and the d-pad over the tiles (the Armory's grid move). */
  move(dx, dy) {
    const tiles = this.tiles();
    const f = document.activeElement;
    const from = f && tiles.includes(f) ? f : null;
    let to;
    if (!from) to = this.grid.querySelector(".rp-tile.on:not([hidden])") ?? tiles[0];
    else if (dx) to = tiles[tiles.indexOf(from) + dx];
    else {
      const r = from.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const rows = tiles.map((t) => ({ t, r: t.getBoundingClientRect() })).filter(({ r: o }) => dy > 0 ? o.top >= r.bottom - 2 : o.bottom <= r.top + 2);
      if (rows.length) {
        const top = dy > 0 ? Math.min(...rows.map((o) => o.r.top)) : Math.max(...rows.map((o) => o.r.top));
        to = rows.filter((o) => Math.abs(o.r.top - top) < 2).sort((a, b) => Math.abs(a.r.left + a.r.width / 2 - cx) - Math.abs(b.r.left + b.r.width / 2 - cx))[0]?.t;
      }
    }
    if (!to) return;
    to.focus({ preventScroll: true });
    to.scrollIntoView({ block: "nearest" });
  }
  dispose() {
    this.root.remove();
  }
}
export {
  RangePicker,
  pickerOrder,
  stepWeapon
};
