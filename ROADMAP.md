# Roadmap de Migração e Evolução (React + Vite)

## Decisão Arquitetural

**Migração Total para React + Vite**:
- **Motivação**: Melhorar a manutenibilidade, performance e escalabilidade do projeto.
- **Benefícios**:
  - Componentização modular.
  - Build mais rápido e eficiente.
  - Suporte a PWA.
  - Melhor experiência de desenvolvimento.

## Metas de Desenvolvimento

### Fase 1 - MVP React + Vite
- [x] Inicializar a nova estrutura do projeto usando React + Vite.
- [x] Implementar o componente modular da aba "Informações Básicas da Land" (exibindo moedas, diamantes, flores, nível, colheitas e animais via API).

### Fase 2 - Refatoração Completa do Legacy
- [x] Migrar e reorganizar todo o HTML, JS e CSS monolítico legados da aplicação para componentes isolados em React.
- [x] Implementar os seguintes componentes:
  - Tabela do Mercado / Portfólio
  - Filtros e Seleção de Ilha / Taxas
  - Resiliência por Proxies (Direct, Cloudflare Worker, CorsProxy)
  - Cotação do SFL & Conversor Rápido
  - Header & Navegação PWA

### Fase 3 - Conexão Dual de Endpoints (Patch Agosto 2026)
- [x] Implementar consumo do endpoint oficial autenticado (`https://api.sunflower-land.com/community/farms/{id}`) com cabeçalho `x-api-key`.
- [x] Manter fallback transparente para o agregador público (`https://sfl.world/api/v1.1/land/{id}`).
- [x] Implementar cache local por TTL em `localStorage` (10 minutos) e badges visuais de proveniência dos dados.

### Fase 4 - Blindagem de Segurança, Backend Autônomo & Resiliência PWA (Setembro 2026)
- [x] Bloqueio de repasse de `x-api-key` para proxy público (`corsproxy.io`) em falhas primárias.
- [x] Revogação de permissões `anon` para escrita em tabelas de preços no Supabase (restrito a `service_role`).
- [x] Desacoplamento de gravação no cliente e remoção de `window.supabase`.
- [x] Modularização do hook `useMarketData.js` em Facade + hooks especializados (`useAuthSync`, `useMarketPrices`, `useFarmProfile`).
- [x] Criação de Edge Function Deno (`sync-market-prices`) com agendamento horário via `pg_cron` e `pg_net`.
- [x] Eliminação do flash de recarregamento no PWA (`hadController` no `controllerchange`).
- [x] Utilitário de fallback gracioso para imagens com SVG (`handleImageError`) e substituição de emojis por sprites pixel-art oficiais.
- [x] Downsampling temporal de 88.25% no `localStorage` (7 dias horários + 83 dias diários consolidando 1 amostra/dia).

### Fase 5 - Blindagem Avançada de Segurança e Validação de Fronteira (Concluída em 17/12/2026)
- [x] [P0] Correção da precedência de chave em `sync-market-prices/index.ts` (uso estrito de `SUPABASE_SERVICE_ROLE_KEY`, alinhado ao RLS).
- [x] [P1] Blindagem RLS de `nft_price_history` via migration `20261217000000_fix_nft_price_history_rls.sql` + endurecimento de protocolo HTTPS e CORS no `proxy-sfl-api`.
- [x] [P2] Validação de Fronteira Estrita com Zod (`src/utils/validation.ts`) nos inputs de Farm ID / carteira `0x…` / username, API Key e modais de transação/preço médio.
- [x] [P2] Blindagem do armazenamento de API Key no cliente (`sessionStorage` padrão em `App.tsx`).

### Fase 6 - Finalização da Migração TypeScript, Higienização, Testes e Monitoramento de Offers/Flip (Concluída em 17/12/2026)
- [x] Extração e componentização modular completa da UI (`Header`, `FarmDashboard`, `MarketMoversCards`, `PriceChartModal`, `TradeableOrderbookPanel`, etc.).
- [x] Migração 100% TypeScript com 0 `@ts-nocheck`, erradicação de `: any` nos módulos críticos e remoção de dependências mortas (`i18next`/`react-i18next`) e proxy Cloudflare legado.
- [x] Calibração matemática dos Market Movers, amostragem de gráficos (`historyService.ts`) e remoção de emojis em `FarmDashboard.tsx`.
- [x] Suíte de testes unitários Vitest expandida (49 testes em `marketMath.test.ts`, `validation.test.ts` e `flipAndHistory.test.ts`).
- [x] Integração ao vivo com `GET /community/data?type=tradeable`, polling via `updatedAt`, busca por carteira `0x…` e painel de **Offers & Análise de Flip** (`TradeableOrderbookPanel.tsx` + `calculateFlipOpportunity`).

---

## ⚠️ Dívidas Técnicas & Erros Pendentes de Solução

### 1. [P2 - MÉDIA] Compilação PostCSS vs CDN do Tailwind CSS
- **Status:** [x] Resolvido / Concluído em 20/09/2026.
- **Resolução:** Removido o script `cdn.tailwindcss.com` de `index.html`. Instalado `tailwindcss@^3.4.17`, `postcss` e `autoprefixer` no build do Vite. Criados `tailwind.config.js` e `postcss.config.js` com o tema dark integrado (`#0f172a`, `#1e293b`), compilando os estilos em um bundle estático otimizado de 31.9 kB. Elimina 100% dos avisos de console, FOUC e overhead JIT no mobile.

### 2. [P2 - MÉDIA] Ponto Único de Falha (SPOF) em Hospedagem de Ícones
- **Status:** Mitigado (65 sprites locais em `public/assets/items/`, restando ~23 itens em fallback para CDN).
- **Mitigação Atual:** `getItemImageUrl` e `handleImageError` em `src/utils/imageFallback.ts` priorizam os assets locais empacotados, recorrem à CDN apenas se ausente e caem no `FALLBACK_SVG` sem loop.