-- Blindagem RLS para public.nft_price_history (P1)
-- Garante que anon e authenticated não possam inserir/modificar/deletar preços de NFTs,
-- restringindo escrita exclusivamente para service_role (Edge Function sync-market-prices).

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'nft_price_history'
  ) THEN
    ALTER TABLE public.nft_price_history ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.nft_price_history FORCE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Allow public insert on nft_price_history" ON public.nft_price_history;
    DROP POLICY IF EXISTS "Allow service_role insert on nft_price_history" ON public.nft_price_history;

    REVOKE INSERT, UPDATE, DELETE ON public.nft_price_history FROM anon, authenticated;

    CREATE POLICY "Allow service_role insert on nft_price_history"
      ON public.nft_price_history FOR INSERT TO service_role WITH CHECK (true);
  END IF;
END $$;
