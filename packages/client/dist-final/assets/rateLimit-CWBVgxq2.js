class TokenBucket {
  constructor(rate, burst, now = Date.now) {
    this.rate = rate;
    this.burst = burst;
    this.now = now;
    this.tokens = burst;
    this.at = now();
  }
  rate;
  burst;
  now;
  tokens;
  at;
  /** Spend `n` tokens if there are enough. */
  take(n = 1) {
    const t = this.now();
    this.tokens = Math.min(this.burst, this.tokens + (t - this.at) / 1e3 * this.rate);
    this.at = t;
    if (this.tokens < n) return false;
    this.tokens -= n;
    return true;
  }
}
const MESSAGE_RATE = { perSecond: 100, burst: 200, dropsToKick: 250, windowMs: 5e3 };
class MessageGuard {
  constructor(opts = MESSAGE_RATE, now = Date.now) {
    this.opts = opts;
    this.now = now;
    this.bucket = new TokenBucket(opts.perSecond, opts.burst, now);
  }
  opts;
  now;
  bucket;
  drops = [];
  kicked = false;
  /** Whether to handle a message that just arrived, drop it, or close the connection. */
  check() {
    if (this.kicked) return "kick";
    if (this.bucket.take()) return "ok";
    const t = this.now();
    this.drops.push(t);
    if (this.drops.length > this.opts.dropsToKick) this.drops = this.drops.filter((d) => d > t - this.opts.windowMs);
    if (this.drops.length >= this.opts.dropsToKick) {
      this.kicked = true;
      return "kick";
    }
    return "drop";
  }
}
class KeyedLimiter {
  constructor(opts, now = Date.now) {
    this.now = now;
    this.rate = opts.perMinute / 60;
    this.burst = opts.burst ?? opts.perMinute;
    this.maxKeys = opts.maxKeys ?? 2e4;
  }
  now;
  buckets = /* @__PURE__ */ new Map();
  rate;
  burst;
  maxKeys;
  allow(key, cost = 1) {
    let b = this.buckets.get(key);
    if (b) this.buckets.delete(key);
    else {
      b = new TokenBucket(this.rate, this.burst, this.now);
      if (this.buckets.size >= this.maxKeys) this.buckets.delete(this.buckets.keys().next().value);
    }
    this.buckets.set(key, b);
    return b.take(cost);
  }
  get size() {
    return this.buckets.size;
  }
}
export {
  KeyedLimiter as K,
  MessageGuard as M,
  TokenBucket as T
};
