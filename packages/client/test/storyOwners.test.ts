import { describe, expect, it } from 'vitest';
import { Device, makeHub, openTab, settle, signIn } from './saveHarness.ts';

/** Story progress by owner (docs/SAVE_INTEGRITY.md, SV10; GPT audit PROGRESSION.md): the real hub (ProfileStore + profileHandler) behind the client's own modules (saveHarness.ts). */
describe('SV10: Story progress stays with its own account on a shared device', () => {
  it("account A's Reset Story on a shared device doesn't erase account B's Story when B opens it there", async () => {
    const hub = makeHub();
    const own = new Device();
    const shared = new Device();
    const b1 = await openTab(hub, own, 'acctB');
    await b1.act(async (m) => (await m.story.syncStoryProgress(), m.story.recordStoryWin('jade_empire', 'jungle_steps')));
    await settle();
    expect(hub.store.get('acctB').campaign.maps).toEqual(['jade_empire/jungle_steps']);
    const a2 = await openTab(hub, shared, 'acctA');
    await a2.act(async (m) => (await m.story.syncStoryProgress(), m.story.recordStoryWin('jade_empire', 'jungle_steps')));
    await settle();
    await a2.act((m) => m.story.resetStory());
    a2.sub = null;
    const b2 = await openTab(hub, shared, 'acctB');
    await b2.act((m) => m.story.syncStoryProgress());
    await settle();
    expect(hub.reopened().get('acctB').campaign).toMatchObject({ maps: ['jade_empire/jungle_steps'], characters: ['core.chimp_aztec'] });
    expect(b2.now((m) => m.story.myStoryProgress().maps)).toEqual(['jade_empire/jungle_steps']);
    // B's own device keeps it too.
    await b1.act((m) => m.story.syncStoryProgress());
    expect(b1.now((m) => m.story.myStoryProgress().characters)).toEqual(['core.chimp_aztec']);
    // A's reset holds.
    expect(hub.store.get('acctA').campaign.maps).toEqual([]);
  });

  it("control: A's older device, reconnected after A's reset, doesn't bring A's old wins back", async () => {
    const hub = makeHub();
    const old = new Device();
    const other = new Device();
    const a1 = await openTab(hub, old, 'acctA');
    await a1.act(async (m) => (await m.story.syncStoryProgress(), m.story.recordStoryWin('jade_empire', 'jungle_steps')));
    await settle();
    const a2 = await openTab(hub, other, 'acctA');
    await a2.act(async (m) => (await m.story.syncStoryProgress(), await m.story.resetStory()));
    const a3 = await openTab(hub, old, 'acctA');
    await a3.act((m) => m.story.syncStoryProgress());
    await settle();
    expect(hub.store.get('acctA').campaign.maps).toEqual([]);
    expect(a3.now((m) => m.story.myStoryProgress().maps)).toEqual([]);
  });

  it("the old shared key holding an account's own offline win: it reaches that account when it signs in, once", async () => {
    const hub = makeHub();
    const dev = new Device();
    dev.data.set('tiletrigger.campaign', JSON.stringify({ maps: ['jade_empire/jungle_steps'], sectors: [], convergences: [], characters: ['core.chimp_aztec'] }));
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    await settle();
    expect(hub.store.get('acctA').campaign).toMatchObject({ maps: ['jade_empire/jungle_steps'], characters: ['core.chimp_aztec'] });
    expect(a.now((m) => m.story.myStoryProgress().maps)).toEqual(['jade_empire/jungle_steps']);
    // Moved, not copied: signed out, or as the next account here, it isn't there again.
    expect(dev.data.has('tiletrigger.campaign')).toBe(false);
    const b = await openTab(hub, dev, 'acctB');
    await signIn(b);
    await settle();
    expect(hub.store.get('acctB').campaign.maps).toEqual([]);
  });

  for (const offline of [false, true])
    it(`a newer reset of A's left in the old shared key never resets B (B's offline win there: ${offline})`, async () => {
      const hub = makeHub();
      const own = new Device();
      const shared = new Device();
      const b1 = await openTab(hub, own, 'acctB');
      await b1.act(async (m) => (await m.story.syncStoryProgress(), m.story.recordStoryWin('jade_empire', 'jungle_steps')));
      await settle();
      // What an older version left on the shared device: A's reset time on the one key, and maybe B's offline win after it.
      const maps = offline ? ['jade_empire/jungle_steps', 'jade_empire/vinefall_sanctum'] : [];
      shared.data.set('tiletrigger.campaign', JSON.stringify({ maps, sectors: [], convergences: [], characters: offline ? ['core.chimp_aztec', 'core.snakeshaman'] : [], resetAt: Date.now() + 60_000 }));
      const b2 = await openTab(hub, shared, 'acctB');
      await signIn(b2);
      await settle();
      const saved = hub.reopened().get('acctB').campaign;
      expect(saved.resetAt).toBeUndefined();
      expect(saved.maps).toEqual(offline ? maps : ['jade_empire/jungle_steps']);
      // B's own device, opened again, agrees.
      const b3 = await openTab(hub, own, 'acctB');
      await b3.act((m) => m.story.syncStoryProgress());
      expect(b3.now((m) => m.story.myStoryProgress().maps)).toEqual(saved.maps);
    });

  it("a guest copy from before this account's reset isn't taken (and stays the guest's)", async () => {
    const hub = makeHub();
    const dev = new Device();
    const other = new Device();
    const a1 = await openTab(hub, other, 'acctA');
    await a1.act(async (m) => (await m.story.syncStoryProgress(), await m.story.resetStory()));
    const before = { maps: ['jade_empire/jungle_steps'], sectors: [], convergences: [], characters: ['core.chimp_aztec'], resetAt: 1 };
    dev.data.set('tiletrigger.campaign', JSON.stringify(before));
    const a2 = await openTab(hub, dev, 'acctA');
    await signIn(a2);
    await settle();
    expect(hub.store.get('acctA').campaign.maps).toEqual([]);
    a2.sub = null;
    expect(a2.now((m) => m.story.myStoryProgress().maps)).toEqual(['jade_empire/jungle_steps']);
  });
});
