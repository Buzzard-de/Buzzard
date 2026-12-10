# Sandbox concurrency and idempotency audit

Research date: 3 December 2026 (Europe/Berlin). Evidence is `server/__tests__/batch21Concurrency.test.mjs` using `server/__tests__/fixtures/batch21SandboxWorker.cjs`. Each worker is a separate Node process. The database file is under the OS temp directory.

| Case | Processes | Result |
| --- | --- | --- |
| Same idempotency key, purchase 20 and 99 | 2 | One offer, one key, both results share `correlationId` and `offerId`. One result is `idempotent`. Shelf price 49. |
| Two keys, same supplier SKU | 2 | One offer row for that supplier. Two idempotency rows. The later commit updates the purchase amount. It does not insert a second row. |
| Second supplier, same EAN, USD | 1 after the pair | Second offer. No currency conversion. Shelf price 49. |
| Same EAN on two shelf rows | 2 | Both return `ambiguous_ean`. Offer count 0. |
| Lock held, then released | Parent plus 1 child | Child returns `ok: true` after busy retries. |
| `SIGKILL` after an uncommitted insert | 1 child | The interrupted offer is absent. A later import commits a different SKU. |

`runSandboxOfferImport` retries `SQLITE_BUSY` and `SQLITE_BUSY_SNAPSHOT` up to the attempt limit, with a short pause between attempts. The default limit is 5. The busy test used 8. A non-busy error is not retried.

The same-key test does not promise which amount wins. It promises the loser does not create a second offer or a second correlation id.

Remaining limit: this is one machine and a temp file. It is not a production deployment test.
