# Batch 17 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`. This batch continues PR #521. It does not open a second pull request.

Baseline at `92f9846e`: 85 candidates, all `PARTIALLY_VERIFIED`, 29 manufacturer and direct B2B companies, 4 with a named product file or message, 57 of 57 mains, 8 single-candidate mains. No supplier was connected. The sales lock was closed. Phase 9 was not complete.

## Decision

No production module was edited. The VAT and price work needs columns Product Core does not have, and it would change checkout and import results. Existing stored 19s cannot be classified. The batch records the exact patch, the price-field mapping, the pipeline reuse rules, the Libri boundaries, and the adapter contract. Phase 9 is not complete.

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

## What remains blocked

- Missing VAT still becomes 19. A stored 0 still becomes 19 on catalog import. An empty country still becomes Germany.
- PIM publication still does not read VAT.
- Product Core still has one price column.
- The supplier import entry still does not persist, and it still must not use the catalog writer.
- Libri stays `PENDING HUMAN APPROVAL`. TXT versus CSV stays unresolved.
- BEHNCKE stays unapproved. Dropshipping stays `NOT_AVAILABLE`.
- The sales lock stays closed. Research ids stay unregistered.

The sandbox test file checks those locks. A passing sandbox test is not a supplier integration.
