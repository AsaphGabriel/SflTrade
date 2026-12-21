import { useState, useCallback, useRef, useEffect } from 'react';
import { resolveFarmIdFromUsername, fetchFarmDataSmart } from '../services/api';
import type { NormalizedFarmData, NormalizedFarmLand } from '../services/api';
import { classifyFarmQuery, apiKeySchema } from '../utils/validation';

export default function useFarmProfile(onFarmLoaded?: (land: NormalizedFarmLand) => void) {
  const [farmData, setFarmData] = useState<NormalizedFarmData | null>(null);
  const farmInitializedRef = useRef(false);

  const searchFarm = useCallback(async (query?: string | number, apiKeyOverride?: string | null, forceRefresh: boolean = false) => {
    if (query === undefined || query === null || String(query).trim() === '') return;
    const classified = classifyFarmQuery(query);
    if (!classified) {
      console.warn(`[FarmSearch] Consulta inválida rejeitada na fronteira Zod: '${query}'`);
      return;
    }

    let landId: string | number = classified.value;
    const rawApiKey = apiKeyOverride ?? (sessionStorage.getItem('sfl_api_key') || localStorage.getItem('sfl_api_key') || '');
    const keyValidation = apiKeySchema.safeParse(rawApiKey);
    const apiKeyToUse = keyValidation.success ? keyValidation.data : '';

    // Endereços 0x… e IDs numéricos vão direto para a API oficial (/community/farms/{id});
    // apenas usernames precisam de resolução via sfl.world.
    if (classified.kind === 'username') {
      const resolvedId = await resolveFarmIdFromUsername(classified.value);
      if (resolvedId) {
        landId = resolvedId;
      } else {
        console.warn(`[FarmSearch] Não foi possível encontrar Farm ID para o nick '${classified.value}'`);
        return;
      }
    }

    try {
      const normalizedData = await fetchFarmDataSmart({
        farmId: landId,
        apiKey: apiKeyToUse,
        forceRefresh
      });

      if (normalizedData && normalizedData.land) {
        const land = normalizedData.land;
        if (onFarmLoaded) {
          onFarmLoaded(land);
        }
        setFarmData(normalizedData);
      } else {
        setFarmData(null);
      }
    } catch (err: unknown) {
      console.error('[FarmSearch] Erro ao carregar dados da fazenda:', err);
      setFarmData(null);
    }
  }, [onFarmLoaded]);

  useEffect(() => {
    const savedFarm = localStorage.getItem('sfl_farm_id');
    if (savedFarm && !farmInitializedRef.current) {
      farmInitializedRef.current = true;
      searchFarm(savedFarm);
    }
  }, [searchFarm]);

  return { farmData, setFarmData, searchFarm };
}
