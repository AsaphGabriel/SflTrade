import React, { useState, useMemo } from 'react';
import {
  fetchTradeableData,
  type TradeableCollection,
  type TradeableData,
} from '../services/api';
import { calculateFlipOpportunity } from '../utils/marketMath';
import Icon from './Icon';

export interface TradeableOrderbookPanelProps {
  collection: string;
  itemId: string | number;
  apiKey?: string;
  effectiveTax?: number;
  currentLang?: string;
}

const VALID_COLLECTIONS = new Set<TradeableCollection>([
  'collectibles',
  'wearables',
  'buds',
  'pets',
]);

function formatFlower(value: number | undefined | null): string {
  if (value === undefined || value === null || !isFinite(value)) return '-';
  if (value >= 100) return value.toFixed(2);
  if (value >= 1) return value.toFixed(3);
  return value.toFixed(4);
}

const TradeableOrderbookPanel: React.FC<TradeableOrderbookPanelProps> = ({
  collection,
  itemId,
  apiKey = '',
  effectiveTax = 0.1,
  currentLang = 'pt',
}) => {
  const [data, setData] = useState<TradeableData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<number>(0);

  const normalizedCollection = collection.toLowerCase() as TradeableCollection;
  const isSupported = VALID_COLLECTIONS.has(normalizedCollection) && Number.isInteger(Number(itemId)) && Number(itemId) >= 0;

  const resolvedApiKey = useMemo(() => {
    const direct = (apiKey || '').trim();
    if (direct.startsWith('sfl.')) return direct;
    try {
      return (sessionStorage.getItem('sfl_api_key') || localStorage.getItem('sfl_api_key') || '').trim();
    } catch {
      return '';
    }
  }, [apiKey]);

  const hasApiKey = resolvedApiKey.startsWith('sfl.');

  const handleLoadOrderbook = async (force: boolean = false) => {
    if (!isSupported || !hasApiKey) return;
    const now = Date.now();
    if (force && now - lastFetchedAt < 6000) {
      setError(
        currentLang === 'pt'
          ? 'Aguarde 6 segundos entre consultas (rate limit oficial de ~5s/req).'
          : 'Please wait 6 seconds between requests (official ~5s/req throttle).'
      );
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await fetchTradeableData(normalizedCollection, Number(itemId), resolvedApiKey, force);
      setData(result);
      setLastFetchedAt(Date.now());
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('429')) {
        setError(
          currentLang === 'pt'
            ? 'HTTP 429: Limite de requisições atingido. Aguarde 10 segundos antes de tentar novamente.'
            : 'HTTP 429: Rate limit exceeded. Wait 10 seconds before retrying.'
        );
      } else if (msg.includes('401')) {
        setError(
          currentLang === 'pt'
            ? 'HTTP 401: API Key inválida ou VIP/Nível 50+ expirado.'
            : 'HTTP 401: Invalid API key or lapsed VIP/Level 50+.'
        );
      } else if (msg.includes('404')) {
        setError(
          currentLang === 'pt'
            ? 'Item não negociável no marketplace oficial (HTTP 404).'
            : 'Item is not tradeable on the official marketplace (HTTP 404).'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const bestOffer = useMemo(() => {
    if (!data?.offers?.length) return 0;
    return Math.max(...data.offers.map((o) => Number(o.sfl) || 0));
  }, [data]);

  const floorAsk = useMemo(() => {
    if (!data) return 0;
    if (data.listings?.length) {
      const minListing = Math.min(...data.listings.map((l) => Number(l.sfl) || Infinity));
      if (isFinite(minListing) && minListing > 0) return minListing;
    }
    return Number(data.floor) || 0;
  }, [data]);

  const flip = useMemo(
    () => calculateFlipOpportunity(bestOffer, floorAsk, effectiveTax),
    [bestOffer, floorAsk, effectiveTax]
  );

  const stats7d = useMemo(() => {
    const datesObj = data?.history?.history?.dates;
    if (!datesObj) return { sales: 0, volume: 0 };
    return Object.values(datesObj).reduce(
      (acc, d) => ({
        sales: acc.sales + (Number(d.sales) || 0),
        volume: acc.volume + (Number(d.volume) || 0),
      }),
      { sales: 0, volume: 0 }
    );
  }, [data]);

  if (!isSupported) return null;

  const statusConfig = {
    profitable: {
      label: currentLang === 'pt' ? 'Oportunidade de Flip' : 'Flip Opportunity',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    },
    thin: {
      label: currentLang === 'pt' ? 'Margem Baixa' : 'Thin Margin',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    },
    unprofitable: {
      label: currentLang === 'pt' ? 'Sem Margem Pós-Taxa' : 'Negative After Tax',
      badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    },
  };

  return (
    <div className="bg-slate-950/70 rounded-2xl p-3 sm:p-4 border border-slate-800 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="chart" className="w-4 h-4 text-emerald-400" />
          <div>
            <h4 className="text-xs font-bold text-slate-100">
              {currentLang === 'pt' ? 'Offers ao Vivo & Análise de Flip (API Oficial)' : 'Live Offers & Flip Analysis (Official API)'}
            </h4>
            <p className="text-[10px] text-slate-400">
              {currentLang === 'pt'
                ? `Taxa aplicada no cálculo: ${(effectiveTax * 100).toFixed(1)}% • Preços em FLOWER`
                : `Tax applied: ${(effectiveTax * 100).toFixed(1)}% • Prices in FLOWER`}
            </p>
          </div>
        </div>

        {hasApiKey ? (
          <button
            type="button"
            disabled={loading}
            onClick={() => handleLoadOrderbook(Boolean(data))}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 transition disabled:opacity-50"
          >
            {loading
              ? (currentLang === 'pt' ? 'Consultando...' : 'Fetching...')
              : data
                ? (currentLang === 'pt' ? 'Atualizar Offers' : 'Refresh Offers')
                : (currentLang === 'pt' ? 'Consultar Offers & Flip' : 'Load Offers & Flip')}
          </button>
        ) : (
          <span className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-1 rounded-lg">
            {currentLang === 'pt'
              ? 'Configure sua API Key (sfl.*) na aba Fazenda para consultar offers ao vivo'
              : 'Configure your Official API Key (sfl.*) in the Farm tab to load live offers'}
          </span>
        )}
      </div>

      {error && (
        <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl p-2.5">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-3">
          {/* Badges de status do item */}
          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            {flip && (
              <span className={`px-2 py-0.5 rounded-full border font-bold ${statusConfig[flip.status].badgeClass}`}>
                {statusConfig[flip.status].label}
              </span>
            )}
            {data.isVip && (
              <span className="px-2 py-0.5 rounded-full border bg-purple-500/15 text-purple-300 border-purple-500/40 font-semibold">
                VIP Only
              </span>
            )}
            {!data.isActive && (
              <span className="px-2 py-0.5 rounded-full border bg-rose-500/15 text-rose-300 border-rose-500/40 font-semibold">
                {currentLang === 'pt' ? 'Negociação Inativa' : 'Trading Inactive'}
              </span>
            )}
            <span className="text-slate-400">
              {currentLang === 'pt' ? '7d:' : '7d:'}{' '}
              <strong className="text-slate-200">{stats7d.sales}</strong>{' '}
              {currentLang === 'pt' ? 'vendas' : 'sales'} ({formatFlower(stats7d.volume)} FLOWER)
            </span>
            {data.supply !== undefined && (
              <span className="text-slate-400">
                Supply: <strong className="text-slate-200">{data.supply.toLocaleString()}</strong>
              </span>
            )}
          </div>

          {/* Métricas de Flip */}
          {flip ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
              <div className="bg-slate-900/90 p-2 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">
                  {currentLang === 'pt' ? 'Melhor Offer (Bid)' : 'Best Offer (Bid)'}
                </span>
                <span className="font-mono font-bold text-sky-400">{formatFlower(flip.bestOffer)}</span>
              </div>
              <div className="bg-slate-900/90 p-2 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">
                  {currentLang === 'pt' ? 'Menor Listing (Ask)' : 'Floor Listing (Ask)'}
                </span>
                <span className="font-mono font-bold text-amber-400">{formatFlower(flip.floorAsk)}</span>
              </div>
              <div className="bg-slate-900/90 p-2 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">
                  {currentLang === 'pt' ? 'Spread Bruto' : 'Gross Spread'}
                </span>
                <span className="font-mono font-bold text-slate-200">
                  {flip.grossSpreadPct >= 0 ? '+' : ''}{flip.grossSpreadPct.toFixed(2)}%
                </span>
              </div>
              <div className="bg-slate-900/90 p-2 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">
                  {currentLang === 'pt' ? 'Lucro Líq. / ROI' : 'Net Profit / ROI'}
                </span>
                <span className={`font-mono font-bold ${flip.netProfitSfl > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {flip.netProfitSfl >= 0 ? '+' : ''}{formatFlower(flip.netProfitSfl)} ({flip.netRoiPct >= 0 ? '+' : ''}{flip.netRoiPct.toFixed(1)}%)
                </span>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-400">
              {currentLang === 'pt'
                ? 'Sem offers ou listings abertas suficientes para calcular flip.'
                : 'Not enough open offers or listings to evaluate flip opportunity.'}
            </p>
          )}

          {/* Livro de Ofertas Lado a Lado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
            <div className="bg-slate-900/70 rounded-xl border border-slate-800 p-2.5">
              <div className="flex justify-between items-center mb-1.5 border-b border-slate-800 pb-1">
                <span className="font-bold text-sky-400">
                  {currentLang === 'pt' ? 'Top Offers (Compra)' : 'Top Offers (Bids)'}
                </span>
                <span className="text-[10px] text-slate-400">Total: {data.offerCount}</span>
              </div>
              {data.offers.length === 0 ? (
                <p className="text-slate-500 text-[10px] py-2 text-center">
                  {currentLang === 'pt' ? 'Nenhuma offer ativa.' : 'No active offers.'}
                </p>
              ) : (
                <div className="space-y-1">
                  {data.offers.slice(0, 5).map((offer) => (
                    <div key={offer.tradeId} className="flex justify-between items-center font-mono text-[11px]">
                      <span className="text-sky-300 font-semibold">{formatFlower(offer.sfl)} FLW</span>
                      <span className="text-slate-400">x{offer.quantity}</span>
                      <span className="text-[10px] text-slate-500">#{offer.offeredById}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-slate-900/70 rounded-xl border border-slate-800 p-2.5">
              <div className="flex justify-between items-center mb-1.5 border-b border-slate-800 pb-1">
                <span className="font-bold text-amber-400">
                  {currentLang === 'pt' ? 'Top Listings (Venda)' : 'Top Listings (Asks)'}
                </span>
                <span className="text-[10px] text-slate-400">Total: {data.listingCount}</span>
              </div>
              {data.listings.length === 0 ? (
                <p className="text-slate-500 text-[10px] py-2 text-center">
                  {currentLang === 'pt' ? 'Nenhuma listing ativa.' : 'No active listings.'}
                </p>
              ) : (
                <div className="space-y-1">
                  {data.listings.slice(0, 5).map((listing) => (
                    <div key={listing.id} className="flex justify-between items-center font-mono text-[11px]">
                      <span className="text-amber-300 font-semibold">{formatFlower(listing.sfl)} FLW</span>
                      <span className="text-slate-400">x{listing.quantity}</span>
                      <span className="text-[10px] text-slate-500">#{listing.listedById}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TradeableOrderbookPanel;
