import { describe, it, expect } from 'vitest';
import {
  classifyFarmQuery,
  apiKeySchema,
  transactionInputSchema,
  positivePriceSchema,
} from './validation';

describe('validation - Fronteira Zod de Inputs (Fase 5 P2)', () => {
  describe('classifyFarmQuery', () => {
    it('classifica Farm ID numérico corretamente', () => {
      expect(classifyFarmQuery('29411')).toEqual({ value: '29411', kind: 'id' });
      expect(classifyFarmQuery(121500)).toEqual({ value: '121500', kind: 'id' });
    });

    it('classifica endereço EVM 0x corretamente', () => {
      const addr = '0x1234567890abcdef1234567890ABCDEF12345678';
      expect(classifyFarmQuery(addr)).toEqual({ value: addr, kind: 'wallet' });
    });

    it('classifica username válido corretamente', () => {
      expect(classifyFarmQuery('asaph_sfl')).toEqual({ value: 'asaph_sfl', kind: 'username' });
    });

    it('rejeita strings vazias ou com caracteres maliciosos', () => {
      expect(classifyFarmQuery('')).toBeNull();
      expect(classifyFarmQuery('   ')).toBeNull();
      expect(classifyFarmQuery('drop table; --')).toBeNull();
      expect(classifyFarmQuery('<script>alert(1)</script>')).toBeNull();
    });
  });

  describe('apiKeySchema', () => {
    it('aceita vazio (fallback público) e chaves sfl.* válidas', () => {
      expect(apiKeySchema.safeParse('').success).toBe(true);
      expect(apiKeySchema.safeParse('sfl.eyJhbGciOiJIUzI1NiJ9.payload').success).toBe(true);
    });

    it('rejeita chaves sem prefixo sfl. ou curtas demais', () => {
      expect(apiKeySchema.safeParse('bearer-invalid-token').success).toBe(false);
      expect(apiKeySchema.safeParse('sfl.short').success).toBe(false);
    });
  });

  describe('transactionInputSchema & positivePriceSchema', () => {
    it('valida transação de compra/venda corretamente', () => {
      const ok = transactionInputSchema.safeParse({
        resource: 'Wood',
        type: 'buy',
        quantity: 500,
        unitPrice: 0.012,
      });
      expect(ok.success).toBe(true);
    });

    it('rejeita quantidade <= 0, preço negativo ou NaN', () => {
      expect(
        transactionInputSchema.safeParse({
          resource: 'Wood',
          type: 'sell',
          quantity: 0,
          unitPrice: 0.01,
        }).success
      ).toBe(false);
      expect(
        transactionInputSchema.safeParse({
          resource: 'Wood',
          type: 'buy',
          quantity: 10,
          unitPrice: -1,
        }).success
      ).toBe(false);
      expect(positivePriceSchema.safeParse(NaN).success).toBe(false);
      expect(positivePriceSchema.safeParse(Infinity).success).toBe(false);
      expect(positivePriceSchema.safeParse(0.05).success).toBe(true);
    });
  });
});
