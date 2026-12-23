import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const SFL_API_KEY = Deno.env.get("SFL_API_KEY");

interface SflWorldNftItem {
  id?: number | string;
  name?: string;
  floor?: number | string;
  lastSalePrice?: number | string | null;
  supply?: number | string | null;
  have_boost?: number;
  boost_text?: string;
}

interface BoostOverride {
  name: string;
  boost_text: string;
}

// 18 NFTs com boost faltantes no catálogo da sfl.world (sem nome/have_boost ou marcados como have_boost: 0)
const BOOSTED_NFT_OVERRIDES: Record<"collectibles" | "wearables", Record<number, BoostOverride>> = {
  collectibles: {
    3031: { name: "Dumbo Octopus", boost_text: "20% chance of +1 Fish" },
    3033: { name: "Ascended Chicken", boost_text: "+0.1 Egg" },
    3034: { name: "Ascended Cow", boost_text: "x0.975 Cow Sleep Time" },
    3035: { name: "Ascended Sheep", boost_text: "+0.05 Wool" },
    3036: { name: "Ruins Flower", boost_text: "+0.05 Honey from full beehives" },
    3044: { name: "Ascended Idol", boost_text: "Harvest Salt without Salt Rakes" },
    3046: { name: "Astrolabe", boost_text: "15% chance to double Fermentation & Spice Rack output | x1.05 XP from Aged Fish" },
    3050: { name: "Otty the Otter", boost_text: "+5 daily fishing reels | +1 random fish every 15th reel" },
    3051: { name: "Salt Worker Gnome", boost_text: "x0.7 Salt Node recovery time | +2 Salt per harvest" },
    3053: { name: "Vibraphone", boost_text: "Animal feed buffs last twice as many harvests" },
    3054: { name: "Winged Vase", boost_text: "+14% Prime Aged chance (added to base)" },
  },
  wearables: {
    413: { name: "Rice Shirt", boost_text: "x0.5 Oil to plant Rice | +1 Rice" },
    480: { name: "Alchemist Apron", boost_text: "x0.5 Potion House fee" },
    499: { name: "Luna's Crescent", boost_text: "x0.5 Power Skill Cooldown" },
    500: { name: "Master Chef's Cleaver", boost_text: "x0.85 Cooking Time | 10% chance of +1 Food from cooking" },
    578: { name: "Salt Bottle Onesie", boost_text: "+1 Spice Rack output" },
    582: { name: "Moon Hair", boost_text: "+2 Full Moon Seed stock | +0.5 Full Moon Fruit" },
    586: { name: "Surfer Hair", boost_text: "x0.5 Salt cost for aging fish" },
  },
};

// 7 novos recursos negociáveis (Chapter 16: Caves, Pigs & Weather) e seus KNOWN_IDS oficiais
const NEW_RESOURCE_TRADEABLE_IDS: Record<string, number> = {
  "Green Beetle": 3084,
  "Blue Beetle": 3085,
  "Pink Beetle": 3086,
  "Amber Beetle": 3087,
  "Pig Bristles": 3089,
  "Truffle": 3090,
  "Crystal Leaf": 3091,
};

