---
tags:
  - sfl/api
  - documentation/endpoints
  - reference/react-architecture
  - security/api-key
atualizado: 2026-12-17
---

# 📡 SFL - Community API Reference & Arquitetura React

Documentação técnica das diretrizes oficiais da Community API do Sunflower Land (`https://sunflower-land.com/community-docs/`), endpoints públicos agregadores e estrutura de integração do **SflTrade**.

---

## 🔑 Diretrizes Oficiais da Community API Key

A API oficial da comunidade do Sunflower Land exige autenticação controlada via cabeçalho `x-api-key` (ou `Authorization: Bearer <token>` no proxy).

### 1. Requisitos para Emissão e Validade da API Key
- **Assinatura VIP Ativa:** O jogador deve possuir Gold Pass ou status VIP ativo na fazenda.
- **Nível do Bumpkin:** O Bumpkin da fazenda deve ter **nível 50 ou superior** (`Bumpkin Level 50+`).
- **Emissão:** Gerada na barra lateral da documentação oficial (`https://sunflower-land.com/community-docs`) enquanto logado no jogo.
- **Formato e Revogação Dinâmica:** Chave JWT iniciada com `sfl.ey...`. Se o VIP expirar ou a fazenda deixar de cumprir os requisitos, a API passa a retornar `401 Missing or invalid API key`.

### 2. Rate Limits & Boas Práticas (Throttling & Back-off)
- **Throttling por IP:** Aproximadamente **1 requisição a cada 5 segundos**, dobrando para **10 segundos** em caso de insistência.
- **Tratamento de Rate Limit (`HTTP 429`):** Ao receber `429 Too Many Requests`, interromper novas chamadas imediatamente e aplicar back-off exponencial com retry após no mínimo 10 segundos.
- **Política de Polling:** No endpoint de fazenda (`/community/farms/{id}`), armazenar `updatedAt` (timestamp do último save real) e pular o reprocessamento se não houver alteração.

### 3. Dumps Diários (`nightlyDump`)
- Para extração em massa ou varredura completa de fazendas, **não faça loops** em `/community/farms/{id}` nem pagine todo `/community/farms`.
- Consulte `GET /community/data?type=nightlyDump` (com `x-api-key`) para obter o manifesto dos arquivos (ex.: `*active.jsonl.gz`) e baixe o snapshot compactado diretamente do CDN, sem throttle.

---

## 🔗 Base URLs

| Ambiente / Serviço | Host Base | Finalidade |
| :--- | :--- | :--- |
| **Mainnet Oficial (Community API)** | `https://api.sunflower-land.com` | API Oficial da Comunidade (requer `x-api-key`) |
| **Portal / Docs Oficiais** | `https://sunflower-land.com/community-docs` | Documentação interativa e geração de `x-api-key` |
| **Economies API (Minigames)** | `https://economies-api.sunflower-land.com` | API de economias de minigames |
| **Agregador Comunitário** | `https://sfl.world/api` | API pública de mercado P2P, cotação e NFTs |
| **Proxy CORS (Atual)** | Supabase Edge Function `proxy-sfl-api` | Middleware privado que injeta `x-api-key` e contorna CORS (substituiu o Cloudflare Worker `sfltrade.asaphgabrielsousa.workers.dev` em 2026-10-04) |

---

## 📚 Catálogo Completo da Community API Oficial (`api.sunflower-land.com`)

Endpoints documentados em `https://sunflower-land.com/community-docs/`:

