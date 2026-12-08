import { bo as loadGraphicsQuality, bp as hubApi, bq as crashContext } from "./index-ooCRoUEi.js";
import "./babylon-ovio-Tqh.js";
import "./vendor-BdnktCrm.js";
const CRASH_REPORT_MAX_BYTES = 8192;
const CRASH_MESSAGE_MAX = 300;
const CRASH_STACK_MAX = 4e3;
function scrubCrashText(text, privateWords = []) {
  let s = String(text);
  for (const w of privateWords) if (w && w.trim().length >= 2) s = s.split(w).join("[name]");
  return s.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (m) => /\.(?:[cm]?js|tsx?|jsx|wasm|html?)$/i.test(m) ? m : "[email]").replace(/\b(?:chrome|moz|safari|safari-web)-extension:\/\/[^\s)'"]*/gi, "[extension]").replace(/\b(?:blob:)?[a-z][a-z0-9+.-]*:\/\/[^\s)'"]*/gi, (u) => fileOf(u)).replace(/\bdata:[^\s)'"]{0,40}[^\s)'"]*/gi, "[data]").replace(/(?<![\w.])(?:[A-Za-z]:\\|\\\\|~?\/)(?:[^\s)'"\\/:]+[\\/])+([^\s)'"\\/:]+(?::\d+){0,2})/g, "$1").replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[id]").replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]").replace(/\b(?:[0-9a-f]{1,4}:){3,7}[0-9a-f]{1,4}\b/gi, "[ip]").replace(/\b[A-Za-z0-9_-]{32,}(?:\.[A-Za-z0-9_-]{8,}){0,2}\b/g, "[token]");
}
function fileOf(url) {
  const m = /^(.*?)((?::\d+){1,2})?$/.exec(url);
  const path = m[1].replace(/[?#].*$/, "");
  const name = path.replace(/\/+$/, "").split("/").pop() ?? "";
  const host = /^[a-z][a-z0-9+.-]*:\/\/[^/]*$/i.test(path) || !name ? "[site]" : name;
  return host + (m[2] ?? "");
}
function coarseAgent(ua, maxTouchPoints = 0) {
  const os = /CrOS/.test(ua) ? "ChromeOS" : /Android/.test(ua) ? "Android" : /iPad/.test(ua) || /Macintosh/.test(ua) && maxTouchPoints > 1 ? "iPadOS" : /iPhone|iPod/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "other";
  const pick = [
    [/Edg(?:e|A|iOS)?\/(\d+)/, "Edge"],
    [/OPR\/(\d+)/, "Opera"],
    [/SamsungBrowser\/(\d+)/, "Samsung"],
    [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
    [/(?:Chrome|CriOS|HeadlessChrome)\/(\d+)/, "Chrome"],
    [/Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari/, "Safari"]
  ];
  for (const [re, name] of pick) {
    const m = re.exec(ua);
    if (m) return { browser: `${name} ${m[1]}`, os };
  }
  return { browser: "other", os };
}
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, "0");
}
function crashSignature(kind, message, stack) {
  const msg = message.replace(/\d+/g, "#").slice(0, 200);
  const frames = stack.split("\n").filter((l) => /:\d+/.test(l)).slice(0, 3).map((l) => l.replace(/:\d+(?::\d+)?/g, "").replace(/-[A-Za-z0-9_-]{6,}\.js/g, ".js").trim());
  return hash(`${kind}|${msg}|${frames.join("|")}`);
}
const bytes = (s) => new TextEncoder().encode(s).length;
function fitCrashReport(r) {
  let out = { ...r, message: r.message.slice(0, CRASH_MESSAGE_MAX), stack: r.stack.slice(0, CRASH_STACK_MAX) };
  while (bytes(JSON.stringify(out)) > CRASH_REPORT_MAX_BYTES) {
    if (out.stack.length > 0) out = { ...out, stack: out.stack.slice(0, Math.floor(out.stack.length * 0.75)) };
    else if (out.message.length > 20) out = { ...out, message: out.message.slice(0, Math.floor(out.message.length * 0.75)) };
    else break;
  }
  return out;
}
const offered = /* @__PURE__ */ new Set();
let open = false;
const MAX_OFFERS = 3;
function sentText(reply) {
  const id = reply?.id;
  return typeof id === "string" && /^[0-9a-f]{8}$/.test(id) ? `Sent. Thank you. Its code is #${id}, if you tell us about it.` : "Sent. Thank you.";
}
function buildReport(b, now = /* @__PURE__ */ new Date(), ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints ?? 0) {
  const front = globalThis.__front;
  const words = [front?.name ?? "", front?.displayName ?? ""];
  try {
    for (const k of ["cs.name", "cs.clan"]) words.push(localStorage.getItem(k) ?? "");
  } catch {
  }
  const game = crashContext.screen === "game";
  const message = scrubCrashText(b.message, words);
  const stack = scrubCrashText(b.stack, words);
  let quality = null;
  try {
    quality = loadGraphicsQuality();
  } catch {
  }
  return fitCrashReport({
    v: 1,
    kind: b.kind,
    sig: crashSignature(b.kind, message, stack),
    message,
    stack,
    version: "0.10.0",
    sha: /^[\w.-]{0,40}$/.test("3d715f2eb") ? "3d715f2eb" : "",
    map: game ? crashContext.map : null,
    mode: game ? crashContext.mode : null,
    screen: crashContext.screen,
    quality,
    // (An iPad's Safari says Macintosh: its touch points make it iPadOS.)
    ...coarseAgent(ua, touchPoints),
    at: `${now.toISOString().slice(0, 16)}Z`
  });
}
function closed() {
  open = false;
}
function takeOffer(sig) {
  if (open || offered.has(sig) || offered.size >= MAX_OFFERS) return false;
  offered.add(sig);
  return open = true;
}
function breakOf(kind, what, origin = location.origin) {
  if (kind === "webgl") return { kind, message: `WebGL context lost and not restored after ${String(what)} s`, stack: "" };
  if (kind === "freeze") return { kind, message: `The game stopped drawing for ${String(what)} s`, stack: "" };
  let err = what;
  if (kind === "error" && what && typeof what === "object" && "filename" in what) {
    const e = what;
    if (e.filename && !e.filename.startsWith(origin)) return null;
    err = e.error ?? e.message;
  }
  const o = err;
  const message = err instanceof Error ? `${err.name}: ${err.message}` : typeof o?.message === "string" ? o.message : String(err);
  if (/ResizeObserver loop|^Script error\.?$/.test(message) || ["AbortError", "NotAllowedError", "TimeoutError"].includes(String(o?.name))) return null;
  return { kind, message, stack: typeof o?.stack === "string" ? o.stack : "" };
}
function offerBreak(kind, what) {
  const b = breakOf(kind, what);
  if (b) offerReport(b);
}
function offerReport(b) {
  const url = hubApi("reports");
  if (!url) return;
  const report = buildReport(b);
  if (!takeOffer(report.sig)) return;
  if (!document.getElementById("crash-style")) {
    const style = document.createElement("style");
    style.id = "crash-style";
    style.textContent = `#crash-panel{position:fixed;right:16px;bottom:64px;z-index:2147483000;width:min(360px,calc(100vw - 32px));box-sizing:border-box;padding:14px 16px;border-radius:10px;background:#1e2838;color:#e6f0ff;border:1px solid rgba(142,162,192,.35);box-shadow:0 6px 24px rgba(0,0,0,.45);font:14px/1.4 Barlow,system-ui,sans-serif}
#crash-panel h4{margin:0 0 4px;font:600 16px/1.3 'Chakra Petch',system-ui,sans-serif}
#crash-panel p{margin:0 0 10px;color:#b8c6dc}
#crash-panel details{margin:0 0 10px;color:#8ea2c0}
#crash-panel pre{max-height:140px;overflow:auto;margin:6px 0 0;padding:6px;background:#121827;border-radius:6px;font:11px/1.35 ui-monospace,monospace;white-space:pre-wrap;word-break:break-word}
#crash-panel .row{display:flex;gap:8px;justify-content:flex-end}
#crash-panel button{font:600 14px Barlow,system-ui,sans-serif;padding:7px 14px;border-radius:6px;border:1px solid rgba(142,162,192,.35);background:#2a3a55;color:#e6f0ff;cursor:pointer}
#crash-panel button.send{background:#2f4a78;border-color:#4f6bff}
#crash-panel button:disabled{opacity:.6;cursor:default}`;
    document.head.append(style);
  }
  const panel = document.createElement("div");
  panel.id = "crash-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-labelledby", "crash-title");
  const title = document.createElement("h4");
  title.id = "crash-title";
  title.textContent = "Something went wrong";
  const text = document.createElement("p");
  text.textContent = "The game hit an error. Sending a report helps us fix it: the error, the game version, the map and your browser type. Nothing about you.";
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "What is sent";
  const pre = document.createElement("pre");
  pre.textContent = JSON.stringify(report, null, 1);
  details.append(summary, pre);
  const send = document.createElement("button");
  send.type = "button";
  send.className = "send";
  send.textContent = "Send report";
  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.textContent = "Dismiss";
  const row = document.createElement("div");
  row.className = "row";
  row.append(dismiss, send);
  panel.append(title, text, details, row);
  const close = () => {
    panel.remove();
    closed();
  };
  dismiss.addEventListener("click", close);
  send.addEventListener("click", () => {
    send.disabled = true;
    send.textContent = "Sending…";
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(report), signal: AbortSignal.timeout(1e4) }).then((r) => r.ok ? r.json().then(sentText, () => sentText(null)) : r.status === 429 || r.status === 503 ? "The hub is busy: not sent." : "The hub refused it: not sent.").catch(() => "No answer from the hub: not sent.").then((said) => {
      text.textContent = said;
      details.remove();
      send.remove();
      dismiss.textContent = "Close";
      window.setTimeout(close, 6e3);
    });
  });
  document.body.append(panel);
}
export {
  breakOf,
  buildReport,
  closed,
  offerBreak,
  offerReport,
  sentText,
  takeOffer
};
