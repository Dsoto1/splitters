import { describe, expect, it } from 'vitest';
import { Device, careerOnHub, makeHub, openTab, settle, signIn, until, win } from './saveHarness.ts';

/**
 * A browser with every save as the version before kept it (docs/SAVE_INTEGRITY.md, "Storage keys"): after the
 * update, nothing is lost, each record is its owner's, and split screen's saved guests (couchGuests.ts, lane B's
 * format, here and on the account) are untouched.
 */
const kim = { id: 'gkim1', name: 'Kim', look: 'meshy_abe' };
const jo = { id: 'gjo', name: 'Jo' };

describe("today's browser keys, after the update", () => {
  it("keeps every waiting win, prize, Story stage and saved guest, each with its owner", async () => {
    const hub = makeHub();
    hub.store.update('acctA', { guests: [kim] });
    const dev = new Device();
    dev.data.set('tiletrigger.career.pending', JSON.stringify({ sub: 'acctA', matches: [win('offline 1'), win('offline 2')] }));
    dev.data.set('tiletrigger.career.mirror', JSON.stringify({ sub: 'acctA', career: { matches: 2, wins: 2, kills: 30 } }));
    dev.data.set('tiletrigger.finds.account', JSON.stringify({ sub: 'acctA', finds: ['character:core.trex'] }));
    dev.data.set('tiletrigger.finds', JSON.stringify(['weapon:core.bubble_blaster']));
    dev.data.set('tiletrigger.career', JSON.stringify({ matches: 0 }));
    dev.data.set('tiletrigger.campaign', JSON.stringify({ maps: ['jade_empire/jungle_steps'], sectors: [], convergences: [], characters: ['core.chimp_aztec'] }));
    dev.data.set('tiletrigger.couchGuests', JSON.stringify([jo]));
    dev.data.set('tiletrigger.couchGuests.acctA', JSON.stringify([kim]));
    const guestsBefore = [dev.data.get('tiletrigger.couchGuests'), dev.data.get('tiletrigger.couchGuests.acctA')];

    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    await until(() => careerOnHub(hub, 'acctA').matches, 2);
    await settle();
    expect(careerOnHub(hub, 'acctA').history.map((h) => h.map).sort()).toEqual(['offline 1', 'offline 2']);
    expect(a.now((m) => m.career.myFinds())).toEqual(['character:core.trex']);
    expect(hub.store.get('acctA').campaign.maps).toEqual(['jade_empire/jungle_steps']);
    // Split screen's guests: the browser's lists as they were, the account's on the hub as it was.
    expect([dev.data.get('tiletrigger.couchGuests'), dev.data.get('tiletrigger.couchGuests.acctA')]).toEqual(guestsBefore);
    expect(a.now((m) => [m.guests.loadGuests('acctA'), m.guests.loadGuests(null)])).toEqual([[kim], [jo]]);
    expect(hub.store.get('acctA').guests).toEqual([kim]);
    // Start fresh and Reset Story leave them alone too.
    await a.act((m) => m.career.startFresh());
    await a.act((m) => m.story.resetStory());
    expect(hub.store.get('acctA').guests).toEqual([kim]);
    expect([dev.data.get('tiletrigger.couchGuests'), dev.data.get('tiletrigger.couchGuests.acctA')]).toEqual(guestsBefore);
    // The guest's prize stayed the guest's.
    a.sub = null;
    expect(a.now((m) => m.career.myFinds())).toEqual(['weapon:core.bubble_blaster']);
  });
});
