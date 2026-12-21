# Korunan varlık bütünlüğü

Tarih: 21 Aralık 2026, Europe/Berlin

## Beklenen ve gözlenen

| Kontrol | Beklenen | Başlangıç | Bitiş |
| --- | --- | --- | --- |
| `/workspace` dal | `cursor/maltese-ui-catalog-76fd` | aynı | aynı |
| `/workspace` commit | `76c3d803` | `76c3d80373b93af45cd3fdf77642afae0372c5d6` | aynı |
| `/workspace` kirli yol | 185 | 185 | 185 |
| İzole 273 kirli yol | 82 | 82 | 82 |
| Ana DB SHA-256 | `a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7` | aynı | aynı |
| Hub DB SHA-256 | `820636ace51b876319e347987ac962e1c9ac914178fe8913897afa5510135c7b` | aynı | aynı |
| `BUZZARD_SALES_ENABLED` | `0` | `0` | `0` |
| `STOCK_BUY` | `BLOCKED` | `BLOCKED` | `BLOCKED` |

Ana DB: `/workspace/server/data/buzzard.db`  
Hub DB: `/tmp/buzzard-safe-forward-c293/server/data/buzzard.db`

## Yapılmayanlar

- `/workspace` yazılmadı
- Ana DB veya Hub DB yazılmadı
- `server.js` başlatılmadı
- Satış kilidi değiştirilmedi
- Push veya merge yapılmadı

Sonuç: PASS