| ID | Método & Rota | Descrição | Parâmetros Principais |
| :--- | :--- | :--- | :--- |
| `list-farms` | `GET /community/farms` | Paginação por cursor de todas as fazendas | `limit`, `cursor` (query, opcionais) |
| `legacy-get-farms` | `POST /community/getFarms` | Busca em lote de até 100 fazendas (**legado/depreciado**) | `limit`, `cursor` |
| `get-farm` | `GET /community/farms/{id}` | Dados completos de uma fazenda | `id` (path, obrigatório): NFT id (`≤ 1.000.000.000`), account id (`> 1.000.000.000`) ou carteira `0x…` |
| `tradeable` | `GET /community/data?type=tradeable` | Preço floor, última venda, supply, ofertas/listagens (top 50) e histórico de 7 dias | `collection` (`collectibles \| wearables \| buds \| pets`), `id` (ambos obrigatórios) |
| `marketplace-activity` | `GET /community/data?type=marketplaceActivity` | Relatório diário agregado e por item do marketplace | `date` (query, opcional) |
| `marketplace-profile` | `GET /community/data?type=marketplaceProfile` | Histórico de trades, ordens abertas e parceiros de uma fazenda | `farmId` (query, obrigatório) |
| `list-auctions` | `GET /community/data?type=auctions` | Lista de leilões (cronograma, custo e supply) | — |
| `auction-results` | `GET /community/data?type=auctionResults` | Ranking e contagem de participantes de um leilão | `auctionId` (query, obrigatório) |
| `ticket-leaderboard` | `GET /community/data?type=ticketLeaderboard` | Ranking de tickets do capítulo atual + posição da fazenda | `farmId` (obrigatório), `limit` (opcional) |
| `marks-leaderboard` | `GET /community/data?type=marksLeaderboard` | Ranking semanal de Marks de facção + posição da fazenda | `farmId`, `date`, `limit` (opcionais) |
| `stats-leaderboard` | `GET /community/data?type=statsLeaderboard` | Top 100 fazendas por moedas, XP, colheitas, entregas e streaks | `board`, `date` (opcionais) |
| `pets` | `GET /community/data?type=pets` | Traços, nível, tabela de fetch e cronograma de wave de um Pet NFT | `id` (query, obrigatório) |
| `discord-announcements` | `GET /community/data?type=discordAnnouncements` | 20 anúncios mais recentes do Discord oficial | — |
| `list-raffles` | `GET /community/data?type=raffles` | Lista de rifas, janela, prêmios e custos de entrada | — |
| `raffle-results` | `GET /community/data?type=raffleResults` | Vencedores, entradas e participantes de uma rifa | `id` (query, obrigatório) |
| `nightly-dump` | `GET /community/data?type=nightlyDump` | Manifesto dos dumps diários (`*.jsonl.gz`) no CDN | — |

---

## 🎯 Endpoints Utilizados Atualmente no SflTrade

### 1. Cotação do SFL / FLOWER (`GET /v1.1/exchange`)
- **URL Completa:** `https://sfl.world/api/v1.1/exchange`
- **Retorno:** Preço do token em USD, POL/MATIC, BRL, EUR e SGD.

### 2. Preços P2P de Mercado (`GET /v1/prices`)
- **URL Completa:** `https://sfl.world/api/v1/prices`
- **Retorno:** Tabela de preços P2P para recursos e itens negociáveis do jogo.

### 3. Dados da Fazenda via Agregador Público (`GET /v1.1/land/{farm_id}`)
- **URL Completa:** `https://sfl.world/api/v1.1/land/{farm_id}`
- **Retorno:** Nível da ilha, inventário público e preferências (usado como fallback sem API Key).

### 4. Dados Oficiais Autenticados da Fazenda (`GET /community/farms/{id}`)
- **URL Completa:** `https://api.sunflower-land.com/community/farms/{id}`
- **Autenticação:** Cabeçalho `x-api-key: sfl.ey...` (suporta `id` numérico de NFT `≤ 1.000.000.000`, account id maior que isso ou endereço de carteira `0x…`).
- **Retorno Raiz:** `{ farm, id, nft_id, nftId, isBlacklisted, updatedAt }`, contendo o estado completo da fazenda, `bumpkin.experience`, inventário, colecionáveis e status VIP.

### 5. Cotações, Floor Price e Boosts de NFTs (`GET /v1/nfts`)
- **URL Completa:** `https://sfl.world/api/v1/nfts`
- **Autenticação:** Nenhuma (endpoint público do agregador `sfl.world`).
- **Alternativa Oficial:** `GET https://api.sunflower-land.com/community/data?type=tradeable` (por item individual; ver [NFT_Pricing_API.md](./NFT_Pricing_API.md)).

---

## 🧩 Arquitetura de Estado e Serviços no Front-end

A camada de serviços (`src/services/api.ts`) gerencia a resiliência e a comunicação com os endpoints:

1. **`fetchWithFallback(url, options)`:** Roteia chamadas protegidas via proxy privado (Supabase Edge Function `proxy-sfl-api`), com contingência para fetch direto / proxy secundário quando aplicável.
2. **`fetchOfficialFarmData(farmId, apiKey)`:** Constrói a requisição oficial para `https://api.sunflower-land.com/community/farms/${farmId}` enviando `x-api-key` e `Authorization: Bearer <apiKey>`.
3. **`fetchFarmDataSmart({ farmId, apiKey, forceRefresh })`:** Orquestrador com cache local (`sfl_cache_*`) por TTL de 10 minutos; prioriza a API Oficial quando há chave válida e aplica fallback automático para `sfl.world` em caso de falha.
