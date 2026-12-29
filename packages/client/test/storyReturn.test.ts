import { describe, expect, it } from 'vitest';
import { emptyProgress, readCampaign, recordWin, type CampaignProgress } from '@tiletrigger/shared';
import campaignJson from '../../../content/campaign.json';
import { missionFocus } from '../src/frontend/storyScreen.ts';

// STORY-RETURN: back from a Story match, the page has its sector's next mission's button in focus.
const data = readCampaign(campaignJson);
const sector = data.sectors.find((s) => s.id === 'lockdown')!;
const after = (wins: number): CampaignProgress => {
  let p = emptyProgress();
  for (const m of sector.maps.slice(0, wins)) p = recordWin(p, data, sector.id, m.map).progress;
  return p;
};

describe('the button in focus on the way back from a Story match', () => {
  it('after a loss the same mission, after a win the next one', () => {
    expect(missionFocus(data, after(0), 'lockdown')).toBe(`story-launch-${sector.maps[0]!.map}`);
    expect(missionFocus(data, after(1), 'lockdown')).toBe(`story-launch-${sector.maps[1]!.map}`);
    expect(missionFocus(data, after(2), 'lockdown')).toBe(`story-launch-${sector.maps[2]!.map}`);
  });

  it('with every mission won: the row’s first card, the other rows a step away', () => {
    expect(missionFocus(data, after(sector.maps.length), 'lockdown')).toBe('story-mission-lockdown-1');
  });

  it('a row that is not there: none', () => {
    expect(missionFocus(data, after(0), 'nowhere')).toBeNull();
  });
});
