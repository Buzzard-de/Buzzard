# Supplier integration readiness

Research date: 3 December 2026 (Europe/Berlin). Batch 8 adds the Buzzard code status. No feed is connected. No company is `VERIFIED` as a whole record. `CONFIRMED` and `EXTERNALLY_VERIFIED` were not used, because no commercial file was downloaded and no account was opened.

Internal labels: `CODE_EXISTS` means a generic module is in the tree. `IMPLEMENTED` means a supplier-specific path is built. None of these eight is `IMPLEMENTED`, `TESTED` against the supplier, or `PRODUCTION_READY`. The mock dry-run is the only `TESTED` supplier path.

## Ready to specify, not ready to connect

1. Libri GmbH, `sup-041`. The only candidate with a documented catalog format, a documented hourly stock and price file, a documented order format, a documented availability check, and a documented shipment receipt. Direktversand to an end-customer address is also defined. Blockers: a person, an account, a credit line, the unpublished Excel field guide, and a decision on stock classes versus exact units.
2. BEHNCKE GmbH, `sup-053`. Documented business shop, trade price list, and DATANORM downloads. Blockers: the files were not taken, stock fields are unknown, there is no stated API, and end-customer delivery is not available.
3. Adam Hall GmbH, `sup-042`. Documented real-time stock and personal prices in the German shop. Blockers: no documented product export, API, or order file. North American commercial rules are out of scope.
4. Kaemingk B.V., `sup-043`. Documented resale account and GS1- and EDI-compatible article downloads. Blockers: the download is not described as a stock or price feed, and the minimum amount is unpublished.
5. SPECK Pumpen Verkaufsgesellschaft GmbH, `sup-049`. Documented Open Datacheck product data and order confirmation. Blockers: format names, prices, and a self-service account are not published.
6. Bresser GmbH, `sup-045`. Documented entrepreneur shop and email acceptance. Blockers: no feed, and stock visibility was not stable.
7. Gebr. FALLER GmbH, `sup-054`. Documented business terms and a German freight threshold. Blockers: no feed, and the terms are dated March 2017.
8. VAUDE Sport GmbH & Co. KG, `sup-046`. Documented stock display and branch ordering for specialist retailers in three countries. Blockers: no price file, no feed, and the portal is not open to every business.

## Buzzard code status

| Rank | Company | Supplier evidence | Buzzard |
| --- | --- | --- | --- |
| 1 | Libri | DOCUMENTED catalog, stock, price, order, and receipt | CODE_EXISTS dry-run shell only |
| 2 | BEHNCKE | DOCUMENTED DATANORM and price list. End-customer ship is not available | CODE_EXISTS. No DATANORM parser |
| 3 | Adam Hall | DOCUMENTED shop stock and personal prices | CODE_EXISTS. A shop is not an adapter |
| 4 | Kaemingk | DOCUMENTED article download | CODE_EXISTS. No EDI parser |
| 5 | SPECK | DOCUMENTED product data, format unnamed | CODE_EXISTS |
| 6 | BRESSER | DOCUMENTED shop | CODE_EXISTS |
| 7 | FALLER | DOCUMENTED terms | CODE_EXISTS |
| 8 | VAUDE | DOCUMENTED portal stock | CODE_EXISTS |

The field design and the primary code path are in `BATCH_8_INTEGRATION_READINESS.md`. The unsigned Libri document request is `LIBRI_DOCUMENT_REQUEST_APPROVAL.md`. The decision is pending in `LIBRI_APPROVAL_DECISION.md`. The German draft is unsent. BEHNCKE questions, with no contact approved, are in `BEHNCKE_DATANORM_QUESTIONS.md`. Batch 11 added ZWILLING and TRIXIE to the research registry only. Neither has a documented feed, and neither was connected. Batch 12 added 13 candidates and still did not connect a feed. Batch 13 added eight candidates and still did not connect a feed. The rank above is unchanged.

## Not an integration

A portal, a PDF catalogue, or a dealer locator is not an API. DATANORM, ONIX, and EDI are documented only where the company page names them. They are not approved connections.

## Sensitive candidates

Fischer, SÖHNGEN, Gerolsteiner, Montblanc, and Reckmann are manufacturers whose direct account terms were not published. They are not in this readiness rank. Sale of their goods still needs the limits in `HUMAN_APPROVAL.md`.

## Batch 15 architecture review

Research date: 3 December 2026 (Europe/Berlin). No adapter was added. Research ids `sup-001` through `sup-085` are still absent from `server/lib/supplier/supplierRegistry.js`. `listSuppliers()` returns only the dry-run shells `mock`, `api-supplier-dry`, `xml-supplier-dry`, `csv-supplier-dry`, and the placeholder `REAL-WHOLESALER-001`. Every listed supplier has `canGoLive` false and `ordersEnabled` false.

What exists:

- Generic dry-run adapters for API, XML, and CSV, all backed by `dryRunSupplierAdapter.js`. They do not speak ONIX, DATANORM, EDI, or a supplier's own file.
- `realSupplierConnector.js` defaults to dry-run. The safety gate blocks live import and supplier orders.
- `BaseSupplierAdapter.submitOrder` throws while `BUZZARD_SALES_ENABLED` is not `1`.
- `supplierProductNormalizer.js` keeps a purchase price and a retail price in different fields, and can still treat a bare `price` as the purchase price.
- `goLiveApproval.js` stores a commerce go-live request. It does not read the Libri decision file and it is not a supplier-document approval record.

Three import paths already exist and must not be copied: `server/lib/importPipeline.js`, `server/lib/pim/importPipeline.js`, and `server/lib/supplier/supplierImportPipeline.js`. The catalog import writes `vat_rate` to 19 when the incoming rate is missing or 0. The PIM import does not check VAT. The supplier import stays on a dry-run.

A real supplier adapter would require, before any code is written for that company: a human approval, a named schema, a decision that the sales lock stays closed, and a record that research ids are still not registered. None of those approvals exists. Research completion is not commercial readiness and is not a connection.
