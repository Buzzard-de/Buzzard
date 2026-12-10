# Supplier adapter architecture

Research date: 3 December 2026 (Europe/Berlin). No supplier was registered. No live call was enabled. Research ids `sup-001` through `sup-085` are absent from `server/lib/supplier/supplierRegistry.js`.

## What is registered

`listSuppliers()` returns `mock`, `api-supplier-dry`, `xml-supplier-dry`, `csv-supplier-dry`, and `REAL-WHOLESALER-001`. Each has `canGoLive: false` and `ordersEnabled: false`. The API, XML, and CSV classes extend `DryRunSupplierAdapter`, which throws on a network fetch and returns a built-in sample from `fetchProductsDryRun`.

## Minimum interface for a real adapter

A later adapter must extend `BaseSupplierAdapter` and be registered only after the Phase 9 acceptance list is met. The methods already on the base class are the interface to reuse:

| Method | Required behavior before live use |
| --- | --- |
| `authenticate` | Resolve a secret from the environment or the admin secret store. Never log the secret. The current base method returns a fixed token and is not an authentication implementation. |
| `fetchProducts` | Return catalogue rows. Dry-run must not open a socket. |
| `fetchPrices` | Return purchase prices, separate from recommended retail prices. |
| `fetchStock` | Return a unit quantity or an explicit unknown. Do not turn unknown into 0. |
| `fetchAvailability` | Return a class or a date only when the source has no unit quantity. |
| `submitOrder` | Stay thrown until both sales flags are authorized. |
| `healthCheck` | Report reachability without placing an order. |

Cancellation and shipment retrieval are not on the base class. A supplier that documents them needs those methods added on the existing adapter, not a second adapter hierarchy. Libri ASR would be a shipment retrieval. No cancellation message is documented for the ten priority companies.

`normalizeProduct` must call `supplierProductNormalizer` so purchase and retail stay apart. The current base method returns `emptyProduct`.

## Controls that already block action

| Control | Effect |
| --- | --- |
| `BUZZARD_SALES_ENABLED` not `1` | `BaseSupplierAdapter.submitOrder` throws. `productionSafetyGate` treats `1` as unsafe. |
| `BUZZARD_SUPPLIER_ORDERS_ENABLED` not `1` | `supplierSafetyGate.isSupplierOrdersBlocked` is true. An operation whose name includes `order` is refused. |
| Live import | `assertSupplierOperation` rejects a non-dry-run import with "Live import blocked — dry-run only in Part 23". |
| `getSafetySnapshot` | `canConnectLive` is hard-coded false. |
| `DryRunSupplierAdapter.assertNetworkBlocked` | Outbound fetch throws `NETWORK_BLOCKED`. |
| Admin import of a live PIM row | `pimCorePlugin` asks `adminSafetyGate` before `runPipeline`. |

## Secrets, retries, and monitoring

Secrets for the catalog admin supplier store go through `supplierStore.setSupplierSecret`. The readiness connector reads `REAL_SUPPLIER_API_URL` and `REAL_SUPPLIER_API_KEY` or `SUPPLIER_API_KEY`. `createSupplierError` redacts secrets in details. None of these stores holds a Libri or BEHNCKE credential.

`shouldRetry` allows up to three attempts for errors marked retryable. The supplier import pipeline does not call it. There is no rate-limit setting on the adapter. Monitoring is the stage list and the supplier audit action. There is no alert when a feed stops.

`buildIdempotencyKey` hashes the request. It is not a stored lock, so a repeated dry-run is safe only because the dry-run does not write. A later live write must store the key before the write.

## Human approval

`goLiveApproval.js` records a commerce go-live request. It does not read `LIBRI_APPROVAL_DECISION.md` or `BEHNCKE_DATANORM_QUESTIONS.md`. A supplier adapter must not treat a go-live row as approval to connect. Libri remains `PENDING HUMAN APPROVAL`. BEHNCKE remains `NOT A REQUEST`.
