import { describe, it, expect } from 'vitest';
import { calculateFlipOpportunity } from './marketMath';
import { getBumpkinLevel } from './bumpkinLevel';
import { aggregateHistoryByInterval } from '../services/historyService';

describe('calculateFlipOpportunity - Análise de Flip (Offers vs Floor)', () => {
  it('identifica flip lucrativo pós-taxa com precisão', () => {
    // Compra via offer a 10 FLOWER, vende no floor a 15 FLOWER, taxa 10% -> líquido 13.5 -> lucro +3.5 (+35%)
    const res = calculateFlipOpportunity(10, 15, 0.1);
    expect(res).not.toBeNull();
    expect(res?.netSaleSfl).toBe(13.5);
    expect(res?.netProfitSfl).toBe(3.5);
    expect(res?.grossSpreadPct).toBe(50);
    expect(res?.netRoiPct).toBe(35);
    expect(res?.status).toBe('profitable');
  });

  it('classifica margem estreita (<5% e >0%) como thin', () => {
    // Compra 10, vende 11.4, taxa 10% -> líquido 10.26 -> lucro +0.26 (+2.6%)
    const res = calculateFlipOpportunity(10, 11.4, 0.1);
    expect(res?.status).toBe('thin');
    expect(res?.netProfitSfl).toBeCloseTo(0.26, 4);
  });

  it('classifica prejuízo pós-taxa como unprofitable', () => {
    // Compra 10, vende 10.5, taxa 10% -> líquido 9.45 -> prejuízo -0.55
    const res = calculateFlipOpportunity(10, 10.5, 0.1);
    expect(res?.status).toBe('unprofitable');
    expect(res?.netProfitSfl).toBeLessThan(0);
  });

  it('retorna null para entradas inválidas ou <= 0', () => {
    expect(calculateFlipOpportunity(0, 10, 0.1)).toBeNull();
    expect(calculateFlipOpportunity(10, 0, 0.1)).toBeNull();
    expect(calculateFlipOpportunity(NaN, 10, 0.1)).toBeNull();
  });
});

describe('getBumpkinLevel - Conversão XP -> Nível', () => {
  it('retorna nível 1 para XP 0 ou negativa', () => {
    expect(getBumpkinLevel(0)).toBe(1);
    expect(getBumpkinLevel(-100)).toBe(1);
  });

  it('retorna nível crescente monotonicamente para XP alta', () => {
    const lvLow = getBumpkinLevel(1000);
    const lvHigh = getBumpkinLevel(26226477.98);
    expect(lvLow).toBeGreaterThan(1);
    expect(lvHigh).toBeGreaterThan(lvLow);
  });
});

describe('aggregateHistoryByInterval - Amostragem Temporal', () => {
  it('gera 24 buckets para 24h e 14 buckets para 7D sem NaN', () => {
    const now = Date.now();
    const raw = [
      { timestamp: new Date(now - 5 * 3600 * 1000).toISOString(), price_sfl: 1.2 },
      { timestamp: new Date(now - 1 * 3600 * 1000).toISOString(), price_sfl: 1.5 },
    ];
    const buckets24h = aggregateHistoryByInterval(raw, '24h', 1.5);
    const buckets7d = aggregateHistoryByInterval(raw, '7D', 1.5);
    expect(buckets24h).toHaveLength(24);
    expect(buckets7d).toHaveLength(14);
    expect(buckets24h.every((b) => Number.isFinite(Number((b as Record<string, unknown>).price_sfl)))).toBe(true);
  });
});
