const RANK = { now: 0, soon: 1, later: 2 };
class FileFetcher {
  entries = /* @__PURE__ */ new Map();
  max;
  keepBytes;
  doFetch;
  finished = 0;
  constructor(opts = {}) {
    this.max = opts.max ?? 2;
    this.keepBytes = opts.keepBytes ?? 24 << 20;
    this.doFetch = opts.fetch ?? ((...a) => fetch(...a));
  }
  /** The file's bytes, fetching it (or raising its priority) as needed. */
  get(url, priority) {
    let e = this.entries.get(url);
    if (!e) {
      let resolve;
      let reject;
      const bytes = new Promise((res, rej) => (resolve = res, reject = rej));
      bytes.catch(() => void 0);
      e = { url, priority, state: "queued", loaded: 0, total: 0, bytes, resolve, reject, abort: null, size: 0, doneAt: 0 };
      this.entries.set(url, e);
    } else if (RANK[priority] < RANK[e.priority]) e.priority = priority;
    this.pump();
    return e.bytes;
  }
  /** Prefetch these (at `priority`) and drop the prefetches not among them or `keep` (a click's files always stay). */
  want(urls, priority, keep = []) {
    const named = /* @__PURE__ */ new Set([...urls, ...keep]);
    for (const e of [...this.entries.values()]) {
      if (named.has(e.url) || e.priority === "now" || e.state === "done") continue;
      if (e.state === "queued" || e.priority === "later") this.drop(e);
    }
    for (const u of urls) this.get(u, priority);
  }
  /** The bytes, once fetched, handed over and forgotten here; null when the file isn't fetched yet. */
  take(url) {
    const e = this.entries.get(url);
    if (!e) return null;
    if (e.state === "done") this.entries.delete(url);
    else e.bytes.then(() => this.entries.get(url) === e && this.entries.delete(url), () => void 0);
    return e.bytes;
  }
  /** Bytes in and expected, over these files (a file not known here counts as in: a loader has it). */
  progress(urls) {
    let loaded = 0;
    let total = 0;
    for (const u of urls) {
      const e = this.entries.get(u);
      if (!e) continue;
      total += Math.max(e.total, e.loaded);
      loaded += e.loaded;
    }
    return { loaded, total };
  }
  /** Whether this file is fetched or on its way. */
  has(url) {
    return this.entries.has(url);
  }
  drop(e) {
    this.entries.delete(e.url);
    e.abort?.abort();
    e.reject(new Error("prefetch dropped"));
  }
  /**
   * Start what may start: a click's files at once; the hovered tile's once no click is downloading; neighbours only
   * when nothing more urgent is waiting or running (a shared connection gives each download a share, so a neighbour
   * running beside the pick would slow the pick). At most `max` prefetches run.
   */
  pump() {
    const all = [...this.entries.values()];
    if (all.some((e) => e.state !== "done" && e.priority === "now")) {
      for (const e of all) if (e.state === "running" && e.priority === "later") this.drop(e);
    }
    const live = [...this.entries.values()];
    const queued = live.filter((e) => e.state === "queued").sort((a, b) => RANK[a.priority] - RANK[b.priority]);
    let running = live.filter((e) => e.state === "running" && e.priority !== "now").length;
    const urgent = (rank) => live.some((e) => e.state !== "done" && RANK[e.priority] < rank);
    for (const e of queued) {
      if (e.priority !== "now") {
        if (running >= this.max || urgent(RANK[e.priority])) continue;
        running++;
      }
      this.start(e);
    }
  }
  start(e) {
    e.state = "running";
    e.abort = typeof AbortController === "function" ? new AbortController() : null;
    const init = { signal: e.abort?.signal, priority: e.priority === "later" ? "low" : "high" };
    void this.read(e, init).then(
      (buf) => {
        e.state = "done";
        e.size = buf.byteLength;
        e.doneAt = ++this.finished;
        e.abort = null;
        e.resolve(buf);
        this.trim();
        this.pump();
      },
      (err) => {
        if (this.entries.get(e.url) === e) this.entries.delete(e.url);
        e.reject(err);
        this.pump();
      }
    );
  }
  async read(e, init) {
    const res = await this.doFetch(e.url, init);
    if (!res.ok) throw new Error(`${res.status} ${e.url}`);
    e.total = Number(res.headers.get("content-length")) || 0;
    if (!res.body) {
      const buf = await res.arrayBuffer();
      e.loaded = e.total = buf.byteLength;
      return buf;
    }
    const reader = res.body.getReader();
    const chunks = [];
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      e.loaded += value.byteLength;
    }
    const out = new Uint8Array(e.loaded);
    let at = 0;
    for (const c of chunks) {
      out.set(c, at);
      at += c.byteLength;
    }
    e.total = e.loaded;
    return out.buffer;
  }
  /** Fetched-but-untaken files past the byte budget go, oldest first. */
  trim() {
    const done = [...this.entries.values()].filter((e) => e.state === "done").sort((a, b) => a.doneAt - b.doneAt);
    let bytes = done.reduce((n, e) => n + e.size, 0);
    for (const e of done) {
      if (bytes <= this.keepBytes) break;
      if (e.priority === "now") continue;
      this.entries.delete(e.url);
      bytes -= e.size;
    }
  }
}
export {
  FileFetcher
};
