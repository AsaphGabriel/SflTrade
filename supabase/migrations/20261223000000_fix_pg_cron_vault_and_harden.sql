-- Corrige invoke_sync_market_prices para ler decrypted_secret do Vault (em vez do ciphertext 'secret'),
-- fixa search_path, aumenta timeout_milliseconds para 30s e revoga EXECUTE de roles públicos.

CREATE OR REPLACE FUNCTION public.invoke_sync_market_prices()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, vault
AS $$
DECLARE
    v_token TEXT;
BEGIN
    SELECT decrypted_secret INTO v_token
    FROM vault.decrypted_secrets
    WHERE name = 'cron_service_token';

    IF v_token IS NULL OR length(trim(v_token)) = 0 THEN
        RAISE EXCEPTION 'Vault secret cron_service_token not found';
    END IF;

    PERFORM net.http_post(
        url := 'https://atiumxglieipioqmnrbd.supabase.co/functions/v1/sync-market-prices',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || trim(v_token)
        ),
        timeout_milliseconds := 30000
    );
END;
$$;

REVOKE ALL ON FUNCTION public.invoke_sync_market_prices() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.invoke_sync_market_prices() TO postgres, service_role;
