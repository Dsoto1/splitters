import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoadOrder } from '../src/content/loadOrder.ts';

/** A download that finishes when told. */
function download(log: string[], name: string) {
  let finish!: () => void;
  const done = new Promise<string>((r) => (finish = () => r(name)));
  return {
    start: () => {
      log.push(name);
      return done;
    },
    finish,
  };
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

describe('LoadOrder: characters first while a match loads', () => {
  let now = 0;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    now = 0;
  });
  afterEach(() => vi.useRealTimers());

  it('starts everything at once when not held', async () => {
    const order = new LoadOrder(2, () => now);
    const log: string[] = [];
    const a = download(log, 'gun1');
    const b = download(log, 'gun2');
    const c = download(log, 'gun3');
    void order.other(a.start);
    void order.other(b.start);
    void order.other(c.start);
    expect(log).toEqual(['gun1', 'gun2', 'gun3']);
  });

  it('holds other models to a share while character files load, then lets the rest go', async () => {
    const order = new LoadOrder(2, () => now);
    const log: string[] = [];
    order.hold(20000, 3000);
    const body = download(log, 'body');
    const guns = [1, 2, 3, 4, 5].map((i) => download(log, `gun${i}`));
    const got = guns.map((g) => order.other(g.start));
    const bodyP = order.first(body.start);
    expect(log).toEqual(['gun1', 'gun2', 'body']);
    // A gun finishing lets the next one in, still two at a time.
    guns[0]!.finish();
    await got[0];
    await flush();
    expect(log).toEqual(['gun1', 'gun2', 'body', 'gun3']);
    // The body in, and the roster's grace over: everything waiting starts.
    now = 3500;
    body.finish();
    await bodyP;
    await flush();
    expect(log).toEqual(['gun1', 'gun2', 'body', 'gun3', 'gun4', 'gun5']);
    for (const g of guns) g.finish();
    await expect(Promise.all(got)).resolves.toEqual(['gun1', 'gun2', 'gun3', 'gun4', 'gun5']);
  });

  it('keeps holding through the grace for looks that come in a moment later (the roster)', async () => {
    const order = new LoadOrder(1, () => now);
    const log: string[] = [];
    order.hold(20000, 3000);
    const guns = [1, 2, 3].map((i) => download(log, `gun${i}`));
    guns.forEach((g) => void order.other(g.start));
    expect(log).toEqual(['gun1']);
    // A bot's look arrives at 1 s: its body goes first; the guns still wait.
    now = 1000;
    const bot = download(log, 'bot');
    const botP = order.first(bot.start);
    expect(log).toEqual(['gun1', 'bot']);
    now = 3200;
    vi.advanceTimersByTime(2300);
    expect(log).toEqual(['gun1', 'bot']);
    bot.finish();
    await botP;
    await flush();
    expect(log).toEqual(['gun1', 'bot', 'gun2', 'gun3']);
  });

  it('never holds past its cap, and release ends it at once', async () => {
    const order = new LoadOrder(1, () => now);
    const log: string[] = [];
    order.hold(20000, 3000);
    const body = download(log, 'body');
    void order.first(body.start);
    const guns = [1, 2, 3].map((i) => download(log, `gun${i}`));
    guns.forEach((g) => void order.other(g.start));
    expect(log).toEqual(['body', 'gun1']);
    // The body is still on its way at the cap: the guns go anyway.
    now = 20001;
    vi.advanceTimersByTime(20010);
    expect(log).toEqual(['body', 'gun1', 'gun2', 'gun3']);
    const late = download(log, 'late');
    order.hold(20000);
    void order.other(late.start);
    void order.other(download(log, 'later').start);
    expect(log.slice(4)).toEqual([]);
    order.release();
    expect(log.slice(4)).toEqual(['late', 'later']);
  });

  it('a failed download frees its place', async () => {
    const order = new LoadOrder(1, () => now);
    const log: string[] = [];
    order.hold(20000);
    void order.first(() => new Promise(() => {}));
    const bad = order.other(() => (log.push('bad'), Promise.reject(new Error('404'))));
    const next = download(log, 'next');
    void order.other(next.start);
    await expect(bad).rejects.toThrow('404');
    await flush();
    expect(log).toEqual(['bad', 'next']);
  });
});

