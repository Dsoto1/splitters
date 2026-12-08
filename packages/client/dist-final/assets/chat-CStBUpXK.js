import { T as TokenBucket } from "./rateLimit-CWBVgxq2.js";
import { b9 as plainName } from "./index-ooCRoUEi.js";
import "./babylon-ovio-Tqh.js";
import "./vendor-BdnktCrm.js";
const CHAT_WORDS_ROT13 = [
  ["shpx", "sub"],
  ["fuvg", "sub"],
  ["phag", "pre"],
  ["avttre", "pre"],
  ["avttn", "pre"],
  ["snttbg", "sub"],
  ["zbgures", "sub"],
  ["ovgpu", "pre"],
  ["onfgneq", "pre"],
  ["nffubyr", "sub"],
  ["qvpxurnq", "sub"],
  ["qvpx", "word"],
  ["pbpx", "word"],
  ["chffl", "word"],
  ["juber", "pre"],
  ["fyhg", "pre"],
  ["jnaxre", "pre"],
  ["gjng", "word"],
  ["cevpx", "word"],
  ["obyybpxf", "word"],
  ["snt", "word"],
  ["ergneq", "pre"],
  ["fcvp", "word"],
  ["puvax", "word"],
  ["xvxr", "word"],
  ["genaal", "word"],
  ["qlxr", "word"],
  ["pbba", "word"],
  ["tbbx", "word"],
  ["jrgonpx", "pre"],
  ["cnxv", "word"],
  ["xlf", "word"],
  ["encvfg", "pre"]
];
const CHAT_PHRASES_ROT13 = ["xvyy lbhefrys", "xvyy hefrys", "xvyy lbhe frys", "tb qvr"];
const rot13 = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 97 + 13) % 26 + 97));
const CHAT_MAX_CHARS = 120;
const CHAT_RATE = { perSecond: 0.5, burst: 4 };
const CHAT_REPEAT_MS = 1e4;
const CHAT_SYSTEM = -1;
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g;
function cleanChatText(raw) {
  const one = raw.replace(INVISIBLE, " ").replace(/\s+/g, " ").trim();
  return Array.from(one).slice(0, CHAT_MAX_CHARS).join("").trim();
}
const LEET = { "0": "o", "1": "i", "!": "i", "|": "i", "3": "e", "4": "a", "@": "a", "5": "s", $: "s", "7": "t", "+": "t", "8": "b", "9": "g" };
function plainWord(token) {
  return token.replace(/^[^\p{L}\p{N}@$]+|[^\p{L}\p{N}]+$/gu, "").normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "").replace(/[0-9!|@$+]/g, (c) => LEET[c] ?? "").replace(/[^a-z]/g, "");
}
const stretch = (w) => [...w].map((c) => `${c}+`).join("");
const ENDINGS = "(?:s|es|ed|er|ers|ing)?";
let words = null;
let phrases = null;
function lists() {
  words ??= CHAT_WORDS_ROT13.map(([w, kind]) => {
    const body = stretch(rot13(w));
    return new RegExp(kind === "sub" ? body : kind === "pre" ? `^${body}` : `^${body}${ENDINGS}$`);
  });
  phrases ??= CHAT_PHRASES_ROT13.map((p) => rot13(p).split(" ").map((w) => new RegExp(`^${stretch(w)}$`)));
  return { words, phrases };
}
function filteredWord(token) {
  const p = plainWord(token);
  return !!p && lists().words.some((r) => r.test(p));
}
function filterChat(text) {
  const parts = text.split(/(\s+)/);
  const at = parts.map((_, i) => i).filter((i) => i % 2 === 0 && parts[i]);
  const mask = /* @__PURE__ */ new Set();
  for (const i of at) if (filteredWord(parts[i])) mask.add(i);
  const plain = at.map((i) => plainWord(parts[i]));
  for (const ph of lists().phrases) {
    for (let k = 0; k + ph.length <= at.length; k++) if (ph.every((r, j) => r.test(plain[k + j]))) for (let j = 0; j < ph.length; j++) mask.add(at[k + j]);
  }
  if (!mask.size) return text;
  return parts.map((s, i) => mask.has(i) ? "*".repeat(Array.from(s).length) : s).join("");
}
function nameFiltered(name) {
  const clean = cleanChatText(name);
  if (!clean) return false;
  const parts = clean.split(/[\s_.\-[\]()]+/).filter(Boolean);
  if (parts.some(filteredWord) || filterChat(parts.join(" ")) !== parts.join(" ")) return true;
  return parts.length > 1 && filteredWord(parts.join(""));
}
function joinName(name) {
  const clean = plainName(name);
  const tagged = /^\[([^\]]*)\]\s*(.+)$/.exec(clean);
  if (!tagged) return clean && !nameFiltered(clean) ? clean : "Player";
  const tag = nameFiltered(tagged[1]) ? "" : tagged[1];
  const own = nameFiltered(tagged[2]) ? "Player" : tagged[2];
  return tag ? `[${tag}] ${own}` : own;
}
class ChatRelay {
  constructor(now = Date.now, rate = CHAT_RATE) {
    this.now = now;
    this.rate = rate;
  }
  now;
  rate;
  by = /* @__PURE__ */ new Map();
  say(slot, raw) {
    const text = cleanChatText(raw);
    if (!text) return { ok: false, why: "" };
    let s = this.by.get(slot);
    if (!s) this.by.set(slot, s = { bucket: new TokenBucket(this.rate.perSecond, this.rate.burst, this.now), last: "", lastAt: -Infinity });
    const t = this.now();
    const key = text.toLowerCase();
    if (key === s.last && t - s.lastAt < CHAT_REPEAT_MS) return { ok: false, why: "You just said that" };
    if (!s.bucket.take()) return { ok: false, why: "Slow down: wait a moment before you chat again" };
    s.last = key;
    s.lastAt = t;
    return { ok: true, text: filterChat(text) };
  }
  /** The slot left (or changed hands): its limits start afresh for whoever has it next. */
  forget(slot) {
    this.by.delete(slot);
  }
}
function chatHears(toTeam, from, listener) {
  return !toTeam || !from || listener === from;
}
export {
  CHAT_MAX_CHARS,
  CHAT_RATE,
  CHAT_REPEAT_MS,
  CHAT_SYSTEM,
  ChatRelay,
  chatHears,
  cleanChatText,
  filterChat,
  filteredWord,
  joinName,
  nameFiltered,
  plainWord
};
