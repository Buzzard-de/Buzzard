# Batch 16 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`. This batch continues PR #521. It does not open a second pull request.

Baseline at `0e6990f7`: 85 candidates, all `PARTIALLY_VERIFIED`, 29 manufacturer and direct B2B companies, 4 with a named product file or message, 57 of 57 mains, 8 single-candidate mains. No supplier was connected. The sales lock was closed.

## What this batch did

No candidate was added. No candidate was upgraded. No production file was edited. The sales lock, the live supplier registry, the category tree, and the database were not changed. No supplier was contacted and no file was downloaded.

The work is an audit of the three existing import pipelines, a Libri channel mapping, the VAT data flow, the adapter boundary, a ten-company gap matrix, and Phase 9 acceptance criteria. Phase 9 is not complete.

## Counts

| Item | Count |
| --- | --- |
| Candidates | 85 |
| New this batch | 0 |
| `PARTIALLY_VERIFIED` | 85 |
| `VERIFIED` | 0 |
| Manufacturer and direct B2B | 29 |
| Named product file or message | 4 |
| Mains covered | 57 of 57 |
| Mains with one candidate | 8 |

## Pipelines

Reuse `server/lib/supplier/supplierImportPipeline.js` as the entry. It is a dry-run shell, it calls the safety gate, and it does not publish. When persistence is later allowed, the write goes through `server/lib/pim/importPipeline.js`. The supplier module already imports that file and does not call it.

Do not send supplier files through `server/lib/importPipeline.js`. That catalog path writes immediately, turns a missing or zero VAT rate into 19, and can store a selling price as the purchase price. Its retry looks for a raw record that the log never saved.

## VAT paths that still default

- `productValidator.js`: omitted `vat_rate` becomes 19.
- Catalog import: `base.vat_rate || 19`, so a stored 0 becomes 19.
- `cartCheckout.js`: an unknown country, and an empty country coerced to DE, becomes 19.
- `taxProvider.calculateTax`: an omitted country defaults to DE. A passed unknown country blocks.
- PIM validation and Product Core do not read VAT, so publication is not blocked by a missing rate.
- Product Core stores one price and no purchase price.

## Libri and Phase 9

ONIX, the hourly inventory feed, XML orders, ASR, EANCOM, and Libri.Direkt stay separate. TXT versus CSV stays unresolved. Libri stays `PENDING HUMAN APPROVAL`. BEHNCKE dropshipping stays `NOT_AVAILABLE` and the question list stays unapproved.

All 85 candidates are externally blocked. None is software-ready, tested against its own file, or production-ready. The acceptance checklist is `PHASE_9_ACCEPTANCE_CRITERIA.md`.

## Blockers that remain

- No official schema is complete for a priority supplier.
- No human approval and no credential exists for a research candidate.
- Research ids are outside the live adapter registry.
- The sales lock remains closed.
- Missing VAT still becomes 19, and PIM publication does not check VAT.
- Clayton's A/S versus ApS conflict remains unresolved from batch 15.
