import { z } from 'zod';

const WALLET_REGEX = /^0x[a-fA-F0-9]{40}$/;
const NUMERIC_ID_REGEX = /^\d{1,18}$/;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{2,32}$/;

export type FarmQueryKind = 'id' | 'wallet' | 'username';

export const farmQuerySchema = z
  .string()
  .trim()
  .min(1, 'Informe um Farm ID, username ou carteira 0x.')
  .refine(
    (val) => NUMERIC_ID_REGEX.test(val) || WALLET_REGEX.test(val) || USERNAME_REGEX.test(val),
    'Formato inválido. Use Farm ID numérico, username (2–32 chars) ou endereço 0x…'
  );

export function classifyFarmQuery(raw: string | number): { value: string; kind: FarmQueryKind } | null {
  const parsed = farmQuerySchema.safeParse(String(raw ?? ''));
  if (!parsed.success) return null;
  const value = parsed.data;
  if (WALLET_REGEX.test(value)) return { value, kind: 'wallet' };
  if (NUMERIC_ID_REGEX.test(value)) return { value, kind: 'id' };
  return { value, kind: 'username' };
}

export const apiKeySchema = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || (val.startsWith('sfl.') && val.length >= 16),
    'API Key oficial deve começar com "sfl." (gerada na Community API).'
  );

export const transactionInputSchema = z.object({
  resource: z.string().trim().min(1, 'Selecione um recurso ou NFT.'),
  type: z.enum(['buy', 'sell']),
  quantity: z
    .number()
    .finite('Quantidade inválida.')
    .positive('Quantidade deve ser maior que zero.')
    .max(1_000_000_000, 'Quantidade excede o limite permitido.'),
  unitPrice: z
    .number()
    .finite('Preço unitário inválido.')
    .positive('Preço unitário deve ser maior que zero.')
    .max(1_000_000_000, 'Preço unitário excede o limite permitido.'),
});

export const positivePriceSchema = z
  .number()
  .finite('Valor numérico inválido.')
  .positive('Valor deve ser maior que zero.')
  .max(1_000_000_000, 'Valor excede o limite permitido.');
