export interface NftBoostOverride {
  name: string;
  boost_text: string;
}

/**
 * Catálogo complementar de 18 NFTs com boost oficial no Sunflower Land que
 * vêm sem metadados (sem name/have_boost) ou com have_boost=0 na API da sfl.world.
 */
export const BOOSTED_NFT_OVERRIDES: Record<'collectibles' | 'wearables', Record<number, NftBoostOverride>> = {
  collectibles: {
    3031: { name: 'Dumbo Octopus', boost_text: '20% chance of +1 Fish' },
    3033: { name: 'Ascended Chicken', boost_text: '+0.1 Egg' },
    3034: { name: 'Ascended Cow', boost_text: 'x0.975 Cow Sleep Time' },
    3035: { name: 'Ascended Sheep', boost_text: '+0.05 Wool' },
    3036: { name: 'Ruins Flower', boost_text: '+0.05 Honey from full beehives' },
    3044: { name: 'Ascended Idol', boost_text: 'Harvest Salt without Salt Rakes' },
    3046: { name: 'Astrolabe', boost_text: '15% chance to double Fermentation & Spice Rack output | x1.05 XP from Aged Fish' },
    3050: { name: 'Otty the Otter', boost_text: '+5 daily fishing reels | +1 random fish every 15th reel' },
    3051: { name: 'Salt Worker Gnome', boost_text: 'x0.7 Salt Node recovery time | +2 Salt per harvest' },
    3053: { name: 'Vibraphone', boost_text: 'Animal feed buffs last twice as many harvests' },
    3054: { name: 'Winged Vase', boost_text: '+14% Prime Aged chance (added to base)' },
  },
  wearables: {
    413: { name: 'Rice Shirt', boost_text: 'x0.5 Oil to plant Rice | +1 Rice' },
    480: { name: 'Alchemist Apron', boost_text: 'x0.5 Potion House fee' },
    499: { name: "Luna's Crescent", boost_text: 'x0.5 Power Skill Cooldown' },
    500: { name: "Master Chef's Cleaver", boost_text: 'x0.85 Cooking Time | 10% chance of +1 Food from cooking' },
    578: { name: 'Salt Bottle Onesie', boost_text: '+1 Spice Rack output' },
    582: { name: 'Moon Hair', boost_text: '+2 Full Moon Seed stock | +0.5 Full Moon Fruit' },
    586: { name: 'Surfer Hair', boost_text: 'x0.5 Salt cost for aging fish' },
  },
};

export function applyNftBoostOverride(
  item: Record<string, unknown>,
  collection: 'collectibles' | 'wearables'
): Record<string, unknown> {
  const id = Number(item?.id) || 0;
  const override = BOOSTED_NFT_OVERRIDES[collection][id];
  if (!override) return item;

  return {
    ...item,
    name: item.name || override.name,
    have_boost: 1,
    boost_text: item.boost_text || override.boost_text,
  };
}
