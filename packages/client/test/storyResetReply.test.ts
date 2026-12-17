import { describe, expect, it } from 'vitest';
import { Device, makeHub, openTab, settle, type Hub } from './saveHarness.ts';

/** Reset Story tells the player what really happened (docs/SAVE_INTEGRITY.md, SV11): the real hub behind the client (saveHarness.ts). */
async function withStage() {
  const hub = makeHub();
  const a = await openTab(hub, new Device(), 'acctA');
  await a.act(async (m) => (await m.story.syncStoryProgress(), m.story.recordStoryWin('jade_empire', 'jungle_steps')));
  await settle();
  expect(hub.store.get('acctA').campaign.maps).toEqual(['jade_empire/jungle_steps']);
  return { hub, a };
}
const resets = (hub: Hub) => hub.requests.filter((r) => r.path === 'profile/campaign/reset').length;

describe('SV11: a lost reply to Reset Story', () => {
  it('lost after the hub reset: the page asks the hub afresh and shows Story reset, without saying nothing changed', async () => {
    const { hub, a } = await withStage();
    hub.dropIf = (r) => r.path === 'profile/campaign/reset';
    await a.act((m) => m.story.resetStory());
    expect(a.now((m) => [m.story.myStoryProgress().maps, m.story.myStoryProgress().characters])).toEqual([[], []]);
    expect(hub.store.get('acctA').campaign.maps).toEqual([]);
    expect(resets(hub)).toBe(1);
  });

  it("lost before the hub had it: 'Nothing was changed', and true", async () => {
    const { hub, a } = await withStage();
    hub.failBeforeIf = (r) => r.path === 'profile/campaign/reset';
    await expect(a.act((m) => m.story.resetStory())).rejects.toThrow(/Nothing was changed/);
    expect(hub.store.get('acctA').campaign.maps).toEqual(['jade_empire/jungle_steps']);
    expect(a.now((m) => m.story.myStoryProgress().maps)).toEqual(['jade_empire/jungle_steps']);
  });

  it("no answer, and the hub can't be asked again: it says it can't tell, and doesn't send the reset again", async () => {
    const { hub, a } = await withStage();
    let lost = false;
    hub.dropIf = (r) => (r.path === 'profile/campaign/reset' ? (lost = true) : false);
    hub.failBeforeIf = (r) => lost && r.path === 'profile';
    await expect(a.act((m) => m.story.resetStory())).rejects.toThrow(/couldn't tell/);
    expect(resets(hub)).toBe(1);
  });
});
