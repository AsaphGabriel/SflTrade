---
tags:
  - sfl/nfts
  - documentation/api
  - reference/pricing
  - collectibles/wearables
atualizado: 2026-12-17
---

# 🎨 SFL - Documentação de Preços de NFTs, Floor Price & Endpoint `tradeable`

Documentação técnica das duas fontes para cotações (*floor price*), histórico de vendas e dados de mercado de NFTs/itens negociáveis no Sunflower Land:
1. **API Oficial (`api.sunflower-land.com`):** `GET /community/data?type=tradeable` (visão ao vivo por item individual).
2. **Agregador Comunitário (`sfl.world`):** `GET /api/v1/nfts` (catálogo consolidado usado atualmente no SflTrade para valoração em lote).

---

## 1. Endpoint Oficial: `GET /community/data?type=tradeable`

Documentado oficialmente em `https://sunflower-land.com/community-docs/#/endpoints/tradeable`.

| Atributo | Descrição |
| :--- | :--- |
| **URL** | `https://api.sunflower-land.com/community/data?type=tradeable` |
| **Método HTTP** | `GET` |
| **Autenticação** | Obrigatória via `x-api-key` (VIP ativo + Bumpkin Nível 50+) |
| **Rate Limit** | ~1 requisição a cada 5 segundos por IP (dobra para 10s se insistir; retorna `429`) |
| **Moeda** | Todos os preços são expressos em **FLOWER** (preço unitário) |

### Parâmetros de Query

| Parâmetro | Tipo | Obrigatório | Descrição |
| :--- | :--- | :--- | :--- |
| `collection` | `string` | Sim | Coleção do item: `collectibles`, `wearables`, `buds` ou `pets` |
| `id` | `integer` | Sim | ID do item na coleção (`>= 0`; para `buds` e `pets`, é o NFT id; para `collectibles` e `wearables`, é o item id do jogo) |

### Estrutura de Resposta Oficial (`data`)

```json
{
  "data": {
    "id": 601,
    "collection": "collectibles",
    "floor": 0.0098,
    "lastSalePrice": 0.0102,
    "supply": 172625521,
    "isActive": true,
    "isVip": false,
    "offerCount": 34,
    "listingCount": 52,
    "offers": [
      {
        "tradeId": "66f2c1a4d4b2a10012a3f901",
        "sfl": 0.0095,
        "quantity": 1000,
        "offeredById": 121500,
        "offeredAt": 1756100000000,
        "type": "instant"
      }
    ],
    "listings": [
      {
        "id": "66f2c1a4d4b2a10012a3f902",
        "sfl": 0.0098,
        "quantity": 500,
        "listedById": 98211,
        "listedAt": 1756101000000,
        "type": "instant"
      }
    ],
    "history": {
      "sales": [
        {
          "id": "66f2c1a4d4b2a10012a3f903",
          "sfl": 0.0102,
          "quantity": 250,
          "itemId": 601,
          "collection": "collectibles",
          "fulfilledAt": 1756102000000,
          "fulfilledBy": { "id": 98211, "username": "gordy" },
          "initiatedBy": { "id": 121500 },
          "source": "listing"
        }
      ],
      "history": {
        "totalSales": 1078763,
        "totalVolume": 3541962.54,
        "lastSale": { "sfl": 0.0102, "soldAt": 1756102000000 },
        "dates": {
          "2026-08-26": {
            "date": "2026-08-26",
            "low": 0.0091,
            "high": 0.0121,
            "volume": 1842.31,
            "sales": 640
          }
        }
      }
    }
  }
}
```

### Notas e Regras Oficiais do `tradeable`
- **`offers` e `listings`:** Retornam até as **50 melhores** ordens abertas de cada lado (`type: "instant"` para trades off-chain e `"onchain"` para liquidados na Polygon). `offerCount` e `listingCount` trazem os totais.
- **`history`:** Traz os últimos **7 dias** em `dates` (`low`, `high`, `volume`, `sales`), as **10 vendas mais recentes** em `sales`, além de `totalSales` e `totalVolume` vitalícios.
- **`supply`:** É `1` para `buds` e `pets`, e omitido para recursos negociáveis sem oferta fixa.
- **`isVip` / `isActive`:** `isVip` marca itens restritos a jogadores VIP; `isActive: false` indica itens existentes que ainda não podem ser negociados.
- **Uso em lote:** Como há throttle de ~1 req/5s, a documentação oficial recomenda buscar apenas os itens de interesse (ou usar `marketplaceActivity` para visão diária agregada) em vez de varrer todo o catálogo.
- **Erros documentados:** `400` (parâmetros inválidos/ausentes), `401` (API key ausente, inválida ou fazenda sem VIP/nível 50+), `404` (item não negociável ou inexistente na coleção), `429` (rate limit).

---

## 2. Agregador Comunitário: `GET https://sfl.world/api/v1/nfts`

Usado pelo **SflTrade** para obter todo o catálogo de uma vez sem consumir o rate limit da API oficial.

| Atributo | Descrição |
| :--- | :--- |
| **Endpoint Direto** | `https://sfl.world/api/v1/nfts` |
| **Método HTTP** | `GET` |
| **Autenticação** | Nenhuma (Endpoint público) |
| **Frequência de Atualização** | Periódica (~15 a 30 minutos via indexador on-chain) |

### Estrutura de Resposta (JSON)

```json
{
  "collectibles": [ ... ],
  "wearables": [ ... ],
  "updatedAt": 1788217170091
}
```

Tanto `collectibles` quanto `wearables` compartilham o mesmo schema:

| Campo | Tipo | Descrição | Exemplo |
| :--- | :--- | :--- | :--- |
| `id` | `number` | ID único do item NFT no Sunflower Land | `1205`, `2129`, `523` |
| `name` | `string` | Nome legível do NFT | `"Chef Bear"`, `"Stone Beetle"` |
| `floor` | `number` | Menor preço de venda ativo no marketplace | `0.0023`, `0.1`, `2.5` |
| `lastSalePrice` | `number` | Valor da última venda confirmada on-chain | `0.0022`, `0.1158` |
| `supply` | `number` | Quantidade total em circulação | `17073`, `446` |
| `collection` | `string` | `"collectibles"` ou `"wearables"` | `"collectibles"` |
| `have_boost` | `number` | Flag de bônus (`1` = tem boost, `0` = decorativo) | `1`, `0` |
| `boost_text` | `string` | Descrição do efeito/buff do item | `"+0.1 Stone"` |

---

## 💡 Fluxo de Valoração no SflTrade

```mermaid
flowchart TD
    A[API Oficial da Fazenda: api.sunflower-land.com] --> B[Extrai farm.inventory, collectibles e wardrobe]
    C[Catálogo em lote: sfl.world/api/v1/nfts] --> D[Mapeia id / name -> floor price]
    E[Detalhe ao vivo opcional: /community/data?type=tradeable] --> D
    B & D --> F[Valoração Total de NFTs]
    F --> G[Conversão por Cotação USD / BRL]
```
