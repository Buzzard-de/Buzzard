# Batch 14 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`. This batch continues PR #521. It does not open a second pull request.

Baseline at `a1366afc`: 82 candidates, all `PARTIALLY_VERIFIED`, 27 manufacturer and direct B2B companies, 57 of 57 mains, 9 mains with one candidate. Libri approval was pending. BEHNCKE was unapproved. The sales lock was closed.

## What changed

Three candidates were added from official pages. Existing ids `sup-001` through `sup-082` were kept. No supplier was contacted. No account was opened. No commercial file was downloaded. No terms were accepted. `productValidator.js` was not edited. The sales lock was not changed. Libri's decision stays `PENDING HUMAN APPROVAL`. The BEHNCKE question list stays unapproved.

| Id | Company | Role on the cited pages | Main |
| --- | --- | --- | --- |
| sup-083 | G. Umbreit GmbH & Co. KG | Book wholesaler to bookshops. Not described as a printer. Catalogue webservice, protocol unnamed. UmbreitDirekt named for end-customer delivery. | cat-49 |
| sup-084 | Banner GmbH | States lead-acid starter-battery manufacture in Linz-Leonding. Imprint directs orders to a branch. No file named. | cat-05 |
| sup-085 | Clayton Power A/S | States development and European assembly of mobile power systems. Public terms cover business clients, a written order, a written confirmation, and a price list. Terms not accepted. Contact page says A/S and the terms page says ApS for CVR 29821631. | cat-40 |

Zeitfracht was not added. Its pages still split book wholesale across more than one legal entity. Otonohm was not added. An imprint for the French assembly site was not on the pages used here. Hoppecke was not added. Its published ranges are industrial batteries, not starter batteries and not portable power stations.

Fragrance, baby clothing, toys, first aid, and beverages already had official candidates. No further company was added for those leaves.

## Totals

| Item | Count |
| --- | --- |
| Candidates | 85 |
| New this batch | 3 |
| `PARTIALLY_VERIFIED` | 85 |
| `VERIFIED` | 0 |
| Manufacturer and direct B2B | 29 |
| Mains covered | 57 of 57 |
| Mains with one candidate | 8 |

## Commercial readiness and automation

Every candidate remains `NOT_OPENED` for a Buzzard account. Direct B2B on a company page is commercial eligibility. A named file or message is technical capability. The two are recorded separately in `SUPPLIER_COMMERCIAL_READINESS.md`.

Only Libri, Kaemingk, SPECK, and BEHNCKE name a product file or message. Umbreit's webservice does not name a protocol, so it is not treated as an API. Written orders at Banner and Clayton Power are not APIs. The ten-company order is in `SUPPLIER_AUTOMATION_RANKING.md`: Libri, BEHNCKE, Kaemingk, SPECK, then Adam Hall, Landgard, GARDENA, KOMSA, HELLA, and Holthaus.

## Buzzard compatibility

The research ids are not loaded into `server/lib/supplier/supplierRegistry.js`. Live adapters remain dry-run shells. `BaseSupplierAdapter.submitOrder` still throws while sales are off. The safety gate blocks supplier orders when `BUZZARD_SALES_ENABLED` or `BUZZARD_SUPPLIER_ORDERS_ENABLED` is not `1`. It does not read the Libri decision file.

`goLiveApproval.js` stores commerce go-live requests. It is not a supplier-document approval center. No second approval module was added.

The normalizer already keeps purchase price and retail price apart. A bare supplier `price` can still fall through `pickPrice` into the purchase field. A later adapter must send `supplier_price` and `retail_price` separately. That adapter was not built.

Missing before any automated onboarding, and left missing:

- research ids are not registered as code adapters
- no ONIX, DATANORM, TXT, or EDI parser
- no unknown-VAT state
- no stock class separate from a unit count
- no supplier-document approval object
- order submission stays blocked

## VAT

`VAT_IMPLEMENTATION_SPECIFICATION.md` specifies an unknown rate, a publication block, separate purchase and retail prices, and an override with identity, old value, new value, date, and reason. The validator line that substitutes 19 was not changed.

## Blockers that remain

- Libri approval is `PENDING HUMAN APPROVAL`. The draft was not sent. The TXT and CSV descriptions of the inventory file are still unresolved.
- BEHNCKE questions are unapproved. Dropshipping stays `NOT_AVAILABLE`.
- Sales lock stays closed.
- No Buzzard account exists for any of the 85 candidates.
- Eight mains still have one candidate: cat-27, cat-32, cat-43, cat-51, cat-53, prop-cat-54, prop-cat-55, prop-cat-58.
- Clayton Power's legal form is stated as both A/S and ApS.
- Umbreit's webservice protocol is unpublished. The technical document was not requested.
