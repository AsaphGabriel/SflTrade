-- Concede privilégios DDL de INSERT/SELECT e uso de sequences explicitamente para service_role
-- nas tabelas de histórico de mercado (necessário junto às policies RLS para a Edge Function sync-market-prices).

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT ON TABLE public.token_price_history TO service_role;
GRANT SELECT, INSERT ON TABLE public.resource_price_history TO service_role;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'nft_price_history'
  ) THEN
    GRANT SELECT, INSERT ON TABLE public.nft_price_history TO service_role;
  END IF;
END $$;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