describe('LoadOrder: the map before the guns', () => {
  it('serves waiting map pieces before waiting guns, each in the order asked', async () => {
    let now = 0;
    const order = new LoadOrder(1, () => now);
    const log: string[] = [];
    order.hold(20000, 3000);
    const body = download(log, 'body');
    const bodyP = order.first(body.start);
    const gun1 = download(log, 'gun1');
    void order.other(gun1.start, 1);
    void order.other(download(log, 'gun2').start, 1);
    void order.other(download(log, 'prop1').start, 0);
    void order.other(download(log, 'gun3').start, 1);
    void order.other(download(log, 'prop2').start, 0);
    expect(log).toEqual(['body', 'gun1']);
    gun1.finish();
    await flush();
    expect(log).toEqual(['body', 'gun1', 'prop1']);
    now = 4000;
    body.finish();
    await bodyP;
    await flush();
    expect(log).toEqual(['body', 'gun1', 'prop1', 'prop2', 'gun2', 'gun3']);
  });

  it('serves the structures in view of a spawn (rank -1) before the match\'s guns and the rest of the map', async () => {
    let now = 0;
    const order = new LoadOrder(1, () => now);
    const log: string[] = [];
    order.hold(20000, 3000);
    const body = download(log, 'body');
    void order.first(body.start);
    const gun1 = download(log, 'gun1');
    void order.other(gun1.start, 0);
    void order.other(download(log, 'gun2').start, 0);
    void order.other(download(log, 'prop').start, 0);
    void order.other(download(log, 'wall').start, -1);
    void order.other(download(log, 'tower').start, -1);
    gun1.finish();
    await flush();
    expect(log).toEqual(['body', 'gun1', 'wall']);
    now = 4000;
    body.finish();
    await flush();
    expect(log).toEqual(['body', 'gun1', 'wall', 'tower', 'gun2', 'prop']);
  });
});

describe('LoadOrder: once the match has started', () => {
  it('files on their way still hold the rest; character files asked for after the start hold nothing', async () => {
    let now = 0;
    const order = new LoadOrder(1, () => now);
    const log: string[] = [];
    order.hold(90000, 3000);
    const bot = download(log, 'bot');
    const botP = order.first(bot.start);
    void order.other(download(log, 'gun1').start);
    void order.other(download(log, 'gun2').start);
    now = 30000;
    order.settle();
    // The bot's body is still coming: the guns still wait (one at a time).
    expect(log).toEqual(['bot', 'gun1']);
    // A new look mid-match: it starts, and holds nothing back once the first is in.
    const late = download(log, 'newlook');
    void order.first(late.start);
    bot.finish();
    await botP;
    await flush();
    expect(log).toEqual(['bot', 'gun1', 'newlook', 'gun2']);
    void order.other(download(log, 'gun3').start);
    expect(log).toEqual(['bot', 'gun1', 'newlook', 'gun2', 'gun3']);
  });
});

describe('LoadOrder: a character file holds the rest only while its bytes come in', () => {
  it('its parse and transcode (bytesIn called) no longer hold the guns', async () => {
    const order = new LoadOrder(1, () => 0);
    const log: string[] = [];
    order.hold(90000, 0);
    let bytesIn!: () => void;
    void order.first((b) => ((bytesIn = b), log.push('body'), new Promise(() => {})));
    void order.other(download(log, 'gun1').start);
    void order.other(download(log, 'gun2').start);
    expect(log).toEqual(['body', 'gun1']);
    bytesIn();
    await flush();
    expect(log).toEqual(['body', 'gun1', 'gun2']);
  });
});

describe('LoadOrder: the match is over', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => void vi.useRealTimers());

  it('drops what still waits and leaves no timer (each waiting download held its scene, for up to 90 s)', async () => {
    let now = 0;
    const order = new LoadOrder(1, () => now);
    const log: string[] = [];
    order.hold(90000, 3000);
    // Left while a bot's body still comes in, with a gun loading and two more behind it.
    const body = download(log, 'body');
    void order.first(body.start);
    const gun1 = download(log, 'gun1');
    void order.other(gun1.start);
    void order.other(download(log, 'gun2').start);
    void order.other(download(log, 'gun3').start);
    expect([order.queued, vi.getTimerCount()]).toEqual([2, 1]);
    order.dispose();
    expect([order.queued, vi.getTimerCount()]).toEqual([0, 0]);
    // What was on its way comes in after all: nothing of the match that is gone starts behind it.
    now = 5000;
    gun1.finish();
    body.finish();
    await flush();
    expect(log).toEqual(['body', 'gun1']);
    expect([order.queued, vi.getTimerCount()]).toEqual([0, 0]);
  });

  it('a build step that asks for one more afterwards is not queued again', () => {
    const order = new LoadOrder(1, () => 0);
    const log: string[] = [];
    order.hold(90000, 3000);
    void order.first(download(log, 'body').start);
    void order.other(download(log, 'gun1').start);
    order.dispose();
    // It goes straight to the loader, which starts nothing in a scene that is gone (models.ts, envModels.ts).
    void order.other(download(log, 'late').start);
    expect(log).toEqual(['body', 'gun1', 'late']);
    expect([order.queued, vi.getTimerCount()]).toEqual([0, 0]);
  });
});
