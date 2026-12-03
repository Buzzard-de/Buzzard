# Supplier adapter contract

Research date: 3 December 2026 (Europe/Berlin). This contract describes the existing `BaseSupplierAdapter` and the gaps around it. No method was added. No research id was registered. No live adapter was created.

## Already on the base class

| Need | Method today | Live behavior today |
| --- | --- | --- |
| Catalogue | `fetchProducts` | Returns an empty list. The dry-run subclass throws on the network call and serves a built-in sample from `fetchProductsDryRun`. |
| Price | `fetchPrices` | Returns an empty list. |
| Stock | `fetchStock` | Returns an empty list. |
| Availability | `fetchAvailability` | Returns an empty list. A class or a date belongs here, not in `fetchStock`. |
| Order | `submitOrder` | Throws while `BUZZARD_SALES_ENABLED` is not `1`. The safety gate also blocks an operation whose name contains `order` unless both sales flags are on. |
| Authentication | `authenticate` | Returns a fixed token. It does not read a secret. |
| Health | `healthCheck` | Returns ok without a network call on the base class. The dry-run subclass reports `networkBlocked`. |
| Normalize | `normalizeProduct` | Returns `emptyProduct`. It does not call `supplierProductNormalizer`. |

## Not on the base class

| Need | Contract for a later addition | This batch |
| --- | --- | --- |
| Cancellation | `cancelOrder` must throw the same sales-lock error as `submitOrder` until both flags are authorized. A repeated cancel of one order id is a no-op. | Not added. |
| Shipment status | `fetchShipments` returns notices for a known order id. An unknown order id is an unmatched notice and does not change stock. | Not added. |
| Rate limit | The adapter reports the supplier's published limit. No priority supplier publishes one. | Not added. |
| Retry | `shouldRetry` in `supplierErrors.js` allows three attempts for errors marked retryable. The import pipeline does not call it. A retry must reuse the idempotency key. | Not wired. |
| Idempotency | `buildIdempotencyKey` hashes supplier, action, and payload. A live write must store the key before the write. Dry-run only returns it. | Unchanged. |
| Audit | Supplier actions and PIM import stages already exist. A live call must write one of them with the key, the result, and no secret. | Unchanged. |
| Secrets | `supplierStore.setSupplierSecret` and the readiness connector environment variables exist. Secrets stay out of logs through `redactSecrets`. | No research credential stored. |
| Human approval | `goLiveApproval.js` is a commerce go-live row. It does not read the Libri decision or the BEHNCKE question list. An adapter must not treat that row as supplier approval. | Unchanged. |
| Live authorization | `getSafetySnapshot` sets `canConnectLive` false. Both `BUZZARD_SALES_ENABLED` and `BUZZARD_SUPPLIER_ORDERS_ENABLED` must be authorized in a separate change. | Unchanged. |

A future adapter extends `BaseSupplierAdapter` and is registered only under a non-research id after `PHASE_9_ACCEPTANCE_CRITERIA.md` is met. The 85 research ids stay outside `SUPPLIER_DEFINITIONS`.
