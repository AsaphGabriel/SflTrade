import React, { useState, useEffect } from 'react';
import { fetchResourceHistory, fetchTokenHistory, fetchNftHistory } from '../services/historyService';
import { t } from '../i18n';
import { PriceChartSVG, ChartPoint } from './charts/PriceChartSVG';
import Icon from './Icon';
import TradeableOrderbookPanel from './TradeableOrderbookPanel';

export type ChartResourceTarget =
  | string
  | {
      id?: string | number;
      nft_id?: string | number | null;
      name?: string;
      displayName?: string;
      resource?: string;
      floor?: number;
      currentPrice?: number;
      currentPriceSfl?: number;
      price?: number;
      boost_text?: string;
      isNft?: boolean;
      collection?: string;
      timeframe?: string;
      [key: string]: unknown;
    };

export interface PriceChartModalProps {
  resourceId?: ChartResourceTarget;
  isToken?: boolean;
  flowerPriceUsd?: number;
  flowerPrice?: number;
  selectedCurrency?: string;
  currentLang?: string;
  apiKey?: string;
  effectiveTax?: number;
  onClose: () => void;
}

const PriceChartModal: React.FC<PriceChartModalProps> = ({ 
  resourceId, 
  isToken = false, 
  flowerPriceUsd = 0.05, 
  flowerPrice = 0.05, 
  selectedCurrency = 'usd', 
  currentLang = 'en', 
  apiKey = '',
  effectiveTax = 0.1,
  onClose 
}) => {
  const VALID_TIMEFRAMES = ['24h', '7D', '30D', '90D'];
  // Herda o periodo selecionado nos cards de movers para manter paridade do ponto inicial
  const initialTimeframe = (typeof resourceId === 'object' && resourceId !== null && typeof resourceId.timeframe === 'string' && VALID_TIMEFRAMES.includes(resourceId.timeframe))
    ? resourceId.timeframe
    : '30D';
  const [timeframe, setTimeframe] = useState(initialTimeframe);
  const [history, setHistory] = useState<ChartPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const isNftObj = typeof resourceId === 'object' && resourceId !== null && (resourceId.isNft || resourceId.nft_id !== undefined || resourceId.floor !== undefined);
  const targetName = isNftObj
    ? (resourceId.displayName || resourceId.name || resourceId.resource || '')
    : (isToken ? '$FLOWER Token' : (typeof resourceId === 'string' ? resourceId : (resourceId?.resource || resourceId?.name || '')));
  const targetNftId = isNftObj ? (resourceId.nft_id ?? resourceId.id) : null;
  const targetBoost = isNftObj ? resourceId.boost_text : null;
  const targetRawName = isNftObj ? String(resourceId.name || resourceId.displayName || '') : '';
  const targetCollection = isNftObj ? String(resourceId.collection || '') : '';
  const targetFloor = isNftObj ? Number(resourceId.floor ?? resourceId.currentPrice ?? resourceId.currentPriceSfl ?? 0) : 0;
  const currentPriceRef = typeof resourceId === 'object' && resourceId !== null ? Number(resourceId.currentPrice || resourceId.currentPriceSfl || resourceId.price || 0) : 0;

  const titleName = targetName;
  const symbolMap: Record<string, string> = { usd: '$', brl: 'R$', eur: '€', sgd: 'S$', pol: 'POL' };
  const fiatSymbol = symbolMap[selectedCurrency] || '$';
  const unitSymbol = isToken ? fiatSymbol : 'FLOWER';

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    async function loadData() {
      try {
        let data: ChartPoint[] = [];
        if (isToken) {
          data = await fetchTokenHistory(timeframe, flowerPriceUsd);
        } else if (isNftObj && targetNftId !== null && targetNftId !== undefined) {
          data = await fetchNftHistory(targetNftId, timeframe, targetFloor, targetRawName, targetCollection);
        } else if (targetName) {
          data = await fetchResourceHistory(String(targetName), timeframe, currentPriceRef);
        }

if (isMounted) {
          const fiatMultiplier = (isToken && flowerPrice && flowerPriceUsd) ? (flowerPrice / flowerPriceUsd) : 1;
          const mappedData = data.map(d => {
            if (isToken) {
              return {
                 ...d,
                 price_usd: d.price_usd ? d.price_usd * fiatMultiplier : d.price_usd,
                 price: d.price ? d.price * fiatMultiplier : d.price,
                 avg_price_sfl: d.avg_price_sfl ? d.avg_price_sfl * fiatMultiplier : d.avg_price_sfl,
                 price_sfl: d.price_sfl ? d.price_sfl * fiatMultiplier : d.price_sfl
              };
            }
            return d;
          });
          setHistory(mappedData);
          setLoading(false);
        }
      } catch (err) {
        console.warn('[PriceChartModal] Erro ao carregar histórico:', err);
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => { isMounted = false; };
  }, [timeframe, isToken, targetName, targetRawName, targetCollection, targetNftId, targetFloor, flowerPriceUsd, currentPriceRef, isNftObj]);

  const displayData = history;

  const isAccumulatingHistory = displayData.length <= 1 || displayData.every((d) => d && d.isInitialData);

  const prices = displayData
    .map((d) => Number(d?.price_sfl ?? d?.avg_price_sfl ?? d?.price_usd ?? d?.price ?? 0))
    .filter((p) => !isNaN(p) && isFinite(p) && p > 0);

  let livePrice = 0;
  if (isToken) {
    const fiatMult = (flowerPrice && flowerPriceUsd) ? (flowerPrice / flowerPriceUsd) : 1;
    livePrice = flowerPriceUsd ? flowerPriceUsd * fiatMult : 0;
  } else if (isNftObj) {
    livePrice = targetFloor;
  } else {
    livePrice = currentPriceRef;
  }

  const latestPrice = livePrice > 0 ? livePrice : (prices.length > 0 ? prices[prices.length - 1] : 0);
  const firstPrice = prices.length > 0 ? prices[0] : 0;
  const avgPeriodPrice = prices.length > 0
    ? prices.reduce((acc, curr) => acc + curr, 0) / prices.length
    : 0;

  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;

  let periodChangePct = 0;
  if (firstPrice > 0 && latestPrice > 0) {
    periodChangePct = ((latestPrice - firstPrice) / firstPrice) * 100;
  }

  const svgWidth = 800;
  const svgHeight = 300;
  const padding = 20;

  let yAvg: number | null = null;
  if (avgPeriodPrice > 0) {
    const minVal = minPrice * 0.95;
    const maxVal = maxPrice * 1.05;
    if (maxVal > minVal) {
      yAvg = svgHeight - padding - ((avgPeriodPrice - minVal) / (maxVal - minVal)) * (svgHeight - padding * 2);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center px-2 sm:px-4 pt-4 pb-24 sm:pb-28 z-[60] animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-4xl w-full shadow-2xl flex flex-col max-h-full min-h-0 overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
        
        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Icon name="chart" className="w-5 h-5 text-amber-400" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-amber-400">
                  {titleName as string} - {currentLang === 'pt' ? (isNftObj ? 'Histórico de Floor Price' : 'Histórico de Preços') : (isNftObj ? 'Floor Price History' : 'Price History')}
                </h3>
                {targetBoost && (
                  <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.2 rounded">
                    {targetBoost}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                {currentLang === 'pt' ? 'Série temporal & Linha de Média Automática' : 'Time-series & Automatic Average Line'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-stretch w-full gap-2">
          <div className="grid grid-cols-4 bg-slate-800 p-1 rounded-xl w-full gap-1">
            {[
              { id: '24h', label: '24h' },
              { id: '7D', label: '7 Dias' },
              { id: '30D', label: '30 Dias' },
              { id: '90D', label: '90 Dias' }
            ].map(opt => (
              <button
                key={opt.id}
                onClick={() => setTimeframe(opt.id)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition ${
                  timeframe.toUpperCase() === opt.id.toUpperCase() 
                    ? 'bg-amber-400 text-slate-900 shadow-md scale-105' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {isAccumulatingHistory && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 text-center text-xs text-amber-300 flex items-center justify-center gap-1.5 font-medium">
            <Icon name="info" className="w-4 h-4" />
            <span>
              {currentLang === 'pt' 
                ? 'Coletando histórico do período. Dados acumulados a partir do banco global.' 
                : 'Collecting period history. Accumulated data from global database.'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-4 gap-2 text-center text-xs">
          <div className="bg-slate-800/80 p-2 rounded-xl border border-slate-700/60">
            <span className="text-[10px] text-slate-400 block font-semibold">{currentLang === 'pt' ? 'Atual' : 'Latest'}</span>
            <span className="font-mono font-bold text-emerald-400">{latestPrice ? `${latestPrice.toFixed(3)} ${unitSymbol}` : '-'}</span>
          </div>
          <div className="bg-slate-800/80 p-2 rounded-xl border border-slate-700/60">
            <span className="text-[10px] text-amber-400 block font-semibold">{currentLang === 'pt' ? 'Média Período' : 'Period Avg'}</span>
            <span className="font-mono font-bold text-amber-400">{avgPeriodPrice ? `${avgPeriodPrice.toFixed(3)} ${unitSymbol}` : '-'}</span>
          </div>
          <div className="bg-slate-800/80 p-2 rounded-xl border border-slate-700/60">
            <span className="text-[10px] text-slate-400 block font-semibold">{currentLang === 'pt' ? 'Variação' : 'Change'}</span>
            <span className={`font-mono font-bold ${periodChangePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {periodChangePct !== 0 ? `${periodChangePct >= 0 ? '+' : ''}${periodChangePct.toFixed(2)}%` : '0.00%'}
            </span>
          </div>
          <div className="bg-slate-800/80 p-2 rounded-xl border border-slate-700/60">
            <span className="text-[10px] text-slate-400 block font-semibold">Mín / Máx</span>
            <span className="font-mono font-semibold text-slate-200 text-[11px] block">
              {minPrice ? `${minPrice.toFixed(2)} - ${maxPrice.toFixed(2)}` : '-'}
            </span>
          </div>
        </div>

        <div className="relative bg-slate-950/70 rounded-2xl p-2 sm:p-4 border border-slate-800 flex flex-col items-center">
          {loading ? (
            <div className="w-full aspect-[8/3] min-h-[200px] flex items-center justify-center text-xs text-amber-400 animate-pulse">
              ... {currentLang === 'pt' ? 'Carregando histórico...' : 'Loading history...'}
            </div>
          ) : (
            <PriceChartSVG 
              data={displayData} 
              width={svgWidth} 
              height={svgHeight} 
              padding={padding} 
              unitSymbol={unitSymbol} 
              currentLang={currentLang} 
              yAvg={yAvg} 
              avgPeriodPrice={avgPeriodPrice} 
            />
          )}
        </div>

        {isNftObj && targetNftId !== null && (
          <TradeableOrderbookPanel
            collection={targetCollection || 'collectibles'}
            itemId={targetNftId as string | number}
            apiKey={apiKey}
            effectiveTax={effectiveTax}
            currentLang={currentLang}
          />
        )}

        </div>

        <div className="shrink-0 p-3 border-t border-slate-800 bg-slate-900">
          <button
            onClick={onClose}
            className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-2.5 rounded-xl text-xs transition border border-slate-700"
          >
            {t('btnCancel', currentLang)}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PriceChartModal;
