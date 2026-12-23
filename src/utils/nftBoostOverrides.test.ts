import { describe, expect, it } from 'vitest';
import { BOOSTED_NFT_OVERRIDES, applyNftBoostOverride } from './nftBoostOverrides';

describe('nftBoostOverrides', () => {
  it('defines exactly 18 missing boosted NFTs (11 collectibles + 7 wearables)', () => {
    expect(Object.keys(BOOSTED_NFT_OVERRIDES.collectibles)).toHaveLength(11);
    expect(Object.keys(BOOSTED_NFT_OVERRIDES.wearables)).toHaveLength(7);
  });

  it('enriches unnamed collectible with name, have_boost=1, and boost_text', () => {
    const enriched = applyNftBoostOverride({ id: 3050, floor: 25.9, supply: 5172 }, 'collectibles');
    expect(enriched.name).toBe('Otty the Otter');
    expect(enriched.have_boost).toBe(1);
    expect(enriched.boost_text).toContain('+5 daily fishing reels');
    expect(enriched.floor).toBe(25.9);
  });

  it('overrides have_boost=0 wearables like Alchemist Apron and Rice Shirt', () => {
    const apron = applyNftBoostOverride(
      { id: 480, name: 'Alchemist Apron', have_boost: 0, floor: 659 },
      'wearables'
    );
    expect(apron.have_boost).toBe(1);
    expect(apron.boost_text).toBe('x0.5 Potion House fee');

    const riceShirt = applyNftBoostOverride(
      { id: 413, name: 'Rice Shirt', have_boost: 0, floor: 2650 },
      'wearables'
    );
    expect(riceShirt.have_boost).toBe(1);
    expect(riceShirt.boost_text).toContain('+1 Rice');
  });

  it('leaves unrelated items untouched', () => {
    const raw = { id: 1210, name: 'Brilliant Bear', have_boost: 0, floor: 0.07 };
    expect(applyNftBoostOverride(raw, 'collectibles')).toEqual(raw);
  });
});
