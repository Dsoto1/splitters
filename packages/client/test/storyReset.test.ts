import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyProgress, type CampaignProgress } from '@tiletrigger/shared';

const store = new Map<string, string>();
const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
Object.assign(globalThis, { localStorage: storage, sessionStorage: storage });

// Signed in or not, and what the hub answers, per test.
const hub = { account: null as { sub: string } | null, profile: null as { campaign: CampaignProgress } | null, answer: null as unknown, calls: [] as string[] };
vi.mock('../src/account.ts', () => ({ currentAccount: () => hub.account }));
vi.mock('../src/profile.ts', () => ({
  cachedProfile: () => hub.profile,
  loadProfile: async () => hub.profile,
  refreshProfile: async () => hub.profile,
  saveProfile: async () => hub.profile,
  setCachedCampaign: (campaign: CampaignProgress) => void (hub.profile = { ...hub.profile!, campaign }),
  call: async (path: string) => {
    hub.calls.push(path);
    if (hub.answer instanceof Error) throw hub.answer;
    return { json: async () => hub.answer };
  },
}));
const { myStoryProgress, resetStory } = await import('../src/campaign/storyProgress.ts');
const { startFresh } = await import('../src/careerStats.ts');

const won: CampaignProgress = { maps: ['jade_empire/jungle_steps'], sectors: [], convergences: [], characters: ['core.chimp_aztec'] };

describe('Reset Story (owner, 2026-12-13: apart from Start fresh)', () => {
  beforeEach(() => {
    store.clear();
    Object.assign(hub, { account: null, profile: null, answer: null, calls: [] });
  });

  it("a guest's Story on this device back to nothing; Start fresh leaves it alone", async () => {
    store.set('tiletrigger.campaign', JSON.stringify(won));
    await startFresh();
    expect(myStoryProgress().maps).toEqual(['jade_empire/jungle_steps']);
    store.set('tiletrigger.career', JSON.stringify({ matches: 4 }));
    await resetStory();
    expect(myStoryProgress()).toEqual(emptyProgress());
    expect(hub.calls).toEqual([]);
    // The career is Start fresh's, not this.
    expect(store.get('tiletrigger.career')).toContain('4');
  });

  it("signed in: the hub's reset first, then this device's copy, so the old wins don't merge back", async () => {
    hub.account = { sub: 'a' };
    hub.profile = { campaign: won };
    store.set('tiletrigger.campaign.a', JSON.stringify(won));
    hub.answer = { campaign: { ...emptyProgress(), resetAt: 1234 } };
    await resetStory();
    expect(hub.calls).toEqual(['profile/campaign/reset']);
    expect(myStoryProgress()).toEqual({ ...emptyProgress(), resetAt: 1234 });
    expect(JSON.parse(store.get('tiletrigger.campaign.a')!)).toMatchObject({ maps: [], resetAt: 1234 });
  });

  it('signed in, a hub without the route: refused, nothing changed', async () => {
    hub.account = { sub: 'a' };
    hub.profile = { campaign: won };
    store.set('tiletrigger.campaign', JSON.stringify(won));
    store.set('tiletrigger.campaign.a', JSON.stringify(won));
    hub.answer = new Error('the server answered 404');
    await expect(resetStory()).rejects.toThrow(/Nothing was changed/);
    expect(myStoryProgress().maps).toEqual(['jade_empire/jungle_steps']);
  });
});
