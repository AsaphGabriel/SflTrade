---
atualizado: 2026-12-17
---

# Documentação: Mapeamento da API Oficial Sunflower Land

Esta documentação descreve o mapeamento da estrutura JSON recebida da API Oficial (`api.sunflower-land.com`) vs o agregador público (`sfl.world`), e como o `SflTrade` extrai essas informações.

## Como funciona a Orquestração (Dual-API)

O sistema está configurado para **sempre preferir a API Oficial** se a API Key (`sfl.ey...`) for fornecida.
O fluxo no arquivo `src/services/api.ts` (`fetchFarmDataSmart`) funciona assim:
1. Checa se o usuário forneceu uma API Key válida (iniciada com `sfl.`).
2. Se sim, chama `GET https://api.sunflower-land.com/community/farms/{id}` através do proxy seguro (Supabase Edge Function `proxy-sfl-api`, que substituiu o Cloudflare Worker em 2026-10-04) via `fetchOfficialFarmData`.
3. Se a chave estiver ausente, expirar (`401` quando VIP/nível 50+ deixa de valer), ou a API oficial falhar, o código **automaticamente** faz fallback para `sfl.world/api/v1.1/land/{farmId}` (`fetchPublicLandData`).

---

## Metadados na Raiz da Resposta Oficial (`/community/farms/{id}`)

Além do objeto `farm`, a resposta oficial inclui metadados úteis na raiz:

| Campo Raiz | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | `number` | Account ID da fazenda |
| `nft_id` / `nftId` | `number` | NFT ID da fazenda (quando vinculada) |
| `isBlacklisted` | `boolean` | Indica se a conta está em blacklist |
| `updatedAt` | `string` (ISO 8601) | Timestamp do último save real (permite pular reprocessamento quando não mudou) |
| `farm` | `object` | Estado completo da fazenda |

---

## Mapeamento de Dados (`normalizeFarmResponse` em `src/services/api.ts`)

### 1. Dados Financeiros (Moedas, Gemas, etc.)
Na API Oficial, os dados da fazenda ficam dentro da raiz `farm`.

| Dado | JSON Oficial (`api.sunflower-land.com`) | Como extraímos no SflTrade |
| :--- | :--- | :--- |
| **Moedas (Coins)** | `farm.coins` | `f.coins` |
| **Saldo SFL / FLOWER** | `farm.balance` | `parseFloat(f.balance)` |
| **Gemas (Gems)** | `farm.inventory["Gem"]` | `f.inventory?.Gem` |
| **Marcas (Marks)** | `farm.inventory["Mark"]` | `f.inventory?.Mark` |
| **Charme (Love Charm)** | `farm.inventory["Love Charm"]` | `f.inventory?.['Love Charm']` |
| **Alegria (Cheer)** | `farm.inventory["Cheer"]` | `f.inventory?.Cheer` |

### 2. Dados da Ilha e Perfil
| Dado | JSON Oficial | SflTrade |
| :--- | :--- | :--- |
| **Tipo de Ilha** | `farm.island.type` | `f.island.type` |
| **Status VIP** | `farm.inventory["Gold Pass"]` / `farm.vip` | `Boolean(f.inventory?.['Gold Pass'])` / `f.vip` |
| **Inventário / NFTs** | `farm.inventory`, `farm.collectibles`, `farm.wardrobe` | Unificados em `fullInventory` em `normalizeFarmResponse` |

### 3. Dados do Personagem (Bumpkin)
| Dado | JSON Oficial | Tratamento no SflTrade |
| :--- | :--- | :--- |
| **Experiência (XP)** | `farm.bumpkin.experience` | Número acumulado (ex: `26226477.98`) |
| **Nível (Level)** | ❌ *Não vem pronto na API Oficial* | Calculado localmente em `src/services/api.ts` via `getBumpkinLevel(f.bumpkin.experience)` |
