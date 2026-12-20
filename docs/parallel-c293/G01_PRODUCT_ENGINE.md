# G01 Product Engine — parallel completion

Group: G01 Product Engine  
Branch: `cursor/g01-product-engine-c293`  
Worktree: `/tmp/buzzard-parallel-c293/g01-product`  
Contract: `/tmp/buzzard-parallel-c293/contracts/API_CONTRACT.md`  
Live status: **NOT LIVE** (`live: false`, `dryRun: true`)  
Sales: closed. Stock buy: **BLOCKED**.

This wave finishes local Product Engine behavior that does not need live APIs or a database schema change.

## Completed files

Modified:

- `lib/product-engine/index.ts`
- `lib/product-engine/registry.ts`
- `lib/product-engine/security.ts`
- `lib/product-engine/service.ts`
- `lib/product-engine/status.ts`
- `lib/product-engine/validation.ts`

Added:

- `lib/product-engine/result.ts`
- `lib/product-engine/identifiers.ts`
- `lib/product-engine/lifecycle.ts`
- `lib/product-engine/categories.ts`
- `lib/product-engine/attributes.ts`
- `lib/product-engine/management.ts`
- `lib/product-engine/productEngine.completion.test.ts`
- `lib/product-engine/vitest.completion.config.ts`
- `docs/parallel-c293/G01_PRODUCT_ENGINE.md`

Existing exports remain available. New envelope APIs sit beside them.

## Modules

| Area | What is now local and working |
| --- | --- |
| Product data management | Create, read, update, list, search, archive, and remove DRAFT/ARCHIVED records in the in-memory registry. Duplicate SKU/EAN is detected. SKU/EAN indexes are rewritten on upsert. |
| Product validation | Required identity, SKU format, brand, category, supplier offers, price, currency, stock, weight, dimensions, EAN format, attributes, images, SEO, translations. Catalog EAN checksum mismatches stay warnings because current fixture EANs are not GS1-valid. |
| Product lifecycle | Expanded transitions, same-status idempotency, activation blocked when validation fails, archive path, stock-driven status left intact. |
| Product categories | Known-category lookup against the local category tree, lineage check that accepts catalog `category_ids` parent links, assignment API. |
| Product attributes | Read/write/merge/remove on `technicalData`, key/value checks, category-recommended attribute warnings. |
| Error handling | Public safe APIs return `{ ok, code, live: false, dryRun: true, data?, error? }`. Missing products and illegal transitions no longer fail silently on the envelope path. |

## API integration status

- In-process TypeScript facade: local registry, category JSON, and existing engine helpers.
- Cross-engine identity fields remain `sku`, `ean`, `productId`.
- No new HTTP routes. Coordinator owns `server/server.js`.
- No `buzzard.db` access. No `server/lib/db.js` change.
- PIM persistence and live supplier feeds are still external to this group.

Safe envelope examples: `createProductSafe`, `updateProductSafe`, `getProductSafe`, `setProductStatusSafe`, `assignProductCategorySafe`, `setProductAttributesSafe`, `validateProductSafe`.

Legacy functions such as `createProduct`, `updateProduct`, `setProductStatus`, `getProduct`, and `validateProduct` keep their previous return shapes.

## Test results

Requested command:

```bash
npx vitest run lib/product-engine/productEngine.completion.test.ts
```

Result: Vitest started, then reported **No test files found**. Root `vitest.config.ts` includes only `server/__tests__/**/*.test.mjs`. That file is coordinator-owned and was not edited.

Verified command:

```bash
npx vitest run --config lib/product-engine/vitest.completion.config.ts lib/product-engine/productEngine.completion.test.ts
```

Result: **18 passed / 18**. The suite isolates the in-memory registry and does not open `buzzard.db`.

## Security status

- `live` is always `false`.
- Client patches cannot change status, price, stock, SKU, or supplier offers.
- Client technical data is limited to safe keys and primitive values.
- Category assignment from the client is accepted only when lineage validation passes.
- No payment, order, supplier purchase, stock purchase, or shipping label.
- `BUZZARD_SALES_ENABLED` remains closed for this wave. Stock buy stays blocked.

## Missing work

- Persistent PIM/DB writes.
- HTTP admin/product routes for the new envelope APIs.
- Live supplier ingestion.
- GS1-correct catalog EANs (data issue; checksum is a warning).
- Root Vitest include for `lib/product-engine/**/*.test.ts` (coordinator).

## External dependencies

- Local category tree: `data/buzzard_categories.json`
- Optional catalog seed: `data/buzzard_products.json` (not loaded when tests isolate the registry)
- PIM normalizer for supplier ingest, unchanged
- Live supplier APIs, TecDoc, and production DB: **EXTERNAL ACCESS REQUIRED**
- Sales, payment, and stock buy: blocked

## Percentages

- Code: **86%** of local Product Engine scope for data, validation, lifecycle, categories, and attributes
- Integration: **42%** — in-process facade and JSON catalogs only
- Live: **0% / NOT LIVE**

Overall label: local completion tests passed. The engine is **not** `COMPLETE AND VERIFIED` for production integration, and it is **not LIVE**.
