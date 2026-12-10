# Batch 20 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`, starting from `c07264b0`. The work tree matched that commit. No second pull request.

## What was verified

The memory offer flow keeps a 49 EUR shelf price while two suppliers store 20 EUR and 22 USD. Unknown VAT stays null. Known 0 stays 0. Exempt without evidence is rejected. Research ids, including `SUP-041`, are rejected. An unknown supplier id is rejected. A repeated idempotency key returns the same correlation id and does not apply a later purchase amount. A simulated failure stores no offer, and the same key can continue. An EAN that matches two fixture products returns `ambiguous_ean` and writes no offer.

The live file was read after the tests. It still has no `supplier_offers`, `market_prices`, or `vat_overrides` table, 1 PIM product, and 26 legacy products.

## What was changed in the isolated flow

The idempotency row is now written inside the same immediate transaction as the offer. A recommended amount and recommended currency are validated. More than one product with the same EAN fails closed. A research id matches `sup-###` without regard to case.

## Supplier conclusion

No supplier is ready for a parser or for live integration. Libri names more channels than Kaemingk, SPECK, or BEHNCKE. That is a preparation order, not an approval. Libri stays `PENDING HUMAN APPROVAL`. The TXT versus CSV discrepancy stays unresolved.

Phase 9 completion stays 0 percent.
