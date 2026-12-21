# G01 Product Engine — final completion wave

Group: G01 Product Engine  
Branch: `cursor/g01-product-final-c293`  
Worktree: `/tmp/buzzard-final-c293/g01-product`  
Contract: `/tmp/buzzard-final-c293/contracts/WAVE2_CONTRACT.md`  
Live status: **NOT LIVE** (`live: false`, `dryRun: true`)  
Sales: closed. Stock buy: **BLOCKED**.

Wave-1 Product Engine files stay in place. This wave closes isolated persistence, dry-run HTTP, and local bridges.

## Files

Added:

- `lib/product-engine/finalWaveEnvelope.js`
- `lib/product-engine/finalWaveIdentifiers.js`
- `lib/product-engine/finalWaveCategories.js`
- `lib/product-engine/finalWaveAttributes.js`
- `lib/product-engine/finalWaveValidation.js`
- `lib/product-engine/finalWaveLifecycle.js`
- `lib/product-engine/finalWaveStore.js`
- `lib/product-engine/finalWaveRuntime.js`
- `lib/product-engine/finalWaveHttp.js`
- `lib/product-engine/finalWavePimBridge.js`
- `lib/product-engine/finalWaveSupplierBridge.js`
- `lib/product-engine/finalWaveInventoryBridge.js`
- `lib/product-engine/finalWaveMarketplaceExport.js`
- `lib/product-engine/productEngine.finalWave.test.ts`
- `lib/product-engine/vitest.finalWave.config.ts`
- `server/plugins/finalWaveG01ProductPlugin.js`
- `docs/final-c293/G01_PRODUCT_ENGINE.md`

Unchanged: wave-1 TypeScript engine, `server/server.js`, `server/lib/db.js`, `server/lib/finalWave/**`, `package.json`.

## Modules

| Area | Behavior |
| --- | --- |
| Isolated store | SQLite through `server/lib/finalWave/isolatedStore.js`. Default path `/tmp/buzzard-final-c293/isolated-db/g01-product.sqlite`. `buzzard.db` and protected roots are refused. |
| HTTP plugin | `finalWaveG01ProductPlugin.js` registers `/api/final-wave/products` list/get/create/update/validate/lifecycle/category/attributes plus read-only PIM/offers/availability/marketplace routes. |
| PIM bridge | Maps local records onto `PimProduct`, `PimProductDetail`, `ProductCatalogPimProductRow`, and `normalizeCanonicalProduct`. `persistedToPim: false`. |
| Supplier bridge | Reads local offers and selects a dry-run supplier. Tests also call `selectBestSupplier` and `selectSupplierForOffer`. Stock buy stays blocked. |
| Inventory bridge | Prefers G03 persistent inventory when that isolated store has the product (`source: g03-persistent-inventory`). Falls back to isolated product/offer stock when G03 has no matching record. Tests also call inventory-engine `applyLocalSupplierStockUpdate` and `getStockAvailability`. WMS DB is not opened. |
| Marketplace export | Builds a sandbox listing payload with `published: false`, `live: false`, `dryRun: true`. |

## API status

Plugin routes, all dry-run:

- `GET/POST /api/final-wave/products`
- `GET/PATCH/PUT /api/final-wave/products/:id`
- `POST /api/final-wave/products/validate`
- `POST /api/final-wave/products/:id/validate`
- `POST /api/final-wave/products/:id/lifecycle`
- `POST /api/final-wave/products/:id/category`
- `GET/POST /api/final-wave/products/:id/attributes`
- `GET /api/final-wave/products/:id/pim`
- `GET /api/final-wave/products/:id/offers`
- `GET /api/final-wave/products/:id/availability`
- `GET /api/final-wave/products/:id/marketplace`

This group does not edit `server/server.js`. Coordinator mounts the plugin.

## Tests

```bash
env -u BUZZARD_DB_PATH BUZZARD_SALES_ENABLED=0 STOCK_BUY=BLOCKED \
  npx vitest run --config lib/product-engine/vitest.finalWave.config.ts
```

Wave-1 suite remains included. Isolated store tests refuse protected catalogs.

## Security

- Responses keep `live: false` and `dryRun: true`.
- Client updates cannot change status, price, stock, SKU, or supplier offers.
- Purchase, payment, order, label, publish, and stock buy routes return 403.
- No `buzzard.db` open. No live paid API.

## Missing work

- Coordinator mount of the plugin in the integrated server.
- Live PIM writes.
- Live supplier feeds and marketplace publish.
- Root Vitest include remains coordinator-owned.

## External dependencies

- Isolated SQLite via coordinator `isolatedStore.js`
- Local category JSON
- Existing PIM canonical model (mapping only)
- Live PIM, supplier, marketplace, and production DB: **EXTERNAL ACCESS REQUIRED**