serve(async (req) => {
  try {
    if (req.method !== "POST" && req.method !== "GET") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Variáveis de ambiente do Supabase (SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY) não configuradas.");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false }
    });

    // 1. Fetch Dólar/SFL
    const resExchange = await fetch('https://sfl.world/api/v1.1/exchange');
    if (!resExchange.ok) throw new Error(`Falha ao buscar exchange: HTTP ${resExchange.status}`);
    const exchangeData = await resExchange.json();
    const flowerPriceUsd = Number(exchangeData?.sfl?.usd || 0);

    // 2. Fetch Prices (Recursos)
    const resPrices = await fetch('https://sfl.world/api/v1/prices');
    if (!resPrices.ok) throw new Error(`Falha ao buscar prices: HTTP ${resPrices.status}`);
    const pricesData = await resPrices.json();

    // 3. Fetch NFTs
    const resNfts = await fetch('https://sfl.world/api/v1/nfts');
    if (!resNfts.ok) throw new Error(`Falha ao buscar nfts: HTTP ${resNfts.status}`);
    const nftsData = await resNfts.json();

    // --- A. Inserir Preço do Token ---
    let tokenInserted = false;
    if (flowerPriceUsd > 0) {
      const { error } = await supabase.from('token_price_history').insert({
        price_usd: flowerPriceUsd,
        source: 'sfl.world'
      });
      if (error) throw new Error(`Erro ao inserir token_price_history: ${error.message}`);
      tokenInserted = true;
    }

    // --- B. Inserir Preços de Recursos ---
    const resourceMap = new Map<string, number>();
    if (pricesData?.data?.p2p) {
      for (const [key, value] of Object.entries(pricesData.data.p2p)) {
        if (typeof value === 'number' && value > 0) {
          resourceMap.set(key, value);
        }
      }
    }

    // Fallback opcional via Community API oficial para os 7 recursos novos caso ainda não estejam no sfl.world/v1/prices
    if (SFL_API_KEY && SFL_API_KEY.trim().startsWith('sfl.')) {
      const cleanKey = SFL_API_KEY.trim();
      for (const [resourceName, itemId] of Object.entries(NEW_RESOURCE_TRADEABLE_IDS)) {
        if (resourceMap.has(resourceName)) continue;
        try {
          const resTradeable = await fetch(
            `https://api.sunflower-land.com/community/data?type=tradeable&collection=collectibles&id=${itemId}`,
            {
              headers: {
                'x-api-key': cleanKey,
                'Authorization': `Bearer ${cleanKey}`,
              },
            }
          );
          if (resTradeable.ok) {
            const payload = await resTradeable.json();
            const floor = Number(payload?.data?.floor ?? payload?.floor ?? 0);
            if (floor > 0) {
              resourceMap.set(resourceName, floor);
            }
          }
        } catch (tradeableErr) {
          console.warn(`Fallback tradeable falhou para ${resourceName} (${itemId}):`, tradeableErr);
        }
      }
    }

    const resourcesToInsert = Array.from(resourceMap.entries()).map(([key, value]) => ({
      resource_id: key,
      price_sfl: value,
      price_usd: value * flowerPriceUsd
    }));

    if (resourcesToInsert.length > 0) {
      const { error } = await supabase.from('resource_price_history').insert(resourcesToInsert);
      if (error) throw new Error(`Erro ao inserir resource_price_history: ${error.message}`);
    }

    // --- C. Inserir Preços de NFTs com Boost (239 da sfl.world + 18 overrides oficiais) ---
    const nftsToInsert: Array<{
      nft_id: number;
      name: string;
      collection: string;
      floor_sfl: number;
      floor_usd: number;
      last_sale_sfl: number | null;
      supply: number | null;
      have_boost: number;
    }> = [];
    const seenNftKeys = new Set<string>();

    const processNftList = (list: SflWorldNftItem[] | undefined, collection: "collectibles" | "wearables") => {
      if (!Array.isArray(list)) return;
      const overrides = BOOSTED_NFT_OVERRIDES[collection];

      for (const item of list) {
        if (!item) continue;
        const nftId = Number(item.id) || 0;
        const override = overrides[nftId];
        const resolvedName = item.name || override?.name;
        const hasBoost = item.have_boost === 1 || Boolean(override);

        if (!hasBoost || !resolvedName) continue;

        const dedupeKey = `${collection}:${nftId}`;
        if (seenNftKeys.has(dedupeKey)) continue;
        seenNftKeys.add(dedupeKey);

        const floorSfl = Number(item.floor) || 0;
        nftsToInsert.push({
          nft_id: nftId,
          name: resolvedName,
          collection,
          floor_sfl: floorSfl,
          floor_usd: floorSfl * flowerPriceUsd,
          last_sale_sfl: item.lastSalePrice ? Number(item.lastSalePrice) : null,
          supply: item.supply ? Number(item.supply) : null,
          have_boost: 1,
        });
      }
    };

    processNftList(nftsData?.collectibles, 'collectibles');
    processNftList(nftsData?.wearables, 'wearables');

    if (nftsToInsert.length > 0) {
      const { error } = await supabase.from('nft_price_history').insert(nftsToInsert);
      if (error) throw new Error(`Erro ao inserir nft_price_history: ${error.message}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Sincronização concluída com sucesso.",
        records: {
          token: tokenInserted,
          resources: resourcesToInsert.length,
          nfts: nftsToInsert.length
        },
        flowerPriceUsd
      }),
      { headers: { "Content-Type": "application/json" }, status: 200 }
    );

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Erro crítico na Edge Function sync-market-prices:", err);
    return new Response(
      JSON.stringify({ success: false, error: message }),
      { headers: { "Content-Type": "application/json" }, status: 500 }
    );
  }
});
