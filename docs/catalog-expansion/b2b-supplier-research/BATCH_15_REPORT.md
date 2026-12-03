# Batch 15 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`. This batch continues PR #521. It does not open a second pull request.

Baseline at `e64e2394`: 85 candidates, all `PARTIALLY_VERIFIED`, 29 manufacturer and direct B2B companies, 57 of 57 mains, 8 mains with one candidate. No supplier was connected. The sales lock was closed.

## What this batch did

No candidate was added. No candidate was upgraded to `VERIFIED`. Existing ids `sup-001` through `sup-085` were kept. The sales lock, `productValidator.js`, the live supplier registry, the category tree, and the database were not changed. No supplier was contacted. No account was opened. No commercial file was downloaded. No terms were accepted.

The registry notes for Libri, BEHNCKE, Umbreit, and Clayton were extended with the pages rechecked on this date. BEHNCKE dropshipping stays `NOT_AVAILABLE`.

## Counts

| Item | Count |
| --- | --- |
| Candidates | 85 |
| New this batch | 0 |
| `PARTIALLY_VERIFIED` | 85 |
| `VERIFIED` | 0 |
| Manufacturer and direct B2B | 29 |
| Named product file or message | 4 |
| Direct B2B stated on an official page | 45 |
| Mains covered | 57 of 57 |
| Mains with one candidate | 8 |

The four named file or message companies remain Libri, Kaemingk, SPECK, and BEHNCKE. Commercial eligibility and technical capability stay in separate columns in `SUPPLIER_EVIDENCE_MATRIX.md`. A documented business account is not a connection. Research completion is not readiness to order.

## Priority documentation

| Company | Catalogue | Stock | Order | Shipment | Direct delivery | Interface actually named |
| --- | --- | --- | --- | --- | --- | --- |
| Libri | ONIX, daily, FTP or web service | Hourly IVF. German page says TXT. English page says CSV. | Libri XML, and a support FAQ names EDI XML and EANCOM for Direktversand | ASR, named apart from IVF | Libri.Direkt, named | ONIX, TXT or CSV, XML, EANCOM, ASR. Portal Mein.Libri is not an API. |
| BEHNCKE | DataNormen and a price list for a logged-in business | Not named | Shop. Not a file | Not named | `NOT_AVAILABLE` | DATANORM name only. Version unpublished. |
| Kaemingk | GS1- and EDI-compatible download from the order overview | Not named | Portal quotes and orders | Not named | Not named | No file type. The portal is not an API. |
| SPECK | Open Datacheck, format names unpublished | Not named | Not a file | Not named | Not named | No XML, CSV, EDI, or DATANORM name. |
| Adam Hall | Shop assortment | Shop display, not a file | Shop | Not a file | Not a German feed | No API, XML, CSV, or EDI. |
| Landgard | Shop | 2017 page says live availability | Shop | Not a file | 2017 page names dropshipping | No protocol. |
| GARDENA | Dealer portal | Not a file | Portal | Not a file | Not named | Terms were not accepted. The portal is not an API. |
| KOMSA | Not a file | Not a file | Not a file | Not a file | Dropshipping named | "Schnittstellenanbindung" names no protocol. |
| HELLA | About 70,000 aftermarket parts, no format | Not a file | Not a file | Not a file | Not named | "Datenmanagement" is not a format. |
| Holthaus | One product page with REF and EAN | Not a file | Own order desk, not a file | Not a file | Not named | No feed. |

Libri's gaps are in `LIBRI_TECHNICAL_GAPS.md`. BEHNCKE's unanswered points are in `BEHNCKE_OPEN_QUESTIONS.md`. The question list was not sent.

## Identity

Umbreit's imprint supports G. Umbreit GmbH & Co. KG, HRA 301089, as the barsortiment. Petersen Buchimport GmbH is a wholly owned subsidiary for foreign titles and is not the same candidate. Clayton's contact page says A/S and the terms say ApS for CVR 29821631. The Danish register page was not read. That conflict stays a blocker. Detail is in `SUPPLIER_LEGAL_ENTITY_REVIEW.md`.

## Architecture and VAT

The live supplier registry still has only dry-run shells. Research ids are not registered. Three import pipelines already exist and were not copied. The VAT specification in `VAT_SAFETY_IMPLEMENTATION_SPEC.md` traces every current path that writes or assumes 19. The code was not changed.

## Blockers that remain

- Libri approval is `PENDING HUMAN APPROVAL`. TXT versus CSV is unresolved. Encoding, delimiter, units, VAT, and stock meaning are unpublished.
- BEHNCKE questions are unapproved. Dropshipping stays `NOT_AVAILABLE`. DATANORM version and columns are unpublished.
- The sales lock stays closed. No Buzzard account exists.
- Eight mains still have one candidate.
- Clayton's legal form is unresolved.
- Umbreit's foreign-title wholesale sits in a different company.
- Missing VAT still becomes 19 in the catalog validator and the catalog import.
